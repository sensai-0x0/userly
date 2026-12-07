// Agent interview A3: the pure browser state for the conversation, phase rail and living canvas.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canvasSections, currentPrompt, initialInterviewUi, interviewUiReducer, needsOpening, nextStage, patchChips, pendingFor, railItems,
  unseenFor,
} from '../src/research/interview.ts';
import {
  indicators, stageCoverage, type InterviewProposal, type InterviewTurn, type InterviewTurnResponse, type InterviewView,
} from '../src/workflow/interview.ts';
import { lifecycleStages } from '../src/workflow/lifecycle.ts';

const at = '2026-12-08T00:00:00.000Z';
let ids = 0;
const id = (prefix: string) => prefix + '_' + String(++ids).padStart(8, '0');

function turn(overrides: Partial<InterviewTurn>): InterviewTurn {
  return {
    id: id('turn'), projectId: 'fixture', stage: 'ideation', seq: ids, role: 'agent', text: 'What problem does it solve?', intent: null,
    inputMode: null, asks: 'problem', suggestions: [], patches: [], provider: 'Scripted interviewer', promptVersion: 'scripted-1', createdAt: at,
    ...overrides,
  };
}

function proposal(overrides: Partial<InterviewProposal> = {}): InterviewProposal {
  return {
    id: id('prop'), projectId: 'fixture', version: 1, fromStage: 'pmf', toStage: 'ideation', key: 'market', before: 'SaaS', after: 'Agencies',
    classification: 'user_fact', reason: 'Said in PMF.', sourceTurnId: 'turn_00000001', status: 'pending', seen: false, actor: 'author',
    createdAt: at, updatedAt: at, ...overrides,
  };
}

function view(turns: InterviewTurn[] = [], proposals: InterviewProposal[] = [], known = new Map()): InterviewView {
  return {
    projectId: 'fixture', provider: { name: 'Scripted interviewer', source: 'scripted' },
    stages: lifecycleStages.map((stage) => stageCoverage(stage, known)), turns, proposals, transcription: { available: false },
    indicators: indicators(proposals),
  };
}

test('a phase without turns needs opening; one with turns does not', () => {
  const current = view([turn({ stage: 'ideation' })]);
  assert.equal(needsOpening(current, 'ideation'), false);
  assert.equal(needsOpening(current, 'discovery'), true);
});

test('the current prompt comes from the latest agent turn in the phase', () => {
  const current = view([
    turn({ asks: 'problem', suggestions: [] }),
    turn({ role: 'user', asks: null, intent: 'answer', inputMode: 'typed', text: 'Lost context', provider: null, promptVersion: null }),
    turn({ asks: 'audience', suggestions: ['Researchers'] }),
  ]);
  assert.deepEqual(currentPrompt(current, 'ideation'), { asks: 'audience', suggestions: ['Researchers'] });
  assert.deepEqual(currentPrompt(current, 'pmf'), { asks: null, suggestions: [] });
});

test('the rail shows confidence, the current phase and each indicator state', () => {
  const pending = proposal();
  const items = railItems(view([], [pending]), 'pmf');
  assert.equal(items.length, 6);
  assert.equal(items.find(({ stage }) => stage === 'pmf')?.current, true);
  const ideation = items.find(({ stage }) => stage === 'ideation')!;
  assert.equal(ideation.indicator, 'glow-first');
  assert.equal(ideation.pending, 1);
  assert.match(ideation.description, /update to review/);
});

test('the canvas groups the phase keys under the document sections', () => {
  const known = new Map([['problem', { value: 'Lost context', classification: 'user_fact' as const }]]);
  const sections = canvasSections(view([], [], known), 'ideation');
  const problem = sections.find(({ id: section }) => section === 'problem_statement')!;
  assert.equal(problem.title, 'Problem statement');
  assert.deepEqual(problem.keys.map(({ key, status }) => [key, status]), [['problem', 'settled'], ['audience', 'missing']]);
  const audience = sections.find(({ id: section }) => section === 'audience')!;
  assert.deepEqual(audience.keys.map(({ key }) => key), ['market'], 'a shared key is shown once, under its first section');
  const allKeys = sections.flatMap(({ keys }) => keys.map(({ key }) => key));
  assert.equal(new Set(allKeys).size, allKeys.length);
});

