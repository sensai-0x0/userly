import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import { snapshotContext, type InvocationScope, type InvocationTask } from '../server/llm-domain.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';

const scope = { tenantId: 'local', projectId: 'fixture' };
const another = { ...scope, projectId: 'other-project' };
const anotherTenant = { ...scope, tenantId: 'another-tenant' };
const runId = 'run_fixture01';
const anotherRun = 'run_fixture02';
const at = '2026-12-07T10:00:00.000Z';
const next = '2026-12-07T10:00:10.000Z';
const deadline = '2026-12-07T10:01:00.000Z';
const day = '2026-12-07';
const limits = { dailyUsdMicros: 100, maxConcurrentRequests: 2 };

function newTask(scoped: InvocationScope = scope, idempotencyKey = 'fixture-key', id = runId) {
  const snapshot = snapshotContext({ scope: scoped, projectRevision: 2, inputRevisions: { 'ctx:goal': 2 }, evidence: [] });
  const task: InvocationTask = {
    scope: scoped, actor: { id: 'author', role: 'author' }, owner: { kind: 'stage_run', id, stage: 'ideation' },
    taskId: randomUUID(), kind: 'generate_document', idempotencyKey, contextDigest: snapshot.digest,
    prompt: { id: 'document', revision: 1 }, outputSchema: { id: 'document_sections', revision: 1 },
    profile: { id: 'balanced', revision: 1 }, createdAt: at, deadline,
  };
  return { snapshot, task };
}

function saveTask(store: SqliteInvocationStore, scoped = scope, idempotencyKey = 'fixture-key', id = runId) {
  const { snapshot, task } = newTask(scoped, idempotencyKey, id);
  return store.saveTask(task, snapshot);
}

test('the additive migration upgrades an existing workflow database and retains records in a verified backup', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-llm-upgrade-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'workflow.sqlite');
  const stage = new SqliteStageStore(path);
  await stage.apply(scope.projectId, { context: [{
    key: 'goal', projectId: scope.projectId, value: 'Synthetic objective', source: 'user', version: 2,
    classification: 'user_fact', evidenceStatus: 'none', validation: 'validated', stage: null, dependencies: [], updatedAt: at,
  }] });
  await stage.close();

  const store = new SqliteInvocationStore(path);
  const saved = saveTask(store);
  store.appendEvent(scope, runId, { type: 'run.started', durability: 'durable', at, data: { stage: 'ideation' } }, 'start');
  store.close();
  const source = new DatabaseSync(path);
  const copy = join(directory, 'backup.sqlite');
  await backup(source, copy);
  source.close();

  const restored = new SqliteInvocationStore(copy);
  const docs = new SqliteStageStore(copy);
  try {
    assert.deepEqual(restored.getTask(scope, saved.taskId), saved);
    assert.equal(restored.listEvents(scope, runId, 0).length, 1);
    assert.equal((await docs.listContext(scope.projectId))[0].value, 'Synthetic objective');
  } finally {
    restored.close();
    await docs.close();
  }
});

test('task, snapshot and artifact links are scoped and cannot be duplicated by replay', () => {
  const store = new SqliteInvocationStore(':memory:');
  try {
    const saved = saveTask(store);
    assert.deepEqual(saveTask(store), saved, 'same semantic request reuses the original task identity');
    const invalid = newTask();
    assert.throws(() => store.saveTask({ ...invalid.task, actor: { id: 'someone-else', role: 'author' } }, invalid.snapshot),
      { code: 'IDEMPOTENCY_CONFLICT' });
    assert.throws(() => store.saveTask({ ...invalid.task, scope: another }, invalid.snapshot), { code: 'CONTEXT_MISMATCH' });
    assert.equal(store.getTask(another, saved.taskId), null);
    assert.equal(store.getContext(anotherTenant, saved.contextDigest), null);

    const ref = { kind: 'document_revision' as const, stage: 'ideation' as const, revision: 1 };
    assert.throws(() => store.linkArtifact(scope, saved.taskId, ref), { code: 'NO_SUCCESSFUL_ATTEMPT' });
    const attempt = store.reserve(scope, saved.taskId, 25, at, limits);
    const done = { ...attempt, status: 'succeeded' as const, finishedAt: next, usage: { status: 'unknown' as const } };
    assert.deepEqual(store.settle(done), done);
    assert.deepEqual(store.settle(done), done);
    assert.throws(() => store.settle({ ...done, finishedAt: deadline }), { code: 'ATTEMPT_ALREADY_SETTLED' });
    store.linkArtifact(scope, saved.taskId, ref);
    store.linkArtifact(scope, saved.taskId, ref);
    assert.deepEqual(store.getArtifact(scope, saved.taskId), ref);
    assert.equal(store.getArtifact(another, saved.taskId), null);
    assert.throws(() => store.linkArtifact(scope, saved.taskId, { ...ref, revision: 2 }), { code: 'ARTIFACT_ALREADY_LINKED' });
    assert.throws(() => store.reserve(scope, saved.taskId, 25, at, limits), { code: 'TASK_ALREADY_COMPLETED' });
  } finally {
    store.close();
  }
});

