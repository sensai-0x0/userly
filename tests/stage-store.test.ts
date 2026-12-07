// Phase 3: store conformance (memory and SQLite), migrations, append-only revisions and restart.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { migrate, migrations, SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { MemoryStageStore, latestContext, type StageStore } from '../server/stage-store.ts';
import type { ContextItem } from '../src/workflow/context.ts';
import type { DocumentRevision } from '../src/workflow/documents.ts';
import { initialExecution, type StageExecution } from '../src/workflow/execution.ts';
import type { RunRecord } from '../src/workflow/runs.ts';

const at = '2026-12-06T00:00:00.000Z';

function write(previous: StageExecution, next: Partial<StageExecution>) {
  const value = { ...previous, ...next, revision: previous.revision + 1 };
  return { expectedRevision: previous.revision, next: value, record: {
    projectId: value.projectId, stage: value.stage, sequence: value.revision, event: 'START' as const, runId: null,
    from: { state: previous.state, reason: previous.reason }, to: { state: value.state, reason: value.reason }, at } };
}

const doc = (revision: number, projectId = 'alpha'): DocumentRevision => ({
  projectId, stage: 'ideation', kind: 'product_vision', revision,
  sections: [{ id: 'vision', title: 'Vision', body: 'v' + revision, origin: 'template', inputRevisions: {} }],
  assumptions: [], unknowns: [], evidenceRefs: [], validation: { status: 'passed', findings: [] }, reason: 'generated',
  author: 'author', runId: null, createdAt: at,
});

const item = (key: string, version: number, projectId = 'alpha'): ContextItem => ({
  key, projectId, value: key + version, source: 'user', version, classification: 'user_fact', evidenceStatus: 'none',
  validation: 'validated', stage: null, dependencies: [], updatedAt: at,
});

const run = (runId: string, status: RunRecord['status'], projectId = 'alpha'): RunRecord => ({
  runId, projectId, stage: 'ideation', operation: 'generate_document', sectionId: null, status, attempts: 1, modelCalls: 0,
  provider: 'Deterministic templates', source: 'deterministic', model: null, inputRevisions: {}, checkpointRevision: null, idempotencyKey: 'k',
  actor: 'author', startedAt: at, finishedAt: null, error: null, steps: [],
});

async function conformance(store: StageStore) {
  const initial = initialExecution('alpha', 'ideation', at);
  const first = write(initial, { state: 'ACTIVE', reason: 'QUEUED', runId: 'run_aaaaaaaa' });
  await store.apply('alpha', { executions: [first], runs: [run('run_aaaaaaaa', 'running')], documents: [doc(1)], context: [item('audience', 1)] });
  await assert.rejects(store.apply('alpha', { executions: [first] }), { code: 'REVISION_CONFLICT' });
  await assert.rejects(store.apply('alpha', { documents: [doc(1)] }), { code: 'REVISION_CONFLICT' });
  await assert.rejects(store.apply('alpha', { context: [item('audience', 1)] }), { code: 'REVISION_CONFLICT' });
  const second = write(first.next, { state: 'FINISHED', reason: 'VALIDATED', runId: null });
  const third = write(second.next, { state: 'INACTIVE', reason: 'STALE' });
  await store.apply('alpha', { executions: [second, third], documents: [doc(2)], runs: [run('run_aaaaaaaa', 'succeeded')], context: [item('audience', 2)] });
  const [execution] = await store.listExecutions('alpha');
  assert.equal(execution.revision, 3);
  assert.equal(execution.reason, 'STALE');
  assert.deepEqual((await store.listDocuments('alpha', 'ideation')).map(({ revision }) => revision), [1, 2]);
  assert.equal(latestContext(await store.listContext('alpha')).get('audience')?.version, 2);
  assert.equal((await store.listRecords('alpha', 10)).length, 3);
  assert.equal((await store.getRun('alpha', 'run_aaaaaaaa'))?.status, 'succeeded');
  assert.deepEqual(await store.listActiveRuns(), []);
  assert.equal(await store.getRun('beta', 'run_aaaaaaaa'), null, 'runs are project-scoped');
  assert.deepEqual(await store.listExecutions('beta'), []);
  await assert.rejects(store.apply('alpha', { approval: { projectId: 'alpha', stage: 'ideation', revision: 1, actor: 'reviewer', at } }),
    { code: 'REVISION_CONFLICT' }, 'approval of a superseded revision is refused at write time');
  await store.apply('alpha', { approval: { projectId: 'alpha', stage: 'ideation', revision: 2, actor: 'reviewer', at } });
  assert.equal(await store.approvedRevision('alpha', 'ideation'), 2);
  await store.apply('alpha', { command: { projectId: 'alpha', key: 'key-1', actor: 'author', digest: 'd', response: { ok: 1 } } });
  assert.deepEqual((await store.findCommand('alpha', 'key-1'))?.response, { ok: 1 });
  await assert.rejects(store.apply('alpha', { command: { projectId: 'alpha', key: 'key-1', actor: 'author', digest: 'd', response: {} } }),
    { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(store.apply('alpha', { executions: [write(third.next, {})], documents: [doc(2)] }), { code: 'REVISION_CONFLICT' });
  assert.equal((await store.listExecutions('alpha'))[0].revision, 3, 'a failed batch writes nothing');
}

test('memory store meets the stage store contract', async () => {
  await conformance(new MemoryStageStore());
});

test('SQLite store meets the stage store contract and survives restart', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-stage-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'workflow.sqlite');
  const store = new SqliteStageStore(path);
  await conformance(store);
  await store.close();
  const reopened = new SqliteStageStore(path);
  assert.equal((await reopened.listDocuments('alpha', 'ideation')).length, 2);
  assert.equal((await reopened.listExecutions('alpha'))[0].reason, 'STALE');
  await reopened.close();
});

test('migrations are versioned, idempotent and refuse newer databases', () => {
  const db = new DatabaseSync(':memory:');
  assert.equal(migrate(db), migrations.length);
  assert.equal(migrate(db), migrations.length);
  const row = db.prepare("SELECT version FROM schema_version WHERE component = 'documents'").get() as { version: number };
  assert.equal(row.version, migrations.length);
  db.prepare("UPDATE schema_version SET version = 99 WHERE component = 'documents'").run();
  assert.throws(() => migrate(db), /newer Userly version/);
  db.close();
});

test('tampered rows fail closed', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-tamper-'));
  try {
    const path = join(directory, 'db.sqlite');
    const fileStore = new SqliteStageStore(path);
    await fileStore.apply('alpha', { documents: [doc(1)] });
    const raw = new DatabaseSync(path);
    raw.prepare("UPDATE stage_documents SET body = '{\"bad\":true}'").run();
    raw.close();
    await assert.rejects(fileStore.listDocuments('alpha', 'ideation'), /does not match its contract/);
    await fileStore.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
