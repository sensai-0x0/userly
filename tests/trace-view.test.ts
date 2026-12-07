// v1.1 FE-00: presentation rules for the Product impact trace. One link is "up next", pending links
// after it collapse to a single line, and nothing is shown as further along than its record.
import assert from 'node:assert/strict';
import test from 'node:test';
import { outcomeStages, traceChain } from '../src/research/trace.ts';
import { deliveryNote, traceIntro, traceRows } from '../src/research/trace-view.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { DraftKind, Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};
const withDrafts = (state: Workspace, kinds: DraftKind[]): Workspace => ({
  ...state,
  drafts: kinds.map((kind, index) => ({ id: 'd' + index, key: draftKey(state, kind), kind, content: '#', snapshotId: null, createdAt: '2026-12-07T00:00:00Z' })),
});
const framed: Workspace = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
const display = (state: Workspace) => Object.fromEntries(traceRows(traceChain(state)).map(({ link, display: mode }) => [link.id, mode]));

test('an empty study starts at product intent and collapses everything after it', () => {
  assert.deepEqual(display(empty), {
    intent: 'next', assumptions: 'compact', research: 'compact', evidence: 'compact',
    decision: 'compact', change: 'compact', code: 'compact', outcome: 'compact',
  });
  assert.equal(traceIntro(traceChain(empty)), 'Start by establishing what your product needs to achieve.');
});

test('recorded work stays open, the first missing link is next, and later pending links collapse', () => {
  const state = withDrafts(framed, ['survey', 'issue']);
  assert.deepEqual(display(state), {
    intent: 'open', assumptions: 'next', research: 'open', evidence: 'compact',
    decision: 'compact', change: 'open', code: 'compact', outcome: 'compact',
  });
  assert.match(traceIntro(traceChain(state)), /Follow one decision/);
});

test('an unsupported link before the next step stays open, because it explains what nothing can rest on', () => {
  const state = withDrafts({ ...framed, brief: { ...framed.brief, hypotheses: ['Shorter is better'] } }, ['survey']);
  const rows = display(state);
  assert.equal(rows.evidence, 'open');
  assert.equal(rows.decision, 'next');
});

test('when no link can be moved forward in the browser, nothing is marked next', () => {
  const complete: Workspace = {
    ...withDrafts({ ...framed, brief: { ...framed.brief, hypotheses: ['Shorter is better'] } }, ['survey', 'decision', 'issue']),
    linkedPath: 'checkout.tsx',
    snapshots: [{ id: 's1', repository: 'example/shop', commit: 'a'.repeat(40), capturedAt: '2026-12-07T00:00:00Z', source: 'fixture', files: [] }] as unknown as Workspace['snapshots'],
    activeSnapshotId: 's1',
  };
  assert.ok(!Object.values(display(complete)).includes('next'));
});

test('delivery stages share one note instead of repeating the missing systems', () => {
  const stages = outcomeStages(withDrafts(framed, ['issue']));
  const note = deliveryNote(stages);
  assert.match(note, /independent reviewer/);
  assert.match(note, /delivery tracker/);
  assert.match(note, /product analytics/);
  assert.equal(note.match(/not connected/g)?.length, 1, 'said once');
});
