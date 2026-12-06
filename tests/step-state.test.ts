import assert from 'node:assert/strict';
import test from 'node:test';
import { projectProgress } from '../src/research/progress.ts';
import { stepExperience } from '../src/research/step-state.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};
const experience = (state: Workspace, id: string) => {
  const progress = projectProgress(state);
  return stepExperience(progress.stages.find((stage) => stage.id === id)!, progress);
};

test('a step with nothing missing is ready, offers its action and starts nothing', () => {
  const intake = experience(empty, 'intake');
  assert.equal(intake.state, 'INACTIVE');
  assert.equal(intake.headline, 'Ready when you are');
  assert.equal(intake.reason, 'Nothing runs until you start it.');
  assert.deepEqual(intake.action, { label: 'Frame the study', href: '#studio/frame' });
});

test('a waiting step names each prerequisite, where to settle it, and offers no action', () => {
  const usability = experience(empty, 'usability');
  assert.equal(usability.headline, 'Waiting on earlier steps');
  assert.deepEqual(usability.prerequisites.map(({ title, settled }) => [title, settled]),
    [['PMF experiment', false], ['Map the journey to code', false]]);
  assert.equal(usability.prerequisites[0].href, '#studio/artifacts/pmf');
  assert.equal(usability.action, undefined);
});

test('a drafted step is finished but never presented as evidence', () => {
  const framed = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
  const drafted = { ...framed, drafts: [{ id: 'd1', key: draftKey(framed, 'survey'), kind: 'survey' as const, content: '#', snapshotId: null, createdAt: '2026-12-07T00:00:00.000Z' }] };
  const survey = experience(drafted, 'survey');
  assert.equal(survey.state, 'FINISHED');
  assert.match(survey.reason, /still needs reviewed participant evidence/);
  assert.match(survey.output, /plan, not evidence/);
});

test('a stale step explains that its inputs changed', () => {
  const framed = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
  const old = { ...framed, drafts: [{ id: 'd1', key: 'older-inputs', kind: 'survey' as const, content: '#', snapshotId: null, createdAt: '2026-12-07T00:00:00.000Z' }] };
  const survey = experience(old, 'survey');
  assert.equal(survey.state, 'INACTIVE');
  assert.match(survey.reason, /older inputs/);
});

test('live measurement is later, not pending', () => {
  assert.equal(experience(empty, 'live').headline, 'Later');
});
