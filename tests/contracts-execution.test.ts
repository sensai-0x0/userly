// Phase 1 contract tests: the execution-state vocabulary, exception policy and document contracts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { behaviourProfile } from '../src/workflow/behaviour.ts';
import { canReclassify, contextClassifications } from '../src/workflow/context.ts';
import { apiContract, workflowProblems } from '../src/workflow/contracts.ts';
import { documentRevision, stageReadiness, toMarkdown } from '../src/workflow/documents.ts';
import {
  activeTransitions, executionEvents, executionStates, isLegal, legalReasons, primaryTransitions, stageExecution,
  initialExecution, statusReasons,
} from '../src/workflow/execution.ts';
import { backoffMs, entersError, exceptionCatalogue, exceptionCodes, mayRetry } from '../src/workflow/exceptions.ts';
import { httpContract } from '../src/workflow/http-contracts.ts';
import { downstreamOf, lifecycleProblems, lifecycleStages, stageOfPhase, upstreamOf } from '../src/workflow/lifecycle.ts';

test('EV-SM-01: the primary transition table holds exactly the eight required rows', () => {
  const rows = primaryTransitions.map(({ from, event, to }) => from + ' ' + event + ' ' + to);
  assert.deepEqual(rows, [
    'INACTIVE START ACTIVE', 'ACTIVE COMPLETE FINISHED', 'ACTIVE FAIL ERROR', 'ACTIVE CANCEL INACTIVE',
    'ERROR RETRY ACTIVE', 'ERROR RESET INACTIVE', 'FINISHED REOPEN ACTIVE', 'FINISHED INVALIDATE INACTIVE',
  ]);
  for (const row of primaryTransitions) assert.ok(isLegal(row.to, row.reason), row.event + ' lands on a legal reason');
  const stale = primaryTransitions.find(({ event }) => event === 'INVALIDATE');
  assert.equal(stale?.reason, 'STALE');
});

test('EV-SM-02: no other state/event pair is a primary transition', () => {
  const declared = new Set(primaryTransitions.map(({ from, event }) => from + '/' + event));
  const secondary = new Set(Object.keys(activeTransitions));
  for (const state of executionStates) {
    for (const event of executionEvents) {
      if (declared.has(state + '/' + event)) continue;
      if (state === 'ACTIVE' && secondary.has(event)) continue;
      assert.ok(!primaryTransitions.some((row) => row.from === state && row.event === event), state + '/' + event);
    }
  }
  for (const reason of Object.values(activeTransitions)) if (reason) assert.ok(isLegal('ACTIVE', reason));
});

test('every status reason is legal for exactly one primary state', () => {
  for (const reason of statusReasons) {
    const owners = executionStates.filter((state) => (legalReasons[state] as readonly string[]).includes(reason));
    assert.equal(owners.length, 1, reason);
  }
  const now = '2026-12-06T00:00:00.000Z';
  assert.ok(stageExecution.safeParse(initialExecution('fixture', 'ideation', now)).success);
  assert.ok(!stageExecution.safeParse({ ...initialExecution('fixture', 'ideation', now), reason: 'GENERATING' }).success);
});

test('holds and cancellation never enter ERROR; permission failures are never retried', () => {
  for (const code of exceptionCodes) {
    const { kind } = exceptionCatalogue[code];
    assert.equal(entersError(code), kind !== 'hold' && kind !== 'cancel', code);
    if (!exceptionCatalogue[code].retryable) assert.equal(mayRetry(code, 1), false, code);
  }
  for (const code of ['MISSING_CONTEXT', 'APPROVAL_REQUIRED', 'CANCELLED'] as const) assert.equal(entersError(code), false);
  assert.equal(mayRetry('AUTHORIZATION_DENIED', 0), false);
  assert.equal(mayRetry('RATE_LIMITED', 1), true);
  assert.equal(mayRetry('RATE_LIMITED', 3), false);
  assert.equal(backoffMs(1, () => 1), 500);
  assert.equal(backoffMs(10, () => 1), 8_000);
});

test('lifecycle stages group every research phase once and depend only backwards', () => {
  assert.deepEqual(lifecycleProblems(), []);
  assert.deepEqual(workflowProblems(), []);
  assert.equal(stageOfPhase('live'), 'deployment');
  assert.equal(stageOfPhase('survey'), 'discovery');
  assert.deepEqual(upstreamOf('ideation'), []);
  assert.deepEqual(downstreamOf('ideation'), lifecycleStages.slice(1));
  assert.deepEqual(downstreamOf('deployment'), []);
});

test('EV-SM-10: document validation and research readiness are independent dimensions', () => {
  const readiness = stageReadiness.parse({
    execution: 'FINISHED', documentValidation: 'passed', evidenceCompleteness: 'none', researchReadiness: 'not_started',
    humanApproval: 'not_requested', evidenceValidity: 'unverified', publicationEligibility: 'ineligible',
  });
  assert.equal(readiness.researchReadiness, 'not_started');
  for (const from of contextClassifications) assert.equal(canReclassify(from, 'observed_evidence'), from === 'observed_evidence');
  assert.equal(canReclassify('generated_assumption', 'approved_knowledge'), true);
  assert.equal(canReclassify('observed_evidence', 'generated_assumption'), false);
});

test('behaviour profiles must prohibit consequential actions and name their output', () => {
  const profile = {
    id: 'ideation', stage: 'ideation', purpose: 'p', role: 'r', objective: 'o', requiredContext: [], optionalContext: [],
    permittedTools: ['template'], prohibitedActions: ['real_collection', 'external_write', 'publication', 'approve_research', 'mutate_state'],
    expectedArtifacts: ['product_vision'], outputSchema: 'product_vision',
    questionStrategy: { mode: 'decision_critical_only', maxQuestionsPerRun: 3 }, interactionStyle: 's',
    completionCriteria: ['required_sections_present'], validationRules: ['v'],
    approvalRequirements: { documentCompletion: 'none', researchPromotion: 'independent_reviewer' },
    recoveryPolicy: { maxTransientRetries: 2, maxRepairAttempts: 1 }, modelCallBudget: { maxCallsPerRun: 2, maxContextChars: 8000 },
  };
  assert.ok(behaviourProfile.safeParse(profile).success);
  assert.ok(!behaviourProfile.safeParse({ ...profile, prohibitedActions: ['publication'] }).success);
  assert.ok(!behaviourProfile.safeParse({ ...profile, outputSchema: 'other_doc' }).success);
});

test('documents export as Markdown and the contracts are published', () => {
  const document = documentRevision.parse({
    projectId: 'fixture', stage: 'ideation', kind: 'product_vision', revision: 1,
    sections: [{ id: 'problem_statement', title: 'Problem statement', body: 'Teams lose context.', origin: 'user', inputRevisions: {} }],
    assumptions: ['Teams want this'], unknowns: [], evidenceRefs: [], validation: { status: 'passed', findings: [] },
    reason: 'edited', author: 'fixture-author', runId: null, createdAt: '2026-12-06T00:00:00.000Z',
  });
  const markdown = toMarkdown('Product vision', document);
  assert.match(markdown, /^# Product vision/);
  assert.match(markdown, /not observed research evidence/);
  assert.equal(apiContract().lifecycle.documentation.stageOrder.length, 6);
  assert.ok('POST /projects/:id/stages/:stage/start' in httpContract().stages.routes);
});
