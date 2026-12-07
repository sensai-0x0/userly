import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test, { type TestContext } from 'node:test';
import { suggest } from '../server/assistance.ts';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { loadLlmConfiguration } from '../server/llm-config.ts';
import { createMockModelAdapter } from '../server/llm-adapters.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { ModelGateway } from '../server/model-provider.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { approve, updateContext } from '../server/stage-documents.ts';
import { StageModel } from '../server/stage-model.ts';
import { StageService } from '../server/stage-service.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { runResponse } from '../src/workflow/stage-http-contracts.ts';

const fixture = 'fixture';
const author: Principal = { id: 'author', kind: 'human', role: 'author', projects: [fixture], tokenSha256: tokenDigest('fixture-author') };
const reviewer: Principal = { ...author, id: 'reviewer', role: 'reviewer' };
const answers = [
  { key: 'problem', value: 'Fixture teams lose context during a handoff.' },
  { key: 'audience', value: 'Synthetic reviewers' },
  { key: 'objectives', value: 'Assess understanding of the fixture handoff.' },
];

async function harness(t: TestContext, adapter?: ReturnType<typeof createMockModelAdapter>) {
  const path = mkdtempSync(join(tmpdir(), 'userly-llm-run-'));
  const dbPath = join(path, 'workflow.sqlite');
  const projects = new SqliteStore(dbPath);
  const invocations = new SqliteInvocationStore(dbPath);
  const configuration = loadLlmConfiguration({ APP_ENV: 'test' });
  assert.equal(configuration.mode, 'mock');
  const store = new SqliteStageStore(dbPath, configuration.tenantId);
  const gateway = adapter && new ModelGateway(configuration, invocations, adapter);
  const model = new StageModel(configuration, invocations, gateway);
  const service = new StageService({ store, projects, provider: null, model });
  const reader = new DatabaseSync(dbPath, { readOnly: true });
  const runner = new WorkflowRunner(projects);
  t.after(async () => {
    await service.executor.idle();
    reader.close();
    invocations.close();
    await store.close();
    await projects.close();
    rmSync(path, { recursive: true, force: true });
  });
  const { project } = await runner.createProject(author, { id: fixture, name: 'Synthetic project', mode: 'fixture' });
  const startBody = { key: 'start', expectedRevision: 0 };
  const start = async () => {
    const responses = await Promise.all([service.start(author, fixture, 'ideation', startBody),
      service.start(author, fixture, 'ideation', startBody)]);
    const [first, duplicate] = responses.map((result) => runResponse.parse(result));
    assert.equal(first.run?.runId, duplicate.run?.runId);
    assert.deepEqual(responses.map(({ replayed }) => replayed).sort(), [false, true]);
    await service.executor.idle();
    assert.ok(first.run);
    return first.run;
  };
  const stage = () => service.stage(author, fixture, 'ideation');
  const supplyAnswers = async () => service.provideInput(author, fixture, 'ideation', {
    key: 'answers', expectedRevision: (await stage()).execution.revision, answers,
  });
  return { service, model, path: dbPath, project, invocations, reader, store, start, stage, supplyAnswers };
}

