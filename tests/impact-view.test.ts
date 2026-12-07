// v1.1 FE-01: presentation of the recorded trace against the published impact-1 fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { connectorTo, nodeDisplays, toneOf, traceSummary } from '../src/research/impact-view.ts';
import { impactTrace, type ImpactTrace } from '../src/workflow/impact.ts';

const fixture = (name: string): ImpactTrace =>
  impactTrace.parse(JSON.parse(readFileSync('src/workflow/fixtures/impact/' + name + '.json', 'utf8')).trace);
const displays = (trace: ImpactTrace) => Object.fromEntries(nodeDisplays(trace));

test('an empty study points at product intent and folds every later step', () => {
  const trace = fixture('empty');
  const shown = displays(trace);
  assert.equal(shown.intent, 'next');
  assert.ok(['assumptions', 'evidence', 'outcome'].every((step) => shown[step] === 'compact'));
  assert.match(traceSummary(trace), /^Nothing is recorded/);
});

test('recorded steps stay open and the recommended step is next', () => {
  const trace = fixture('decision-reviewed');
  const shown = displays(trace);
  assert.equal(shown[trace.recommended!.step], 'next');
  assert.equal(shown.evidence, 'open');
  assert.match(traceSummary(trace), /^Up next: engineering change/);
});

test('tones never claim more than the contract states', () => {
  const delivered = fixture('delivered');
  const byStep = Object.fromEntries(delivered.nodes.map((node) => [node.step, toneOf(node).tone]));
  assert.equal(byStep.delivery, 'done');
  assert.equal(byStep.outcome, 'blocked', 'an outcome without a connected source is not finished');
  const revised = Object.fromEntries(fixture('intent-revised').nodes.map((node) => [node.step, toneOf(node).tone]));
  assert.equal(revised.decision, 'stale');
  assert.match(traceSummary(delivered), /Nothing can move forward/);
});

test('connectors are solid only along real, finished and current dependencies', () => {
  const trace = fixture('delivered');
  const index = (step: string) => trace.nodes.findIndex((node) => node.step === step);
  assert.equal(connectorTo(trace, index('assumptions')), 'solid', 'assumptions depend on a finished intent');
  assert.equal(connectorTo(trace, index('outcome')), 'solid', 'the measurement plan depends on finished delivery');
  const revised = fixture('intent-revised');
  assert.ok(revised.nodes.every((_, position) => position === 0 || connectorTo(revised, position) === 'dashed'),
    'nothing continues from stale work');
});
