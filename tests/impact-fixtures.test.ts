import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { impactFixtureDirectory, renderImpactFixtures } from '../server/impact-fixture-files.ts';
import { impactTrace } from '../src/workflow/impact.ts';

test('published Product Impact fixtures match the current derivation and parse against impact-1', async () => {
  const expected = await renderImpactFixtures();
  const onDisk = readdirSync(impactFixtureDirectory).filter((name) => name.endsWith('.json')).sort();
  assert.deepEqual(onDisk, [...expected.keys()].sort(), 'Run `bun run fixtures:impact` to regenerate.');
  for (const [name, body] of expected) {
    assert.equal(readFileSync(join(impactFixtureDirectory, name), 'utf8'), body, name + ' drifted. Run `bun run fixtures:impact`.');
    if (name !== 'index.json') assert.ok(impactTrace.safeParse(JSON.parse(body).trace).success, name);
  }
});