test('Phase 07: authorised generation replays once, commits its task link, and requires separate approval', async (t) => {
  const h = await harness(t);
  assert.equal((await h.service.workspace(author, fixture)).stages[0].execution.state, 'INACTIVE');
  assert.equal(h.reader.prepare('SELECT COUNT(*) AS total FROM llm_tasks').get()?.total, 0);
  const run = await h.start();
  assert.equal((await h.stage()).execution.reason, 'AWAITING_INPUT');
  await assert.rejects(h.service.queueInstruction(reviewer, fixture, run.runId, { key: 'instruction', text: 'Shorter.' }), { code: 'ROLE_DENIED' });
  await assert.rejects(h.service.queueInstruction({ ...author, projects: ['outside'] }, fixture, run.runId,
    { key: 'instruction', text: 'Shorter.' }), { code: 'SCOPE_DENIED' });
  const first = await h.service.queueInstruction(author, fixture, run.runId, { key: 'first', text: 'Focus on scope.' });
  const second = await h.service.queueInstruction(author, fixture, run.runId, { key: 'second', text: 'List unknowns.' });
  assert.deepEqual([first.sequence, second.sequence], [1, 2]);
  await h.supplyAnswers();
  await h.service.executor.idle();
  const stage = await h.stage();
  assert.equal(stage.execution.state, 'FINISHED');
  assert.equal(stage.readiness.humanApproval, 'not_requested');
  const documents = await h.store.listDocuments(fixture, 'ideation');
  assert.equal(documents.length, 1);
  assert.ok(documents[0].sections.some(({ origin }) => origin === 'model'));
  const scope = h.model.scope(fixture);
  const [{ task_id: taskId }] = h.reader.prepare('SELECT task_id FROM llm_tasks WHERE owner_id = ?').all(run.runId);
  assert.deepEqual(h.invocations.getArtifact(scope, String(taskId)), { kind: 'document_revision', stage: 'ideation', revision: 1 });
  assert.equal(h.invocations.listAttempts(scope, String(taskId))[0].status, 'succeeded');
  const receipts = h.reader.prepare('SELECT status, body, task_id FROM llm_instructions WHERE run_id = ? ORDER BY sequence').all(run.runId);
  assert.deepEqual(receipts.map(({ status }) => status), ['applied', 'applied']);
  assert.ok(receipts.every(({ body, task_id }) => body === null && task_id === taskId));
  assert.deepEqual(await h.service.queueInstruction(author, fixture, run.runId, { key: 'first', text: 'Focus on scope.' }),
    { ...first, status: 'applied', replayed: true });
  await assert.rejects(h.service.queueInstruction(author, fixture, run.runId, { key: 'new', text: 'Too late.' }), { code: 'RUN_TERMINAL' });
  await assert.rejects(approve(h.service, { ...reviewer, id: author.id }, fixture, 'ideation', { documentRevision: 1 }),
    { code: 'APPROVAL_NOT_INDEPENDENT' });
  await approve(h.service, reviewer, fixture, 'ideation', { documentRevision: 1 });

  const guidance = await suggest(h.model.assistance(), h.project, { phase: 'ideation', expectedRevision: 0 }, author);
  assert.equal(guidance.status, 'complete');
  assert.equal(h.reader.prepare("SELECT COUNT(*) AS total FROM llm_tasks WHERE owner_kind = 'assistance'").get()?.total, 1);
  assert.equal((await h.store.listDocuments(fixture, 'ideation')).length, 1);
});

test('Phase 07: cancellation keeps the checkpoint and discards instructions arriving after dispatch', async (t) => {
  let dispatched!: () => void;
  const started = new Promise<void>((resolve) => { dispatched = resolve; });
  const h = await harness(t, createMockModelAdapter(() => {
    dispatched();
    return { text: '{}', delayMs: 1_500 };
  }));
  const run = await h.start();
  await h.supplyAnswers();
  await started;
  const late = { key: 'late', text: 'This was queued during inference.' };
  await h.service.queueInstruction(author, fixture, run.runId, late);
  await h.service.cancel(author, fixture, 'ideation', { key: 'cancel', expectedRevision: (await h.stage()).execution.revision });
  await h.service.executor.idle();
  assert.equal((await h.stage()).execution.state, 'INACTIVE');
  assert.deepEqual(await h.store.listDocuments(fixture, 'ideation'), []);
  assert.equal((await h.store.getRun(fixture, run.runId))?.status, 'cancelled');
  assert.equal((await h.service.queueInstruction(author, fixture, run.runId, late)).status, 'discarded');
  const row = h.reader.prepare('SELECT task_id, artifact_ref FROM llm_tasks WHERE owner_id = ?').get(run.runId);
  assert.equal(row?.artifact_ref, null);
  assert.equal(h.invocations.listAttempts(h.model.scope(fixture), String(row?.task_id))[0].status, 'cancelled');
});

