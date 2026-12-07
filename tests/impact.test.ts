import assert from 'node:assert/strict';
import test from 'node:test';
import { assessGate } from '../server/gate.ts';
import { buildScenarios, fixtureClock, type ScenarioName } from '../server/impact-fixtures.ts';
import { artifactKinds } from '../src/workflow/artifacts.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { impactContract, impactTrace, stepOf, traceProblems, traceSteps, type ImpactTrace, type TraceStep } from '../src/workflow/impact.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';

const scenarios = await buildScenarios();
const projectOf = (name: ScenarioName): Project => scenarios.find((item) => item.name === name)!.project;
const traceOf = (name: ScenarioName, role: 'author' | 'reviewer' | 'operator' = 'author') =>
  deriveTrace(projectOf(name), { now: fixtureClock, role });
const node = (trace: ImpactTrace, step: TraceStep) => trace.nodes.find((item) => item.step === step)!;

test('impact-1 maps every artifact kind to exactly one trace step', () => {
  assert.deepEqual(traceProblems(), []);
  assert.equal(new Set(artifactKinds.map(stepOf)).size, traceSteps.length);
  const contract = impactContract();
  assert.equal(contract.version, 'impact-1');
  assert.deepEqual(contract.reserved, { execution: ['ERROR'], review: ['REJECTED'] });
});

test('every scenario derives a valid, deterministic trace for each role', () => {
  for (const { name } of scenarios) {
    for (const role of ['author', 'reviewer', 'operator'] as const) {
      const trace = traceOf(name, role);
      assert.ok(impactTrace.safeParse(trace).success, name + '/' + role + ': ' + JSON.stringify(impactTrace.safeParse(trace).error?.issues));
      assert.deepEqual(traceOf(name, role), trace, 'deterministic');
      assert.ok(trace.nodes.every((item) => item.execution !== 'ERROR' && item.review !== 'REJECTED'));
    }
  }
});

test('an empty project recommends framing the product intent and shows nothing as finished', () => {
  const trace = traceOf('empty');
  const intent = node(trace, 'intent');
  assert.equal(intent.execution, 'INACTIVE');
  assert.equal(intent.readiness, 'READY');
  assert.equal(intent.review, null);
  assert.equal(intent.freshness, 'UNKNOWN');
  assert.deepEqual(trace.recommended, { step: 'intent', action: 'draft_research_intent', role: 'author', reason: trace.recommended?.reason });
  assert.equal(trace.counts.finished, 0);
  const evidence = node(trace, 'evidence');
  assert.equal(evidence.readiness, 'BLOCKED');
  assert.equal(evidence.evidenceSupport, 'UNSUPPORTED');
  assert.ok(evidence.blockers.length > 0);
  assert.equal(node(trace, 'outcome').integration, 'DISCONNECTED');
});

test('a drafted intent is pending independent review and explains why an author cannot approve it', () => {
  const intent = node(traceOf('intent-drafted'), 'intent');
  assert.equal(intent.execution, 'ACTIVE');
  assert.equal(intent.review, 'IN_REVIEW');
  assert.equal(intent.readiness, 'PENDING');
  assert.equal(intent.freshness, 'CURRENT');
  const approve = intent.actions.find((item) => item.action === 'agree_research_direction')!;
  assert.equal(approve.role, 'reviewer');
  assert.equal(approve.enabled, false);
  assert.match(approve.unavailableBecause!, /reviewer/i);
  const asReviewer = node(traceOf('intent-drafted', 'reviewer'), 'intent').actions.find((item) => item.action === 'agree_research_direction')!;
  assert.equal(asReviewer.enabled, true);
  assert.ok(node(traceOf('intent-drafted', 'operator'), 'intent').actions.every((item) => !item.enabled));
});

test('partial evidence is reported as partial and names the delivery step a usability plan waits for', () => {
  const trace = traceOf('evidence-partial');
  const evidence = node(trace, 'evidence');
  assert.equal(evidence.execution, 'ACTIVE');
  assert.equal(evidence.evidenceSupport, 'PARTIAL');
  assert.equal(evidence.integration, 'NOT_REQUIRED');
  const plan = node(trace, 'research_plan');
  const waiting = plan.blockers.find((item) => item.kinds.includes('build_receipt'))!;
  assert.equal(waiting.code, 'MISSING_PREREQUISITE');
  assert.equal(waiting.step, 'delivery');
  assert.ok(plan.dependsOn.includes('delivery'));
});

