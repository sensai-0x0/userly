// Writes the deterministic Product Impact fixtures for frontend mock services (BE-H10).
// Run `bun run fixtures:impact` after changing the trace contract or derivation. A test fails on drift.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { impactFixtureDirectory, renderImpactFixtures } from '../server/impact-fixture-files.ts';

mkdirSync(impactFixtureDirectory, { recursive: true });
for (const [name, body] of await renderImpactFixtures()) {
  writeFileSync(join(impactFixtureDirectory, name), body);
}
process.stdout.write('Wrote Product Impact fixtures to ' + impactFixtureDirectory + '\n');
