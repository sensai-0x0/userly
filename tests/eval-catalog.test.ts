// Phase 8: every EV-SM contract is discoverable and traces to a test that exists.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

interface EvalCase { id: string; path: string; status: string; tests: { file: string; name: string }[] }

test('EV-SM-01…23 are registered, documented and traceable to executable tests', async () => {
  const catalog = JSON.parse(await readFile('evals/state-management/catalog.json', 'utf8')) as { cases: EvalCase[] };
  const ids = catalog.cases.map(({ id }) => id);
  assert.deepEqual(ids, Array.from({ length: 23 }, (_, index) => 'EV-SM-' + String(index + 1).padStart(2, '0')));
  for (const entry of catalog.cases) {
    const contract = await readFile(entry.path, 'utf8');
    assert.match(contract, new RegExp('^---\\nid: "' + entry.id + '"'), entry.id + ' has front matter');
    assert.ok(entry.tests.length > 0, entry.id + ' names a test');
    for (const { file, name } of entry.tests) {
      const source = await readFile(file, 'utf8');
      assert.ok(source.includes(name), entry.id + ' → ' + file + ' contains "' + name + '"');
    }
  }
});
