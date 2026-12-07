// Agent interview A6: the end-of-interview tool picker. A pure capture map: what each tool would
// read, what it could write (as a previewed draft), what that needs from the interview, and that
// nothing is connected or sent from this build.
import assert from 'node:assert/strict';
import test from 'node:test';
import { integrationPlans, toolCatalogue } from '../src/research/integrations.ts';
import { indicators, stageCoverage, type InterviewView, type KnownFact } from '../src/workflow/interview.ts';
import { lifecycleStages } from '../src/workflow/lifecycle.ts';

function view(facts: Record<string, string>): InterviewView {
  const known = new Map<string, KnownFact>(Object.entries(facts).map(([key, value]) => [key, { value, classification: 'user_fact' }]));
  return {
    projectId: 'fixture', provider: { name: 'Scripted interviewer', source: 'scripted' },
    stages: lifecycleStages.map((stage) => stageCoverage(stage, known)), turns: [], proposals: [], transcription: { available: false },
    indicators: indicators([]),
  };
}

test('the catalogue covers the tools the owner chose, each with reads, writes and a category', () => {
  assert.deepEqual(toolCatalogue.map(({ id }) => id), ['github', 'linear', 'notion', 'figma', 'typeform', 'maze', 'dovetail', 'slack']);
  for (const tool of toolCatalogue) {
    assert.ok(tool.reads.length > 0, tool.id + ' reads something');
    assert.ok(tool.writes.length > 0, tool.id + ' proposes a draft');
  }
  const consent = toolCatalogue.filter(({ participantData }) => participantData).map(({ id }) => id);
  assert.deepEqual(consent, ['typeform', 'maze', 'dovetail'], 'tools that touch participant data need consent first');
});

test('drafts are built from what the interview settled and name what is still missing', () => {
  const plans = integrationPlans(view({
    product_name: 'Research Hub', poc_features: 'Import notes\nTag insights', journey: 'Import to first insight',
    research_questions: 'How do teams keep context today?\nWhat makes it painful?',
  }));
  const linear = plans.find(({ tool }) => tool.id === 'linear')!;
  assert.equal(linear.ready, true);
  assert.match(linear.drafts[0].preview, /Research Hub/);
  assert.match(linear.drafts[0].preview, /Import notes/);
  assert.match(linear.drafts[0].preview, /Tag insights/);

  const typeform = plans.find(({ tool }) => tool.id === 'typeform')!;
  assert.match(typeform.drafts[0].preview, /How do teams keep context today\?/);

  const slack = plans.find(({ tool }) => tool.id === 'slack')!;
  assert.equal(slack.ready, false);
  assert.deepEqual(slack.missing, ['Feedback channels']);
});

test('ready tools come first, and nothing is ever reported as connected or sent', () => {
  const plans = integrationPlans(view({ product_name: 'Research Hub', poc_features: 'Import notes', journey: 'Import' }));
  const firstNotReady = plans.findIndex(({ ready }) => !ready);
  assert.ok(plans.slice(firstNotReady).every(({ ready }) => !ready), 'ready plans are grouped first');
  assert.ok(plans.every(({ connection }) => connection === 'not-connected'));
  assert.ok(plans.every(({ drafts }) => drafts.every(({ status }) => status === 'draft')));
});

test('an empty interview still offers every tool, with honest gaps', () => {
  const plans = integrationPlans(view({}));
  assert.equal(plans.length, toolCatalogue.length);
  const notion = plans.find(({ tool }) => tool.id === 'notion')!;
  assert.match(notion.drafts[0].preview, /0 of/, 'phase briefs are summarised even when empty');
  assert.ok(plans.some(({ missing }) => missing.length > 0));
});
