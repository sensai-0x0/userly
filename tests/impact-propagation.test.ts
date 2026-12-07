// v1.1 FE-04: relationships and invalidation on the recorded trace come only from the contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { confirmedInvalidation, relatedSteps, relationOf } from '../src/research/impact-propagation.ts';
import { impactTrace, type ImpactTrace } from '../src/workflow/impact.ts';

const fixture = (name: string): ImpactTrace =>
  impactTrace.parse(JSON.parse(readFileSync('src/workflow/fixtures/impact/' + name + '.json', 'utf8')).trace);

test('related steps follow recorded dependencies in both directions', () => {
  const trace = fixture('delivered');
  const related = relatedSteps(trace, 'evidence');
  const node = trace.nodes.find(({ step }) => step === 'evidence')!;
  assert.deepEqual([...related.upstream].sort(), [...node.dependsOn].sort());
  assert.ok(related.downstream.has('decision'), 'a decision builds on evidence');
  assert.equal(relationOf(related, 'decision'), 'downstream');
  assert.equal(relationOf(related, 'intent'), undefined);
  assert.equal(relationOf(null, 'decision'), undefined);
});

test('the research loop shows as both directions where the record has it', () => {
  const trace = fixture('delivered');
  const related = relatedSteps(trace, 'evidence');
  assert.equal(relationOf(related, 'delivery'), 'both', 'usability evidence needs a build, and a deployment plan needs the PMF signal');
  assert.equal(relationOf(relatedSteps(trace, 'research_plan'), 'delivery'), 'upstream', 'a usability plan needs a build');
});

test('confirmed invalidation lists stale steps and says history is kept', () => {
  assert.equal(confirmedInvalidation(fixture('delivered')).message, null);
  const revised = confirmedInvalidation(fixture('intent-revised'));
  assert.ok(revised.steps.some(({ step }) => step === 'decision'));
  assert.match(revised.message!, /Earlier versions are kept/);
});