test('pending and unseen proposals are found for the phase they update', () => {
  const unseen = proposal();
  const seen = proposal({ key: 'alternatives', seen: true });
  const resolved = proposal({ key: 'constraints', status: 'accepted', seen: true });
  const current = view([], [unseen, seen, resolved]);
  assert.deepEqual(pendingFor(current, 'ideation').map(({ key }) => key), ['market', 'alternatives']);
  assert.deepEqual(unseenFor(current, 'ideation').map(({ key }) => key), ['market']);
  assert.deepEqual(pendingFor(current, 'pmf'), []);
});

test('the next phase is the first unfinished one after the current', () => {
  const known = new Map(['product_name', 'problem', 'audience', 'objectives', 'product_vision', 'market', 'value_proposition', 'alternatives',
    'constraints', 'assumptions', 'success_criteria'].map((key) => [key, { value: 'x', classification: 'user_fact' as const }]));
  const current = view([], [], known);
  assert.equal(nextStage(current, 'ideation'), 'discovery');
  assert.equal(nextStage(current, 'discovery'), 'poc', 'PMF is already covered by what Ideation settled');
  assert.equal(nextStage(view(), 'deployment'), null);
});

test('patch chips say what was noted, assumed or flagged for an earlier phase', () => {
  const agent = turn({ patches: [
    { key: 'problem', value: 'Lost context', classification: 'user_fact', outcome: 'written' },
    { key: 'constraints', value: 'Small team', classification: 'generated_assumption', outcome: 'written' },
    { key: 'market', value: 'Agencies', classification: 'user_fact', outcome: 'proposed' },
    { key: 'audience', value: 'Same', classification: 'user_fact', outcome: 'unchanged' },
  ] });
  assert.deepEqual(patchChips(agent).map(({ text, tone }) => [text, tone]), [
    ['Noted: Problem', 'noted'], ['Assumed: Constraints', 'assumed'], ['Flagged for Ideation: Market', 'flagged'],
  ]);
});

test('the reducer shows the user turn at once, then merges the reply without mutating state', () => {
  const loaded = interviewUiReducer(initialInterviewUi, { type: 'loaded', view: view([turn({})]) });
  const sending = interviewUiReducer(loaded, { type: 'sending', stage: 'ideation', text: 'Lost context', intent: 'answer', inputMode: 'typed' });
  assert.equal(sending.sending?.text, 'Lost context');
  assert.equal(loaded.sending, null, 'previous state is untouched');

  const user = turn({ role: 'user', intent: 'answer', inputMode: 'typed', text: 'Lost context', asks: null, provider: null, promptVersion: null });
  const agent = turn({ asks: 'audience', patches: [{ key: 'problem', value: 'Lost context', classification: 'user_fact', outcome: 'written' }] });
  const known = new Map([['problem', { value: 'Lost context', classification: 'user_fact' as const }]]);
  const pending = proposal();
  const response: InterviewTurnResponse = { user, agent, coverage: stageCoverage('ideation', known), proposals: [pending], replayed: false };
  const replied = interviewUiReducer(sending, { type: 'replied', response });
  assert.equal(replied.sending, null);
  assert.equal(replied.view?.turns.length, 3);
  assert.equal(replied.view?.stages[0].keys.find(({ key }) => key === 'problem')?.status, 'settled');
  assert.equal(replied.view?.indicators.ideation, 'glow-first');
  assert.deepEqual(replied.fresh, ['problem']);
  assert.equal(sending.view?.turns.length, 1, 'merging never mutates the previous view');

  const again = interviewUiReducer(replied, { type: 'replied', response: { ...response, replayed: true } });
  assert.equal(again.view?.turns.length, 3, 'a replayed reply is not appended twice');

  const failed = interviewUiReducer(sending, { type: 'failed', message: 'Offline' });
  assert.equal(failed.sending, null);
  assert.equal(failed.error, 'Offline');

  const seen = interviewUiReducer(replied, { type: 'proposal', proposal: { ...pending, version: 2, seen: true } });
  assert.equal(seen.view?.indicators.ideation, 'glow');
});