test('a reviewed decision is finished and supported by reviewed evidence', () => {
  const trace = traceOf('decision-reviewed');
  const decision = node(trace, 'decision');
  assert.equal(decision.execution, 'FINISHED');
  assert.equal(decision.review, 'APPROVED');
  assert.equal(decision.readiness, 'READY');
  assert.equal(node(trace, 'evidence').evidenceSupport, 'SUPPORTED');
  assert.equal(node(trace, 'engineering_change').readiness, 'READY');
  assert.equal(trace.recommended?.action, 'draft_followup');
});

test('a delivered change cannot claim a measured outcome without a connected source', () => {
  const trace = traceOf('delivered');
  assert.equal(node(trace, 'delivery').execution, 'FINISHED');
  const change = node(trace, 'engineering_change');
  assert.equal(change.execution, 'FINISHED', 'kinds without a workflow review settle once recorded');
  assert.equal(change.artifacts.find((item) => item.kind === 'design_brief')?.review, null);
  assert.equal(change.review, 'APPROVED');
  const outcome = node(trace, 'outcome');
  assert.notEqual(outcome.execution, 'FINISHED');
  assert.equal(outcome.readiness, 'BLOCKED');
  assert.equal(outcome.integration, 'DISCONNECTED');
  assert.ok(outcome.blockers.some((item) => item.code === 'NOT_CONNECTED'));
  const capture = outcome.actions.find((item) => item.action === 'start_live_capture')!;
  assert.equal(capture.enabled, false);
  assert.match(capture.unavailableBecause!, /outside Userly/);
});

test('revising the intent keeps its history and marks superseded downstream work stale', () => {
  const trace = traceOf('intent-revised');
  const intent = node(trace, 'intent');
  assert.equal(intent.artifacts.length, 1);
  assert.equal(intent.artifacts[0].history.length, 1);
  assert.equal(intent.supersededCount, 1);
  const decision = node(trace, 'decision');
  assert.equal(decision.artifacts.length, 0);
  assert.equal(decision.freshness, 'STALE');
  assert.equal(decision.execution, 'INACTIVE');
  assert.ok(decision.supersededCount > 0);
  assert.ok(trace.counts.stale >= 6);
});

test('research-mode projects are read-only here and their evidence source is not connected', () => {
  const research: Project = { ...projectOf('decision-reviewed'), mode: 'research' };
  const trace = deriveTrace(research, { now: fixtureClock, role: 'author' });
  assert.equal(node(trace, 'evidence').integration, 'DISCONNECTED');
  for (const item of trace.nodes.flatMap(({ actions }) => actions)) {
    assert.equal(item.enabled, false);
    assert.match(item.unavailableBecause!, /fixture/);
  }
});

test('the trace agrees with the gate when expired consent makes reviewed work unusable', () => {
  const later = '2026-03-01T00:00:00.000Z';
  const partial = projectOf('evidence-partial');
  const action = deriveTrace(partial, { now: later, role: 'reviewer' }).nodes.find(({ step }) => step === 'evidence')!
    .actions.find(({ action: name }) => name === 'review_pmf_signals')!;
  const pmf = partial.artifacts.find(({ kind, supersededBy }) => kind === 'pmf_readout' && supersededBy === undefined)!;
  const gate = assessGate(partial, {
    key: 'consistency', expectedRevision: partial.revision, phase: 'pmf', action: 'review_pmf_signals', inputs: [],
    data: { artifactId: pmf.id, digest: pmf.digest, rationale: 'Consistency check' },
  }, { id: 'fixture-reviewer', role: 'reviewer' }, later);
  assert.equal(gate.status, 'HOLD');
  assert.equal(action.enabled, false, 'the trace must not enable what the gate holds');
  assert.match(action.unavailableBecause!, /gate would hold/);

  const decision = deriveTrace(projectOf('decision-reviewed'), { now: later, role: 'author' }).nodes.find(({ step }) => step === 'decision')!;
  assert.notEqual(decision.execution, 'FINISHED');
  assert.equal(decision.readiness, 'BLOCKED');
});

test('expired consent makes otherwise reviewed evidence partial and lists the consent blocker', () => {
  const trace = deriveTrace(projectOf('decision-reviewed'), { now: '2026-03-01T00:00:00.000Z', role: 'author' });
  const evidence = node(trace, 'evidence');
  assert.notEqual(evidence.evidenceSupport, 'SUPPORTED');
  assert.ok(evidence.blockers.some((item) => item.code === 'CONSENT_REQUIRED'));
});
