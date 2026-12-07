import assert from 'node:assert/strict';
import test from 'node:test';
import { lifecycleSteps, lifecycleSummary } from '../src/research/lifecycle-map.ts';
import { projectProgress } from '../src/research/progress.ts';
import type { Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};

test('every browser stage and studio stage belongs to exactly one lifecycle step', () => {
  const stageIds = projectProgress(empty).stages.map((stage) => stage.id).sort();
  assert.deepEqual(lifecycleSteps.flatMap((step) => step.projectStages).sort(), stageIds);
  assert.deepEqual(lifecycleSteps.map((step) => step.studioStage).sort(), ['deployment', 'discovery', 'ideation', 'pmf', 'poc', 'usability']);
  assert.deepEqual(lifecycleSteps.map((step) => step.label), ['Frame', 'Discover', 'Validate', 'Test', 'Build', 'Learn']);
});

test('every lifecycle step describes the phase in plain language', () => {
  for (const step of lifecycleSteps) {
    assert.ok(step.description.length >= 80, step.id + ' needs a useful description');
    assert.ok(!step.description.includes('G0'), step.id + ' keeps gate identifiers out of the prose');
  }
  assert.equal(new Set(lifecycleSteps.map((step) => step.description)).size, lifecycleSteps.length);
});

test('an empty project is framing next and everything after waits', () => {
  const summary = lifecycleSummary(projectProgress(empty));
  assert.equal(summary[0].status, 'next');
  assert.equal(summary[0].href, '#studio/frame');
  assert.deepEqual(summary.slice(1, 5).map((item) => item.status), ['waiting', 'waiting', 'waiting', 'waiting']);
  assert.equal(summary[5].status, 'blocked', 'Learn is after the proof of concept');
});

test('a step is settled only when all of its stages are, and drafts never read as done', () => {
  const framed = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
  const partial = lifecycleSummary(projectProgress(framed));
  assert.equal(partial[0].settled, 1);
  assert.equal(partial[0].status, 'next', 'repository is still to do inside Frame');
  assert.equal(partial[0].href, '#studio/codebase');
  assert.equal(partial[1].status, 'ready', 'the survey can start once the study is framed');
});
