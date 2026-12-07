// Agent interview A1: the deterministic scripted interviewer used when no model is configured.
import assert from 'node:assert/strict';
import test from 'node:test';
import { scriptedInterviewer } from '../server/interview-scripted.ts';
import type { InterviewerInput } from '../server/interviewer.ts';
import { agentReply, type KnownFact } from '../src/workflow/interview.ts';

const fact = (value: string, classification: KnownFact['classification'] = 'user_fact'): KnownFact => ({ value, classification });

function input(overrides: Partial<InterviewerInput>): InterviewerInput {
  return {
    stage: 'ideation', intent: 'open', text: '', inputMode: 'typed', asked: null,
    known: new Map([['product_name', fact('Acme')]]), skipped: new Set(), history: [], ...overrides,
  };
}

async function reply(overrides: Partial<InterviewerInput>) {
  return agentReply.parse(await scriptedInterviewer.reply(input(overrides), AbortSignal.timeout(1_000)));
}

test('open asks the first missing required key and never a known one', async () => {
  const output = await reply({});
  assert.equal(output.asks, 'problem', 'product name is already known');
  assert.match(output.text, /problem/i);
  assert.deepEqual(output.patches, []);
});

test('an answer settles the asked key and moves to the next', async () => {
  const output = await reply({ intent: 'answer', asked: 'problem', text: 'Teams lose research context between studies.' });
  assert.deepEqual(output.patches, [{ key: 'problem', value: 'Teams lose research context between studies.', classification: 'user_fact' }]);
  assert.equal(output.asks, 'audience');
  assert.ok(output.suggestions.length > 0 && output.suggestions.length <= 4, 'audience offers tappable suggestions');
});

test('a brain dump fills every labelled topic at once and skips them as questions', async () => {
  const text = 'Teams lose context\nAudience: Product researchers at small SaaS companies\nObjectives: Ten validated interviews this quarter';
  const output = await reply({ intent: 'answer', asked: 'problem', text });
  assert.deepEqual(output.patches.map(({ key }) => key).sort(), ['audience', 'objectives', 'problem']);
  assert.equal(output.patches.find(({ key }) => key === 'problem')?.value, 'Teams lose context');
  assert.notEqual(output.asks, 'audience');
  assert.notEqual(output.asks, 'objectives');
  assert.match(output.text, /3/, 'reflects how much it understood');
});

test('skip moves on without writing and never asks the skipped key again this stage', async () => {
  const output = await reply({ intent: 'skip', asked: 'problem', skipped: new Set(['problem']) });
  assert.deepEqual(output.patches, []);
  assert.equal(output.asks, 'audience');
});

test('suggest records an explicit assumption, not a fact', async () => {
  const output = await reply({ intent: 'suggest', asked: 'constraints' });
  assert.equal(output.patches.length, 1);
  assert.equal(output.patches[0].key, 'constraints');
  assert.equal(output.patches[0].classification, 'generated_assumption');
  assert.match(output.text, /assum/i);
});

test('suggest without a safe default says so and keeps asking', async () => {
  const output = await reply({ intent: 'suggest', asked: 'problem' });
  assert.deepEqual(output.patches, []);
  assert.equal(output.asks, 'problem');
});

test('a later stage opens by carrying forward what earlier stages settled', async () => {
  const known = new Map([['product_name', fact('Acme')], ['market', fact('Small SaaS teams')], ['audience', fact('Researchers')]]);
  const output = await reply({ stage: 'pmf', known });
  assert.match(output.text, /Small SaaS teams/);
  assert.equal(output.asks, 'alternatives');
});

test('changing what an earlier phase settled is described as flagged, not as noted', async () => {
  const known = new Map([['product_name', fact('Acme')], ['market', fact('Small SaaS teams')]]);
  const output = await reply({ stage: 'pmf', known, intent: 'answer', asked: 'alternatives', text: 'Market: Design agencies' });
  assert.match(output.text, /flag.*Ideation/i);
  assert.doesNotMatch(output.text, /noted under market/i);
});

test('a finished stage invites changes instead of inventing questions', async () => {
  const known = new Map([['release_context', fact('Private beta')], ['feedback_channels', fact('In-app')]]);
  const output = await reply({ stage: 'deployment', known });
  assert.equal(output.asks, null);
  assert.deepEqual(output.suggestions, []);
});

test('an answer with no asked key and no topic label writes nothing and says why', async () => {
  const output = await reply({ intent: 'answer', asked: null, text: 'Actually it is more for agencies' });
  assert.deepEqual(output.patches, []);
  assert.match(output.text, /which part/i);
});
