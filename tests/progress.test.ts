import assert from 'node:assert/strict';
import test from 'node:test';
import { projectProgress, visibleTools } from '../src/research/progress.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { DraftKind, Workspace } from '../src/research/workspace.ts';

// States are built directly so this suite runs under Node's test runner
// without loading the browser-only research engine.
const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};

const snapshot = {
  id: 'fixture:example/storefront@1', source: 'fixture' as const, repository: 'example/storefront', commit: '1'.repeat(40),
  files: [], truncated: false, capturedAt: '2026-12-06T00:00:00.000Z',
};

function framed(decision = 'Simplify checkout'): Workspace {
  return { ...empty, brief: { product: 'Storefront', decision }, journey: 'Checkout' };
}

function withDraft(state: Workspace, kind: DraftKind): Workspace {
  const draft = {
    id: kind + state.drafts.length, key: draftKey(state, kind), kind, content: '# Draft',
    snapshotId: state.activeSnapshotId, createdAt: '2026-12-06T00:00:00.000Z',
  };
  return { ...state, drafts: [...state.drafts, draft] };
}

function statusOf(state: Workspace) {
  return Object.fromEntries(projectProgress(state).stages.map((stage) => [stage.id, stage.status]));
}

test('a new project has not started and points at framing the study', () => {
  const progress = projectProgress(empty);
  assert.equal(progress.started, false);
  assert.equal(progress.next?.id, 'intake');
  assert.equal(progress.settled, 0);
  assert.equal(progress.total, 8);
  assert.equal(statusOf(empty).live, 'blocked');
  assert.equal(statusOf(empty).journey, 'waiting');
});

test('stages settle in dependency order and the next step follows the inputs', () => {
  const state = framed();
  assert.equal(projectProgress(state).started, true);
  assert.equal(statusOf(state).intake, 'done');
  assert.equal(projectProgress(state).next?.id, 'repository');
  assert.equal(statusOf(state).survey, 'ready');

  const linked: Workspace = { ...state, snapshots: [snapshot], activeSnapshotId: snapshot.id, linkedPath: 'app/checkout/page.tsx' };
  assert.equal(statusOf(linked).journey, 'done');
  assert.equal(projectProgress(linked).next?.id, 'survey');

  const surveyed = withDraft(linked, 'survey');
  assert.equal(statusOf(surveyed).survey, 'drafted');
  assert.equal(projectProgress(surveyed).settled, 4);
  assert.equal(projectProgress(surveyed).next?.id, 'pmf');
});

test('a draft whose inputs changed is reported as stale, not settled', () => {
  const drafted = withDraft(framed(), 'survey');
  const changed: Workspace = { ...drafted, brief: { ...drafted.brief, decision: 'Change cart review' } };
  const survey = projectProgress(changed).stages.find((stage) => stage.id === 'survey');
  assert.equal(survey?.stale, true);
  assert.notEqual(survey?.status, 'drafted');
});

test('tools appear only once they are relevant', () => {
  assert.deepEqual(visibleTools(empty), ['intake', 'repository']);
  assert.deepEqual(visibleTools(framed()), ['intake', 'repository', 'graph', 'drafts', 'propagate']);
});