test('Phase 07: changed context defeats late output and leaves no document or task link', async (t) => {
  let dispatched!: () => void;
  const started = new Promise<void>((resolve) => { dispatched = resolve; });
  const h = await harness(t, createMockModelAdapter((request) => {
    dispatched();
    const line = request.input.match(/Return exactly these section IDs: ([a-z_, ]+)\.$/);
    assert.ok(line);
    const sections = line[1].split(', ').map((id) => ({ id, body: 'Synthetic draft.' }));
    return { text: JSON.stringify({ sections }), delayMs: 150 };
  }));
  const run = await h.start();
  await h.supplyAnswers();
  await started;
  await updateContext(h.service, author, fixture, { items: [{ key: 'problem', value: 'Changed fixture problem.' }] });
  await h.service.executor.idle();
  assert.equal((await h.store.getRun(fixture, run.runId))?.status, 'superseded');
  assert.deepEqual(await h.store.listDocuments(fixture, 'ideation'), []);
  assert.equal(h.reader.prepare('SELECT artifact_ref FROM llm_tasks WHERE owner_id = ?').get(run.runId)?.artifact_ref, null);
});

test('Phase 07: repair admits only the corrections available at its own boundary', async (t) => {
  let firstDispatch!: () => void;
  const dispatched = new Promise<void>((resolve) => { firstDispatch = resolve; });
  const prompts: string[] = [];
  const h = await harness(t, createMockModelAdapter((request) => {
    prompts.push(request.input);
    if (request.task.kind === 'generate_document') {
      firstDispatch();
      return { text: '{"sections":[]}', delayMs: 80 };
    }
    const line = request.input.match(/Return exactly these section IDs: ([a-z_, ]+)\.$/);
    assert.ok(line);
    const sections = line[1].split(', ').map((id) => ({ id, body: 'Synthetic repaired draft.' }));
    return { text: JSON.stringify({ sections }) };
  }));
  const run = await h.start();
  await h.supplyAnswers();
  await dispatched;
  await h.service.queueInstruction(author, fixture, run.runId, { key: 'repair-note', text: 'Use shorter headings.' });
  await h.service.executor.idle();
  assert.equal((await h.stage()).execution.state, 'FINISHED');
  assert.equal(prompts.length, 2);
  assert.doesNotMatch(prompts[0], /Use shorter headings/);
  assert.match(prompts[1], /Use shorter headings/);
  const applied = h.reader.prepare('SELECT status, task_id, body FROM llm_instructions WHERE run_id = ?').get(run.runId);
  assert.equal(applied?.status, 'applied');
  assert.equal(applied.body, null);
  assert.equal(h.invocations.getTask(h.model.scope(fixture), String(applied.task_id))?.kind, 'repair_document_sections');
});

test('Phase 07: a restart with model execution disabled recovers the run and clears its queued instructions', async (t) => {
  const h = await harness(t);
  const run = await h.start();
  const instruction = { key: 'before-crash', text: 'Keep the fixture short.' };
  await h.service.queueInstruction(author, fixture, run.runId, instruction);
  const saved = await h.store.getRun(fixture, run.runId);
  assert.ok(saved);
  await h.store.apply(fixture, { runs: [{ ...saved, status: 'running' }] });

  const restarted = new SqliteStageStore(h.path);
  try {
    const recovered = new StageService({ store: restarted, projects: { findProject: async () => h.project }, provider: null });
    assert.equal(await recovered.executor.recoverInterrupted(), 1);
    restarted.reconcileInstructions();
    assert.equal((await restarted.getRun(fixture, run.runId))?.status, 'interrupted');
    assert.equal((await recovered.stage(author, fixture, 'ideation')).execution.reason, 'INTERRUPTED');
    assert.equal((await h.service.queueInstruction(author, fixture, run.runId, instruction)).status, 'discarded');
    assert.equal(h.reader.prepare('SELECT body FROM llm_instructions WHERE run_id = ?').get(run.runId)?.body, null);
  } finally {
    await restarted.close();
  }
});

