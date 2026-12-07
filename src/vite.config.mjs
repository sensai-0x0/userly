import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { parse } from 'yaml';
import { loadLlmCatalog, publicLlmCatalog } from './llm/catalog.ts';

const workspace = new URL('../', import.meta.url);
const planRoot = new URL('.archive/active-plan/', workspace);
const completeProject = new URL('.archive/extracted/ux-researcher-complete-project-v0.4/', workspace);
const addonCatalog = new URL('.archive/extracted/ux-researcher-eval-addon-v0.4/evals/catalog.json', workspace);
const referenceFiles = {
  phaseMap: 'spec/phase-map.md',
  buildOrder: 'spec/build-order.md',
  gatePolicy: 'spec/hook-gates.md',
  openDecisions: 'spec/open-decisions.md',
  dualHarness: 'spec/codex-integration.md',
  evalLoop: 'evals/loop.md',
  evalTooling: 'evals/tooling.md',
};

function projectPaths(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = prefix + entry.name;
    if (entry.isDirectory()) return projectPaths(new URL(entry.name + '/', directory), path + '/');
    return entry.isFile() && entry.name !== '.DS_Store' ? [path] : [];
  });
}

function fileGroup(path) {
  if (path.startsWith('spec/files/')) return 'specifications';
  if (path.startsWith('evals/')) return 'evaluations';
  if (/^\.(agents|claude|codex)\//.test(path)) return 'harness';
  return 'planning';
}

function archivedPlan() {
  const sourceId = 'virtual:research-plan';
  const filesId = 'virtual:research-plan-files';
  const groupPrefix = 'virtual:research-plan-files/';
  const groups = ['specifications', 'evaluations', 'harness', 'planning'];
  const moduleId = '\0' + sourceId;
  const filesModuleId = '\0' + filesId;
  return {
    name: 'archived-research-plan',
    resolveId(id) {
      if (id === sourceId) return moduleId;
      if (id === filesId) return filesModuleId;
      if (id.startsWith(groupPrefix) && groups.includes(id.slice(groupPrefix.length))) return '\0' + id;
    },
    load(id) {
      const group = id.startsWith('\0' + groupPrefix) ? id.slice(groupPrefix.length + 1) : undefined;
      if (id !== moduleId && id !== filesModuleId && !group) return;
      const read = (file) => {
        const path = fileURLToPath(file);
        this.addWatchFile(path);
        return readFileSync(path, 'utf8');
      };
      const manifest = JSON.parse(read(new URL('spec/manifest.json', planRoot)));
      if (id === filesModuleId || group) {
        const inherited = new Set(projectPaths(completeProject));
        const paths = new Set([...inherited, ...manifest.entries.map(({ path }) => path)]);
        const files = [...paths].sort().map((path) => {
          if (!/^[\w./-]+$/.test(path) || path.startsWith('/') || path.split('/').includes('..')) {
            this.error(`Invalid plan file path: ${path}`);
          }
          return { path, group: fileGroup(path), inherited: inherited.has(path) };
        });
        if (group) {
          const contents = Object.fromEntries(files.filter((file) => file.group === group).map(({ path }) => {
            const active = new URL(path, planRoot);
            return [path, read(existsSync(active) ? active : new URL(path, completeProject))];
          }));
          return `export default ${JSON.stringify(contents)};`;
        }
        const loaders = groups.map((name) => `${name}: () => import(${JSON.stringify(groupPrefix + name)})`);
        return [
          `export const projectFiles = ${JSON.stringify(files)};`,
          `export const loadGroup = { ${loaders.join(', ')} };`,
        ].join('\n');
      }
      const catalog = JSON.parse(read(new URL('evals/catalog.json', planRoot)));
      const addonCaseIds = JSON.parse(read(addonCatalog)).cases.map(({ id }) => id);
      const activeIds = new Set(catalog.cases.map(({ id }) => id));
      if (addonCaseIds.some((id) => !activeIds.has(id))) {
        this.error('The active evaluation catalog is missing cases from the v0.4 Eval add-on.');
      }
      const documents = Object.fromEntries(
        Object.entries(referenceFiles).map(([key, relative]) => [key, read(new URL(relative, planRoot))]),
      );
      return [
        `export const manifest = ${JSON.stringify(manifest)};`,
        `export const catalog = ${JSON.stringify(catalog)};`,
        `export const addonCaseIds = ${JSON.stringify(addonCaseIds)};`,
        `export const documents = ${JSON.stringify(documents)};`,
      ].join('\n');
    },
  };
}

const workflowProxy = {
  // USERLY_API_ORIGIN lets parallel test runs use their own loopback API port.
  '/api/v1': { target: process.env.USERLY_API_ORIGIN || 'http://127.0.0.1:4176', changeOrigin: true },
};

/** Parse the LLM catalogue during the build and ship JSON, never the YAML parser. */
function llmCatalog() {
  const sourceId = 'virtual:llm-catalog';
  const moduleId = '\0' + sourceId;
  return {
    name: 'llm-catalog',
    resolveId(id) {
      if (id === sourceId) return moduleId;
    },
    load(id) {
      if (id !== moduleId) return;
      const read = (name) => {
        const path = fileURLToPath(new URL('../config/llm/' + name, import.meta.url));
        this.addWatchFile(path);
        return parse(readFileSync(path, 'utf8'));
      };
      const catalog = loadLlmCatalog(read('providers.yaml'), read('models.yaml'));
      return `export default ${JSON.stringify(publicLlmCatalog(catalog))};`;
    },
  };
}

// Only the operator's read-only provider status route is exposed through this optional loopback proxy.
const researchOrigin = process.env.USERLY_RESEARCH_API_ORIGIN;
if (researchOrigin) {
  const origin = new URL(researchOrigin);
  if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || origin.origin !== researchOrigin) {
    throw new Error('USERLY_RESEARCH_API_ORIGIN must be an HTTP origin on 127.0.0.1.');
  }
  workflowProxy['^/api/integration-status$'] = {
    target: researchOrigin, changeOrigin: true, rewrite: () => '/v1/integrations',
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  appType: 'mpa',
  plugins: [archivedPlan(), llmCatalog()],
  resolve: {
    alias: {
      '@src': fileURLToPath(new URL('./', import.meta.url)),
    },
    // The research engine is installed as a copied package and may carry its own zod.
    // One copy keeps schemas compatible and the main bundle small.
    dedupe: ['zod', 'react', 'react-dom'],
  },
  preview: { proxy: workflowProxy },
  server: {
    proxy: workflowProxy,
    fs: {
      allow: [fileURLToPath(workspace)],
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.archive/**', '**/*.zip', '**/*.sqlite*', '**/*.db', '**/*.db-*'],
    },
  },
  build: {
    outDir: fileURLToPath(new URL('dist/', workspace)),
    emptyOutDir: true,
  },
});
