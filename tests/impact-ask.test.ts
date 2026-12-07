// v1.1 FE-03: what can be asked about a step, by whom, with what context, and where citations lead.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { askAllowed, askTasks, citationHref, contextSummary, failureMessages } from '../src/research/impact-ask.ts';
import { impactTrace, type ImpactTrace } from '../src/workflow/impact.ts';
import { intelligenceFailureCodes, intelligenceTasks } from '../src/workflow/impact-intelligence.ts';

const fixture = (name: string): ImpactTrace =>
  impactTrace.parse(JSON.parse(readFileSync('src/workflow/fixtures/impact/' + name + '.json', 'utf8')).trace);
const href = (id: string) => '#artifact/' + id;

test('only the tasks the service supports are offered; others say why not', () => {
  const offered = askTasks.filter(({ unavailable }) => unavailable === null).map(({ id }) => id);
  assert.deepEqual(offered, [...intelligenceTasks]);
  assert.ok(askTasks.filter(({ unavailable }) => unavailable !== null).every(({ unavailable }) => unavailable!.length > 20));
});

test('operators and research projects cannot ask, matching the service rule', () => {
  assert.equal(askAllowed('author', 'fixture'), null);
  assert.equal(askAllowed('reviewer', 'fixture'), null);
  assert.match(askAllowed('operator', 'fixture')!, /Operator/);
  assert.match(askAllowed('author', 'research')!, /synthetic fixture/);
});

test('the context summary counts what is sent and names what never is', () => {
  const trace = fixture('decision-reviewed');
  const decision = trace.nodes.find(({ step }) => step === 'decision')!;
  const { sent, withheld } = contextSummary(trace, decision);
  assert.match(sent[0], /product decision/);
  assert.ok(sent.some((line) => /artifact header/.test(line)));
  assert.ok(withheld.includes('Participant data') && withheld.includes('Evidence summaries'));
});

test('citations link to steps and artifacts, and evidence IDs stay plain', () => {
  const trace = fixture('decision-reviewed');
  const artifact = trace.nodes.find(({ step }) => step === 'decision')!.artifacts[0].id;
  assert.equal(citationHref(trace, 'evidence', href), '#impact/trace/evidence');
  assert.equal(citationHref(trace, artifact, href), '#artifact/' + artifact);
  assert.equal(citationHref(trace, 'E1', href), null);
});

test('every failure code the service can return has a plain message', () => {
  assert.deepEqual(Object.keys(failureMessages).sort(), [...intelligenceFailureCodes].sort());
});