test('Phase 07: a targeted retry resumes from the committed section checkpoint and does not double-retry', async (t) => {
  const calls: string[] = [];
  const h = await harness(t, createMockModelAdapter((request) => {
    calls.push(request.task.kind);
    if (calls.length === 2) return { failure: 'RATE_LIMITED', usage: { status: 'not_incurred' } };
    const line = request.input.match(/Return exactly these section IDs: ([a-z_, ]+)\.$/);
    assert.ok(line);
    const sections = line[1].split(', ').map((id) => ({ id, body: 'Synthetic draft ' + calls.length + '.' }));
    return { text: JSON.stringify({ sections }) };
  }));
  await h.start();
  await h.supplyAnswers();
  await h.service.executor.idle();
  const [original] = await h.store.listDocuments(fixture, 'ideation');
  await h.service.regenerate(author, fixture, 'ideation', 'value_proposition', { key: 'refine', expectedDocumentRevision: 1 });
  await h.service.executor.idle();
  const failed = await h.stage();
  assert.equal(failed.execution.error?.code, 'RATE_LIMITED');
  assert.equal(calls.length, 2);
  const retried = runResponse.parse(await h.service.retry(author, fixture, 'ideation', {
    key: 'retry-refine', expectedRevision: failed.execution.revision,
  }));
  assert.equal(retried.run.checkpointRevision, 1);
  assert.equal(retried.run.sectionId, 'value_proposition');
  await h.service.executor.idle();
  const [, revised] = await h.store.listDocuments(fixture, 'ideation');
  assert.ok(revised);
  assert.deepEqual(revised.sections.filter(({ id }) => id !== 'value_proposition'),
    original.sections.filter(({ id }) => id !== 'value_proposition'));
  assert.deepEqual(calls, ['generate_document', 'regenerate_section', 'regenerate_section']);
});

test('Phase 09: an approval prepared for a finished revision cannot commit after the stage reopens', async (t) => {
  const h = await harness(t);
  await h.start();
  await h.supplyAnswers();
  await h.service.executor.idle();
  const { execution } = await h.stage();
  assert.equal(execution.state, 'FINISHED');
  await h.service.simple(author, fixture, 'ideation', { key: 'reopen', expectedRevision: execution.revision }, 'REOPEN');
  await assert.rejects(h.store.apply(fixture, { approval: {
    projectId: fixture, stage: 'ideation', revision: 1, actor: reviewer.id, at: new Date().toISOString(),
    expectedExecutionRevision: execution.revision,
  } }), { code: 'APPROVAL_TARGET_CHANGED' });
  assert.equal(await h.store.approvedRevision(fixture, 'ideation'), null);
});

test('Phase 09: expired fixtures erase free text without losing the idempotent receipt', async (t) => {
  const h = await harness(t);
  const pending = await h.start();
  const input = { key: 'canary', text: 'fixture-retention-canary-do-not-expose' };
  const receipt = await h.service.queueInstruction(author, fixture, pending.runId, input);
  const inTwentyFiveHours = new Date(Date.now() + 25 * 60 * 60 * 1_000).toISOString();
  assert.equal(h.invocations.redactExpiredInstructions(inTwentyFiveHours), 1);
  assert.equal(h.reader.prepare('SELECT body FROM llm_instructions WHERE run_id = ?').get(pending.runId)?.body, null);
  assert.deepEqual(await h.service.queueInstruction(author, fixture, pending.runId, input),
    { ...receipt, status: 'discarded', replayed: true });
});
