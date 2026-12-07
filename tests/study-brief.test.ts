import assert from 'node:assert/strict';
import test from 'node:test';
import { projectProgress } from '../src/research/progress.ts';
import { editFact, studyBrief, studyFacts } from '../src/research/study-brief.ts';
import type { Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};

test('an empty study asks only for the decision and the journey first', () => {
  const brief = studyBrief(empty, projectProgress(empty));
  assert.equal(brief.objective, undefined);
  assert.deepEqual(brief.questions.map((fact) => fact.id), ['decision', 'journey']);
  assert.equal(brief.known.length, 0);
  assert.ok(brief.unknown.every((fact) => fact.source === 'Unknown'));
});

test('once framed, questions follow the next step and never exceed three', () => {
  const framed = { ...empty, brief: { decision: 'Simplify checkout', product: 'Storefront' }, journey: 'Checkout' };
  const brief = studyBrief(framed, projectProgress(framed));
  assert.equal(brief.objective, 'Simplify checkout');
  assert.equal(projectProgress(framed).next?.id, 'repository');
  assert.deepEqual(brief.questions.map((fact) => fact.id), ['codebase']);
  assert.ok(brief.questions.length <= 3);
  assert.deepEqual(brief.known.map((fact) => fact.id), ['decision', 'journey', 'product']);
});

test('hypotheses are presented as assumptions, not findings', () => {
  const state = { ...empty, brief: { hypotheses: ['A shorter form reduces drop-off'] } };
  const brief = studyBrief(state, projectProgress(state));
  assert.deepEqual(brief.assumptions, ['A shorter form reduces drop-off']);
  assert.equal(studyFacts(state).find((fact) => fact.id === 'hypotheses')?.label, 'Assumptions to test');
});

test('inline edits return new values without mutating the workspace', () => {
  const frozen = Object.freeze({ ...empty, brief: Object.freeze({ product: 'Storefront' }) });
  const list = editFact(frozen, 'audience', ' Returning buyers \n\nFirst-time buyers ');
  assert.deepEqual(list.brief.audience, ['Returning buyers', 'First-time buyers']);
  assert.equal(list.brief.product, 'Storefront');
  assert.equal((frozen.brief as { audience?: unknown }).audience, undefined);
  assert.deepEqual(editFact(frozen, 'journey', ' Checkout '), { brief: frozen.brief, journey: 'Checkout' });
  assert.equal(editFact(frozen, 'decision', '   ').brief.decision, undefined, 'blank text becomes unknown again');
  assert.throws(() => editFact(frozen, 'codebase', 'x'), /own tool/);
});
