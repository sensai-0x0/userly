// v1.1 backend phase 6 (BE-M12): every EV-PI contract is registered, documented, and traces to a
// test title that exists exactly. The full suite executing those tests is what makes them pass.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

interface EvalCase { id: string; title: string; expected: string; dimension: string; tests: { file: string; name: string }[] }

test('EV-PI-01…08 are registered, documented and traceable to exact test titles', async () => {
  const catalog = JSON.parse(await readFile('evals/product-impact/catalog.json', 'utf8')) as { cases: EvalCase[] };
  assert.deepEqual(catalog.cases.map(({ id }) => id), Array.from({ length: 8 }, (_, index) => 'EV-PI-' + String(index + 1).padStart(2, '0')));
  const dimensions = new Set(catalog.cases.map(({ dimension }) => dimension));
  for (const required of ['grounding', 'context_relevance', 'reliability', 'recovery']) assert.ok(dimensions.has(required), required);
  for (const entry of catalog.cases) {
    const contract = await readFile('evals/product-impact/' + entry.id + '.md', 'utf8');
    assert.match(contract, new RegExp('^---\\nid: "' + entry.id + '"'), entry.id + ' has front matter');
    assert.ok(contract.includes('expected: ' + JSON.stringify(entry.expected)), entry.id + ' contract matches the catalog');
    assert.ok(entry.tests.length > 0, entry.id + ' names a test');
    for (const { file, name } of entry.tests) {
      const source = await readFile(file, 'utf8');
      assert.ok(source.includes("test('" + name + "'"), entry.id + ' → ' + file + ' has a test titled "' + name + '"');
      assert.ok(contract.includes(JSON.stringify(file + '::' + name)), entry.id + ' contract lists ' + name);
    }
  }
});
