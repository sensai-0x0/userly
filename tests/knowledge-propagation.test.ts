// RF-08: knowledge propagation. A committed evidence or claim change marks downstream knowledge
// stale and backfills upstream documents with versioned proposals, never overwriting or erasing a
// version. Edges must be causally supported by the artifact model; traversal is bounded, cycle-safe
// and tenant-scoped; proposals are version-checked when applied.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryKnowledgeStore, type KnowledgeNode } from '../server/knowledge/store.ts';
import { propagateChange } from '../server/knowledge/propagation.ts';

const node = (id: string, kind: string, extra: Partial<KnowledgeNode> = {}): KnowledgeNode => ({
  tenantId: 't1', projectId: 'p1', id, kind, version: 1, dependsOn: [], unknowns: [], facts: {}, ...extra,
});

function fixture() {
  const store = new MemoryKnowledgeStore();
  store.save(node('intent-1', 'research_intent', { unknowns: ['audience'] }));
  store.save(node('instrument-1', 'survey_instrument', { dependsOn: ['intent-1'] }));
  store.save(node('readout-1', 'survey_readout', { dependsOn: ['instrument-1'] }));
  return store;
}

test('a committed change marks every downstream dependant stale with its causal path', () => {
  const store = fixture();
  const report = propagateChange(store, { tenantId: 't1', projectId: 'p1', id: 'intent-1', revision: 2, facts: {} });
  assert.deepEqual(report.stale.map((item) => [item.id, item.depth, item.because]),
    [['instrument-1', 1, ['intent-1@2']], ['readout-1', 2, ['intent-1@2', 'instrument-1']]]);
  assert.equal(store.get('t1', 'p1', 'readout-1')?.stale, true);
});

test('downstream evidence backfills upstream unknowns as a proposal; the old version is kept', () => {
  const store = fixture();
  const before = store.get('t1', 'p1', 'intent-1');
  const report = propagateChange(store, { tenantId: 't1', projectId: 'p1', id: 'readout-1', revision: 2, facts: { audience: 'Returning buyers' } });
  assert.deepEqual(report.proposals, [{
    targetId: 'intent-1', baseVersion: 1, field: 'audience', value: 'Returning buyers', evidenceRef: 'readout-1@2',
    reason: 'A previously unknown fact was supplied by downstream evidence.', uncertainty: 'medium',
  }]);
  assert.deepEqual(store.get('t1', 'p1', 'intent-1'), before, 'the upstream document is not overwritten by a proposal');
  const applied = store.applyProposal(report.proposals[0]);
  assert.equal(applied.version, 2);
  assert.deepEqual(store.history('t1', 'p1', 'intent-1').map((item) => item.version), [1, 2], 'every version is preserved');
});

test('a proposal prepared against an older version conflicts instead of overwriting', () => {
  const store = fixture();
  const [proposal] = propagateChange(store, { tenantId: 't1', projectId: 'p1', id: 'readout-1', revision: 2, facts: { audience: 'A' } }).proposals;
  store.save({ ...store.get('t1', 'p1', 'intent-1')!, version: 2, facts: { audience: 'Edited by a person' }, unknowns: [] });
  assert.throws(() => store.applyProposal(proposal), /VERSION_CONFLICT/);
  assert.equal(store.get('t1', 'p1', 'intent-1')?.facts.audience, 'Edited by a person');
});

test('edges the artifact model does not support are refused as unsupported causality', () => {
  const store = new MemoryKnowledgeStore();
  store.save(node('readout-1', 'survey_readout'));
  assert.throws(() => store.save(node('intent-1', 'research_intent', { dependsOn: ['readout-1'] })), /UNSUPPORTED_CAUSALITY/);
});

test('cycles and depth are bounded, and nothing crosses a tenant or project boundary', () => {
  const store = new MemoryKnowledgeStore({ enforceArtifactModel: false });
  store.save(node('a', 'note', { dependsOn: ['c'] }));
  store.save(node('b', 'note', { dependsOn: ['a'] }));
  store.save(node('c', 'note', { dependsOn: ['b'] }));
  store.save(node('a', 'note', { tenantId: 't2', dependsOn: [] }));
  store.save(node('x', 'note', { tenantId: 't2', dependsOn: ['a'] }));
  const report = propagateChange(store, { tenantId: 't1', projectId: 'p1', id: 'a', revision: 2, facts: {} }, { maxDepth: 10 });
  assert.deepEqual(report.stale.map((item) => item.id).sort(), ['b', 'c'], 'the origin is not re-marked and each node is visited once');
  assert.equal(store.get('t2', 'p1', 'x')?.stale, undefined, 'another tenant is untouched');
  const shallow = propagateChange(fixture(), { tenantId: 't1', projectId: 'p1', id: 'intent-1', revision: 2, facts: {} }, { maxDepth: 1 });
  assert.deepEqual(shallow.stale.map((item) => item.id), ['instrument-1']);
  assert.equal(shallow.truncated, true);
});
