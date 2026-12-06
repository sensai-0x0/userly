import assert from 'node:assert/strict';
import test from 'node:test';
import { outcomeStages, traceChain } from '../src/research/trace.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { DraftKind, Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};
const withDrafts = (state: Workspace, kinds: DraftKind[]): Workspace => ({
  ...state,
  drafts: kinds.map((kind, index) => ({ id: 'd' + index, key: draftKey(state, kind), kind, content: '#', snapshotId: null, createdAt: '2026-12-07T00:00:00Z' })),
});
const statuses = (state: Workspace) => Object.fromEntries(traceChain(state).map((link) => [link.id, link.status]));

test('an empty study traces nothing it cannot support', () => {
  assert.deepEqual(statuses(empty), {
    intent: 'missing', assumptions: 'missing', research: 'missing', evidence: 'unsupported',
    decision: 'missing', change: 'missing', code: 'missing', outcome: 'not-recorded',
  });
});

test('drafts make links proposed, never supported, and evidence stays unsupported', () => {
  const framed: Workspace = { ...empty, brief: { decision: 'Simplify checkout', hypotheses: ['Shorter is better'] }, journey: 'Checkout' };
  const state = withDrafts(framed, ['survey', 'decision', 'issue']);
  assert.deepEqual(statuses(state), {
    intent: 'supported', assumptions: 'proposed', research: 'proposed', evidence: 'unsupported',
    decision: 'proposed', change: 'proposed', code: 'missing', outcome: 'not-recorded',
  });
  const decision = traceChain(state).find((link) => link.id === 'decision')!;
  assert.match(decision.detail, /not an approved decision/);
  assert.match(traceChain(state).find((link) => link.id === 'outcome')!.detail, /association.*cause/);
});

test('only the proposal stage of delivery can be reached from the browser', () => {
  assert.deepEqual(outcomeStages(empty).map((step) => step.reached), [false, false, false, false, false]);
  const proposed = outcomeStages(withDrafts({ ...empty, brief: { decision: 'x' }, journey: 'y' }, ['issue']));
  assert.deepEqual(proposed.map((step) => step.reached), [true, false, false, false, false]);
  assert.ok(proposed.slice(1).every((step) => step.source.startsWith('Not recorded.')));
});
