// RF-03: dependency and import boundaries from ADRs 0001, 0004, 0005 and 0006, checked over source.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';

const root = new URL('..', import.meta.url).pathname;

function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'dist') return [];
    if (statSync(join(root, path)).isDirectory()) return files(path);
    return /\.(ts|tsx|mjs)$/.test(name) ? [path] : [];
  });
}

const importsOf = (path: string) =>
  [...readFileSync(join(root, path), 'utf8').matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)]
    .map((match) => match[1] ?? match[2]);

const violations = (dirs: string[], forbidden: RegExp, allowed: string[] = []) =>
  dirs.flatMap(files).filter((path) => !allowed.includes(path))
    .flatMap((path) => importsOf(path).filter((specifier) => forbidden.test(specifier)).map((specifier) => `${path} -> ${specifier}`));

test('browser and shared contract code never import the server', () => {
  assert.deepEqual(violations(['src'], /(^|\/)server\//), []);
});

test('the research engine and the metacognitive memory package stay host-agnostic', () => {
  assert.deepEqual(violations(['packages/research-engine/src', 'packages/metacognitive-memory/src'], /(^|\.\.\/)+(server|src|api)\//), []);
});

test('vendor model SDKs are imported only by the registered adapters (ADR 0006)', () => {
  const vendor = /^(@anthropic-ai\/sdk|openai)(\/|$)/;
  assert.deepEqual(violations(['server', 'src', 'scripts'], vendor, ['server/llm/adapters.ts']), []);
  // Known ADR 0006 gap recorded in RF-01: the research API's legacy adapter. It must not spread.
  assert.deepEqual(violations(['api/src'], vendor, ['api/src/providers/claude.ts']), []);
});

test('raw vendor endpoints appear only in the server adapters', () => {
  const offenders = ['server', 'src', 'scripts'].flatMap(files)
    .filter((path) => !['server/llm-adapters.ts', 'server/llm/adapters.ts'].includes(path))
    .filter((path) => /api\.(anthropic|openai)\.com/.test(readFileSync(join(root, path), 'utf8')));
  assert.deepEqual(offenders, []);
});

test('processing and ports depend on contracts, never on providers, the gateway or the graph', () => {
  const provider = /(llm-|model-|stage-model|llm\/|@anthropic-ai|openai|langgraph)/;
  const allowedPortImports = ['server/ports/orchestration.ts'];
  assert.deepEqual(violations(['server/processing'], provider), []);
  assert.deepEqual(violations(['server/ports'], provider, allowedPortImports), []);
  assert.deepEqual(violations(['server/processing'], /(^|\/)(stage-service|runner|http)\.ts$/), [], 'processing is pure');
});

test('the deterministic parent graph has no model, provider or gateway dependency (RF-06)', () => {
  const capabilities = files('server/graph').filter((path) => /\/capability-[a-z-]+\.ts$/.test(path));
  // The backbone never reaches intelligence; capabilities may, but only through the port (RF-07).
  assert.deepEqual(violations(['server/graph'], /(llm-|model-|stage-model|llm\/|@anthropic-ai|openai|\/ports\/intelligence)/, capabilities), []);
  assert.deepEqual(violations(['server/graph'], /(llm-|model-|stage-model|llm\/|@anthropic-ai|openai)/), []);
  assert.ok(capabilities.length > 0);
});

test('knowledge propagation is deterministic: no model, provider or intelligence dependency (RF-08)', () => {
  assert.deepEqual(violations(['server/knowledge'], /(llm-|model-|stage-model|llm\/|@anthropic-ai|openai|\/ports\/intelligence|langgraph)/), []);
});

test('one causality authority: knowledge propagation and the Product Impact trace share upstreamOf (RD-10)', () => {
  // Artifact-kind causality only; `lifecycle.ts` has an unrelated stage-graph `upstreamOf` (ADR 0003).
  const definesUpstream = /export\s+function\s+upstreamOf\s*\(\s*\w+\s*:\s*ArtifactKind\b/;
  const definers = [...files('src'), ...files('server')].filter((path) => definesUpstream.test(readFileSync(join(root, path), 'utf8')));
  assert.deepEqual(definers, ['src/workflow/propagation.ts']);
  const authority = 'src/workflow/propagation.ts';
  const usesAuthority = (path: string) => /\bupstreamOf\b/.test(readFileSync(join(root, path), 'utf8'))
    && importsOf(path).some((specifier) => specifier.startsWith('.') && join(dirname(path), specifier) === authority);
  assert.ok(usesAuthority('server/knowledge/store.ts'), 'RF-08 knowledge store must derive causality from src/workflow/propagation.ts');
  assert.ok(usesAuthority('src/workflow/impact-derive.ts'), 'the Product Impact trace must derive causality from src/workflow/propagation.ts');
  // The write-side knowledge graph and the read-only Product Impact model stay decoupled.
  assert.deepEqual(violations(['server/knowledge'], /impact/), []);
  assert.deepEqual(violations(['src/workflow'], /(^|\/)knowledge\//), []);
});

test('contextual intelligence uses no model or provider and no ambient network client (RF-08)', () => {
  assert.deepEqual(violations(['server/context-intel'], /(llm-|model-|stage-model|llm\/|@anthropic-ai|openai|\/ports\/intelligence|langgraph|node:http|node:https|node:net)/), []);
});

test('governed improvement evaluates deterministically with no model or provider (RF-09)', () => {
  assert.deepEqual(violations(['server/improvement'], /(llm-adapters|model-gateway\.ts$|model-provider|stage-model|llm\/adapters|@anthropic-ai|openai|\/ports\/intelligence|langgraph)/), []);
});

test('the browser bundle needs no graph SDK and never references provider or trace credentials (RF-05)', () => {
  assert.deepEqual(violations(['src'], /(langgraph|@langchain\/)/), []);
  const credentialNames = /\b(ANTHROPIC_API_KEY|OPENAI_API_KEY|LANGSMITH_API_KEY|BIFROST_VIRTUAL_KEY|USERLY_PRINCIPALS)\b/;
  const offenders = files('src').filter((path) => credentialNames.test(readFileSync(join(root, path), 'utf8')));
  assert.deepEqual(offenders, []);
});

test('every boundary scan covers real files', () => {
  for (const dir of ['src', 'server', 'api/src', 'server/processing', 'server/ports']) {
    assert.ok(files(dir).length > 0, relative(root, join(root, dir)));
  }
});
