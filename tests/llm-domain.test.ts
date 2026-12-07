import assert from 'node:assert/strict';
import test from 'node:test';
import {
  approvalTarget, artifactVersionRef, contextSnapshot, invocationAttempt, invocationTask, modelProfile, queuedInstruction, snapshotContext,
} from '../server/llm-domain.ts';
import { executionStates, isLegal } from '../src/workflow/execution.ts';

const scope = { tenantId: 'local', projectId: 'fixture' };
const taskId = '9d3fcf57-9f07-4fb0-8e89-4e353982f3e0';
const attemptId = '80a8cd33-cf4d-4961-a722-a551ddb82fd3';
const runId = 'run_abc12345';
const at = '2026-12-07T10:00:00.000Z';
const next = '2026-12-07T10:00:01.000Z';
const hash = '0'.repeat(64);

test('invocations reference an existing owner format and require trusted scope and task alignment', () => {
  const task = {
    scope, actor: { id: 'author', role: 'author' }, owner: { kind: 'stage_run', id: runId, stage: 'ideation' },
    taskId, kind: 'generate_document', idempotencyKey: 'fixture-run', contextDigest: hash,
    prompt: { id: 'document', revision: 1 }, outputSchema: { id: 'document_sections', revision: 1 },
    profile: { id: 'balanced', revision: 1 }, createdAt: at, deadline: next,
  };
  assert.deepEqual(invocationTask.parse(task), task);
  assert.equal(invocationTask.safeParse({ ...task, scope: { projectId: scope.projectId } }).success, false);
  assert.equal(invocationTask.safeParse({ ...task, actor: { id: 'service', role: 'operator' } }).success, false);
  assert.equal(invocationTask.safeParse({ ...task, kind: 'evaluate_synthesis' }).success, false);
  assert.equal(invocationTask.safeParse({ ...task, deadline: at }).success, false);
});

test('context digests reproduce unchanged project and evidence references and detect tampering', () => {
  const inputs = {
    scope, projectRevision: 2, inputRevisions: { 'ctx:goal': 2, 'doc:brief': 3 },
    evidence: [{ kind: 'reviewed_readout' as const, id: 'readout-1', digest: hash }],
  };
  const snapshot = snapshotContext(inputs);
  assert.deepEqual(contextSnapshot.parse(snapshot), snapshot);
  assert.equal(snapshot.digest, snapshotContext({ ...inputs, inputRevisions: { 'doc:brief': 3, 'ctx:goal': 2 } }).digest);
  assert.equal(contextSnapshot.safeParse({ ...snapshot, scope: { ...scope, projectId: 'other' } }).success, false);
  assert.throws(() => snapshotContext({ ...inputs, evidence: [...inputs.evidence, ...inputs.evidence] }));
});

test('profiles are versioned and carry explicit capabilities, policy and pricing', () => {
  const profile = {
    id: 'balanced', revision: 1, provider: 'mock', model: 'scripted-v1', capabilities: ['structured_output'],
    maxInputTokens: 1000, maxOutputTokens: 500, timeoutMs: 2000, dataPolicy: { id: 'fixture_only', revision: 1 },
    pricing: { inputUsdMicrosPerMillion: 0, outputUsdMicrosPerMillion: 0 },
  };
  assert.deepEqual(modelProfile.parse(profile), profile);
  assert.equal(modelProfile.safeParse({ ...profile, capabilities: ['streaming', 'streaming'] }).success, false);
});

test('untrusted drafts and instruction updates cannot assert approval', () => {
  const draft = { kind: 'synthesis_draft', id: taskId };
  assert.deepEqual(artifactVersionRef.parse(draft), draft);
  assert.equal(approvalTarget.safeParse(draft).success, false);
  const target = { kind: 'workflow_artifact', id: 'report', revision: 1, digest: hash };
  assert.deepEqual(approvalTarget.parse(target), target);
  assert.equal(approvalTarget.safeParse({ ...target, approved: true }).success, false);
  const instruction = { scope, runId, instructionId: attemptId, sequence: 1, author: 'author', text: 'Use the revised objective.', queuedAt: at };
  assert.equal(queuedInstruction.safeParse({ ...instruction, status: 'queued' }).success, true);
  assert.equal(queuedInstruction.safeParse({ ...instruction, status: 'applied' }).success, false);
  assert.equal(queuedInstruction.safeParse({ ...instruction, status: 'applied', taskId }).success, true);
});

test('attempt reservations distinguish unknown usage from confirmed zero and cancellation from stage state', () => {
  const attempt = { scope, taskId, attemptId, sequence: 1, reservedUsdMicros: 5_000, startedAt: at };
  assert.equal(invocationAttempt.safeParse({ ...attempt, status: 'reserved' }).success, true);
  assert.equal(invocationAttempt.safeParse({ ...attempt, status: 'reserved', usage: { status: 'unknown' } }).success, false);
  const cancelled = invocationAttempt.parse({ ...attempt, status: 'cancelled', finishedAt: next, usage: { status: 'unknown' } });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(invocationAttempt.safeParse({ ...attempt, status: 'failed', finishedAt: next, usage: { status: 'unknown' }, failure: 'CANCELLED' }).success, false);
  assert.equal(invocationAttempt.safeParse({ ...attempt, status: 'succeeded', finishedAt: next }).success, false);
  assert.deepEqual(executionStates, ['INACTIVE', 'ACTIVE', 'FINISHED', 'ERROR']);
  assert.equal(isLegal('INACTIVE', 'CANCELLED'), true);
  assert.equal(isLegal('ERROR', 'CANCELLED'), false);
});
