// RF-02: field-level accounting. Every source field gets exactly one disposition; nothing is lost
// silently, nothing is double-counted, and dispositions for fields that do not exist are reported.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { FieldDisposition } from '../src/workflow/capability-contracts.ts';
import { reconcileFields, sourceFieldPaths } from '../src/workflow/field-mapping.ts';

const disposition = (source: string, kind: FieldDisposition['disposition'], target: string | null = source): FieldDisposition => ({
  source, target: kind === 'mapped' || kind === 'transformed' || kind === 'preserved_raw' ? target : null, transformation: 'none',
  disposition: kind, rawRef: kind === 'quarantined' || kind === 'preserved_raw' ? 'raw:' + source : null, owner: 'test',
});

test('nested source records flatten to stable dotted field paths, arrays count as one field', () => {
  assert.deepEqual(sourceFieldPaths({ title: 'x', brief: { audience: ['a', 'b'], journey: null }, empty: {} }),
    ['brief.audience', 'brief.journey', 'empty', 'title']);
});

test('a complete mapping accounts every field once and counts each disposition', () => {
  const report = reconcileFields(['title', 'audience', 'legacy_tag', 'ssn'], [
    disposition('title', 'mapped'), disposition('audience', 'transformed'),
    disposition('legacy_tag', 'quarantined'), disposition('ssn', 'excluded_prohibited'),
  ]);
  assert.equal(report.complete, true);
  assert.equal(report.total, 4);
  assert.equal(report.accounted, 4);
  assert.deepEqual(report.counts, { mapped: 1, transformed: 1, preserved_raw: 0, quarantined: 1, excluded_prohibited: 1, unmapped: 0 });
  assert.deepEqual([report.unaccounted, report.duplicated, report.unknown], [[], [], []]);
});

test('missing, duplicated and unknown dispositions make the mapping incomplete and are listed', () => {
  const report = reconcileFields(['title', 'audience', 'notes'], [
    disposition('title', 'mapped'), disposition('title', 'transformed'), disposition('ghost', 'mapped'),
  ]);
  assert.equal(report.complete, false);
  assert.deepEqual(report.unaccounted, ['audience', 'notes']);
  assert.deepEqual(report.duplicated, ['title']);
  assert.deepEqual(report.unknown, ['ghost']);
  assert.equal(report.accounted, 0, 'a field with conflicting dispositions is not accounted');
});

test('an explicit unmapped disposition is accounted but flagged for review rather than lost', () => {
  const report = reconcileFields(['title', 'misc'], [disposition('title', 'mapped'), disposition('misc', 'unmapped')]);
  assert.equal(report.complete, true);
  assert.deepEqual(report.needsReview, ['misc']);
});

test('reconciliation is pure and deterministic regardless of input order', () => {
  const fields = ['b', 'a'];
  const dispositions = [disposition('b', 'mapped'), disposition('a', 'mapped')];
  const first = reconcileFields(fields, dispositions);
  assert.deepEqual(reconcileFields([...fields].reverse(), [...dispositions].reverse()), first);
  assert.deepEqual(fields, ['b', 'a'], 'inputs are not mutated');
});
