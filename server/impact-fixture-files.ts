// Renders the Product Impact fixture files. Shared by the export script and the drift test so the
// files on disk are always exactly what the current derivation produces.
import { fileURLToPath } from 'node:url';
import { impactContractVersion, impactTrace } from '../src/workflow/impact.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';
import { buildScenarios, fixtureClock } from './impact-fixtures.ts';

export const impactFixtureDirectory = fileURLToPath(new URL('../src/workflow/fixtures/impact/', import.meta.url));

/** File name → JSON body, including an index listing every scenario. */
export async function renderImpactFixtures(): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const scenarios = await buildScenarios();
  for (const { name, description, project } of scenarios) {
    const trace = impactTrace.parse(deriveTrace(project, { now: fixtureClock, role: 'author' }));
    files.set(name + '.json', JSON.stringify({ scenario: name, description, synthetic: true, trace }, null, 2) + '\n');
  }
  const index = {
    contractVersion: impactContractVersion, evaluatedAt: fixtureClock, role: 'author', synthetic: true,
    scenarios: scenarios.map(({ name, description }) => ({ name, description, file: name + '.json' })),
  };
  files.set('index.json', JSON.stringify(index, null, 2) + '\n');
  return files;
}