test('separate workers reserve against one tenant budget and expired reservations recover conservatively', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-llm-concurrency-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'workflow.sqlite');
  const store = new SqliteInvocationStore(path);
  try {
    const a = saveTask(store);
    const b = saveTask(store, another);
    const c = saveTask(store, anotherTenant);
    const initiate = (task: InvocationTask) => new Promise<string>((resolve, reject) => {
      const url = new URL('../server/llm-sqlite-store.ts', import.meta.url).href;
      const worker = new Worker(`
        const { parentPort, workerData } = require('node:worker_threads');
        import(workerData.url).then(({ SqliteInvocationStore }) => {
          const store = new SqliteInvocationStore(workerData.path);
          try {
            store.reserve(workerData.scope, workerData.taskId, 70, workerData.at, workerData.limits);
            parentPort.postMessage('reserved');
          } catch (error) {
            parentPort.postMessage(error.code ?? error.message);
          } finally {
            store.close();
          }
        }).catch((error) => { throw error });
      `, { eval: true, workerData: { path, url, scope: task.scope, taskId: task.taskId, at, limits } });
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', (code) => { if (code) reject(new Error('Reservation worker exited with ' + code)); });
    });
    assert.deepEqual((await Promise.all([initiate(a), initiate(b)])).sort(), ['BUDGET_EXHAUSTED', 'reserved']);
    const other = store.reserve(anotherTenant, c.taskId, 70, at, limits);
    assert.equal(other.status, 'reserved');

    const admitted = [a, b].find((task) => store.listAttempts(task.scope, task.taskId).length)!;
    assert.equal(store.recoverExpired(next), 0);
    assert.equal(store.recoverExpired(deadline), 2);
    assert.equal(store.recoverExpired(deadline), 0);
    assert.deepEqual(store.usage(admitted.scope, day), { billedUsdMicros: 0, reservedUsdMicros: 70, unknownAttempts: 1 });
    const later = newTask(scope, 'fixture-next');
    const replacement = store.saveTask({ ...later.task, createdAt: deadline, deadline: '2026-12-07T10:02:00.000Z' }, later.snapshot);
    assert.throws(() => store.reserve(scope, replacement.taskId, 40, deadline, limits), { code: 'BUDGET_EXHAUSTED' });
  } finally {
    store.close();
  }
});

test('a definitive settlement releases the reservation and concurrent work has a separate limit', () => {
  const store = new SqliteInvocationStore(':memory:');
  try {
    const a = saveTask(store);
    const b = saveTask(store, scope, 'another');
    const one = { ...limits, maxConcurrentRequests: 1 };
    const reservation = store.reserve(scope, a.taskId, 60, at, one);
    assert.throws(() => store.reserve(scope, b.taskId, 10, next, one), { code: 'CONCURRENCY_LIMIT' });
    store.settle({
      ...reservation, status: 'failed', failure: 'RATE_LIMITED', finishedAt: next, usage: { status: 'not_incurred' },
    });
    const second = store.reserve(scope, b.taskId, 95, next, one);
    store.settle({
      ...second, status: 'succeeded', finishedAt: next,
      usage: { status: 'reported', inputTokens: 50, outputTokens: 20, billedUsdMicros: 65 },
    });
    assert.deepEqual(store.usage(scope, day), { billedUsdMicros: 65, reservedUsdMicros: 0, unknownAttempts: 0 });
  } finally {
    store.close();
  }
});

test('durable event replay survives provisional gaps and rejects a conflicting retry', () => {
  const store = new SqliteInvocationStore(':memory:');
  try {
    const start = { type: 'run.started' as const, durability: 'durable' as const, at, data: { stage: 'ideation' as const } };
    const issued = store.appendEvent(scope, runId, start, 'start');
    assert.deepEqual(store.appendEvent(scope, runId, { ...start, at: next }, 'start'), issued);
    assert.throws(() => store.appendEvent(scope, runId, { ...start, data: { stage: 'pmf' } }, 'start'), { code: 'IDEMPOTENCY_CONFLICT' });
    assert.equal(store.appendEvent(scope, runId, {
      type: 'text.delta', durability: 'provisional', at, data: { taskId: randomUUID(), text: 'Synthetic text' },
    }).sequence, 2);
    const finished = store.appendEvent(scope, runId, {
      type: 'run.cancelled', durability: 'durable', at: next, data: { checkpointRevision: 1 },
    }, 'cancelled');
    assert.equal(finished.sequence, 3);
    assert.deepEqual(store.listEvents(scope, runId, 1), [finished]);
    assert.deepEqual(store.listEvents(another, runId, 0), []);
    assert.deepEqual(store.listEvents(anotherTenant, runId, 0), []);
  } finally {
    store.close();
  }
});

test('instructions retain order and replay after scoped text deletion', () => {
  const store = new SqliteInvocationStore(':memory:');
  try {
    const request = { scope, runId, key: 'send-1', text: 'Synthetic instruction', author: 'author', at };
    const first = store.queueInstruction(request);
    const second = store.queueInstruction({ ...request, key: 'send-2' });
    assert.equal(first.sequence, 1);
    assert.equal(second.sequence, 2);
    assert.throws(() => store.queueInstruction({ ...request, author: 'someone' }), { code: 'IDEMPOTENCY_CONFLICT' });
    const unrelated = saveTask(store, scope, 'other-run', anotherRun);
    assert.throws(() => store.resolveInstruction(scope, runId, 1, unrelated.taskId), { code: 'INSTRUCTION_TASK_MISMATCH' });
    const task = saveTask(store);
    store.resolveInstruction(scope, runId, 1, task.taskId);
    assert.equal(store.redactResolvedInstructionsBefore(another, next), 0);
    assert.equal(store.redactResolvedInstructionsBefore(scope, next), 1);
    assert.equal(store.redactResolvedInstructionsBefore(scope, next), 0);
    assert.deepEqual(store.listQueuedInstructions(scope, runId).map(({ sequence }) => sequence), [2]);
    assert.deepEqual(store.queueInstruction(request), { ...first, status: 'applied', replayed: true });
  } finally {
    store.close();
  }
});
