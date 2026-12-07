// Agent interview A1: pure domain rules. Key ownership, stage coverage, the backflow indicator
// lifecycle and input validation. No I/O.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  indicatorFor, interviewTurnInput, keyOwner, latestProposals, stageCoverage, stageKeys, type InterviewProposal, type KnownFact,
} from '../src/workflow/interview.ts';

const at = '2026-12-07T00:00:00.000Z';

function proposal(overrides: Partial<InterviewProposal>): InterviewProposal {
  return {
    id: 'prop_00000001', projectId: 'fixture', version: 1, fromStage: 'pmf', toStage: 'ideation', key: 'market',
    before: 'Small SaaS teams', after: 'Agencies', classification: 'user_fact', reason: 'Said during the PMF interview.',
    sourceTurnId: 'turn_00000001', status: 'pending', seen: false, actor: 'author', createdAt: at, updatedAt: at, ...overrides,
  };
}

const fact = (value: string, classification: KnownFact['classification'] = 'user_fact'): KnownFact => ({ value, classification });

test('each context key is owned by the first stage that documents it', () => {
  assert.equal(keyOwner('audience'), 'ideation');
  assert.equal(keyOwner('market'), 'ideation');
  assert.equal(keyOwner('journey'), 'discovery');
  assert.equal(keyOwner('poc_features'), 'poc');
  assert.equal(keyOwner('release_context'), 'deployment');
  assert.equal(keyOwner('not_a_key'), null);
});

test('stage keys list required keys first and carry their owner', () => {
  const pmf = stageKeys('pmf');
  assert.deepEqual(pmf.filter((item) => item.required).map(({ key }) => key), ['market', 'alternatives']);
  assert.ok(pmf.every(({ owner }) => owner === 'ideation'), 'PMF inherits every key from Ideation');
  const discovery = stageKeys('discovery');
  assert.equal(discovery[0].required, true);
  assert.equal(discovery.find(({ key }) => key === 'journey')?.owner, 'discovery');
});

test('coverage weighs required keys double and assumptions at half', () => {
  const empty = stageCoverage('deployment', new Map());
  assert.equal(empty.confidence, 0);
  assert.equal(empty.complete, false);
  assert.deepEqual(empty.keys.map(({ status }) => status), ['missing', 'missing']);

  const assumed = stageCoverage('deployment', new Map([['release_context', fact('Beta', 'generated_assumption')], ['feedback_channels', fact('Email')]]));
  assert.equal(assumed.confidence, 0.75);
  assert.equal(assumed.complete, true, 'an assumption keeps the phase moving');
  assert.equal(assumed.keys[0].status, 'assumed');

  const ideation = stageCoverage('ideation', new Map([['product_name', fact('Acme')], ['problem', fact('Lost context')]]));
  assert.equal(ideation.complete, false, 'required audience and objectives are still missing');
  assert.ok(ideation.confidence > 0 && ideation.confidence < 0.5);
});

test('latest proposals reduce append-only versions to the newest per id', () => {
  const records = [proposal({}), proposal({ version: 2, seen: true }), proposal({ id: 'prop_00000002', key: 'alternatives' })];
  const latest = latestProposals(records);
  assert.equal(latest.length, 2);
  assert.equal(latest.find(({ id }) => id === 'prop_00000001')?.version, 2);
});

test('indicator: glow with the arrow until first seen, then glow, then a calm dot', () => {
  assert.equal(indicatorFor('ideation', []), 'none');
  const first = proposal({});
  assert.equal(indicatorFor('ideation', [first]), 'glow-first');
  assert.equal(indicatorFor('discovery', [first]), 'none', 'only the target stage glows');
  const seen = { ...first, version: 2, seen: true };
  assert.equal(indicatorFor('ideation', [seen]), 'glow');
  const second = proposal({ id: 'prop_00000002', key: 'alternatives' });
  assert.equal(indicatorFor('ideation', [seen, second]), 'glow', 'the arrow appears only the first time a stage is updated');
  const resolved = [{ ...seen, version: 3, status: 'accepted' as const }, { ...second, version: 2, status: 'dismissed' as const, seen: true }];
  assert.equal(indicatorFor('ideation', resolved), 'resolved');
});

test('turn input requires text only for answers and bounds its size', () => {
  assert.ok(interviewTurnInput.safeParse({ key: 'k-1', stage: 'ideation', intent: 'open' }).success);
  assert.ok(interviewTurnInput.safeParse({ key: 'k-1', stage: 'ideation', intent: 'skip' }).success);
  assert.equal(interviewTurnInput.safeParse({ key: 'k-1', stage: 'ideation', intent: 'answer', text: '   ' }).success, false);
  assert.equal(interviewTurnInput.safeParse({ key: 'k-1', stage: 'ideation', intent: 'answer', text: 'x'.repeat(8_001) }).success, false);
  assert.equal(interviewTurnInput.safeParse({ key: 'k-1', stage: 'nowhere', intent: 'open' }).success, false);
  const parsed = interviewTurnInput.parse({ key: 'k-1', stage: 'ideation', intent: 'answer', text: 'Acme' });
  assert.equal(parsed.inputMode, 'typed');
});
