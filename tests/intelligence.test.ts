import assert from 'node:assert/strict';
import test from 'node:test';
import { changeTimeline, contradictions, dependenciesOf, gaps, impactOf, understanding } from '../src/research/intelligence.ts';
import { projectProgress } from '../src/research/progress.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};
const ids = (stages: readonly { id: string }[]) => stages.map((stage) => stage.id);

test('impact follows every dependant, and dependencies follow every prerequisite', () => {
  const { stages } = projectProgress(empty);
  assert.deepEqual(ids(impactOf(stages, 'repository')), ['journey', 'usability', 'decision', 'development', 'live']);
  assert.deepEqual(ids(impactOf(stages, 'live')), []);
  assert.deepEqual(ids(dependenciesOf(stages, 'usability')), ['intake', 'repository', 'journey', 'survey', 'pmf']);
});

test('gaps list unknowns that hold up steps, most blocking first', () => {
  const found = gaps(empty, projectProgress(empty));
  assert.equal(found[0].title, 'Decision is unknown');
  assert.match(found[0].detail, /^Needed by Frame the study, Survey guide/);
  assert.ok(found.every((item) => !item.title.startsWith('Constraints')), 'facts no step needs are not gaps');
});

test('contradictions come only from saved state disagreeing with the brief or code', () => {
  assert.deepEqual(contradictions(empty), []);
  const framed = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
  const drafted = { ...framed, drafts: [{ id: 'd1', key: draftKey(framed, 'survey'), kind: 'survey' as const, content: '#', snapshotId: null, createdAt: '2026-12-01T00:00:00Z' }] };
  assert.deepEqual(contradictions(drafted), []);
  const changed = { ...drafted, brief: { decision: 'Remove the cart step' } };
  const [stale] = contradictions(changed);
  assert.equal(stale.title, 'Survey guide no longer matches the brief');
  assert.equal(stale.detail, 'It was drafted before these changed: Decision.');
});

test('the timeline uses recorded timestamps only, newest first', () => {
  const state = {
    ...empty,
    drafts: [{ id: 'd1', key: 'k', kind: 'pmf' as const, content: '#', snapshotId: null, createdAt: '2026-12-02T00:00:00Z' }],
    snapshots: [{ id: 's1', source: 'fixture' as const, repository: 'example/storefront', commit: 'a'.repeat(40), files: [], truncated: false, capturedAt: '2026-12-01T00:00:00Z' }],
  };
  assert.deepEqual(changeTimeline(state).map((change) => change.title), ['PMF experiment drafted', 'Code pinned']);
  assert.match(changeTimeline(state)[1].detail, /synthetic sample/);
});

test('assumptions are never counted as evidence', () => {
  const state = { ...empty, brief: { hypotheses: ['Shorter forms convert better'] } };
  const result = understanding(state, projectProgress(state));
  assert.deepEqual(result.assumptions, ['Shorter forms convert better']);
  assert.deepEqual(result.evidence, []);
});
