import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { createDb, type DbConnection } from '../src/client.ts';
import { syncAnalyticsViews } from '../src/etl.ts';
import { runMigrations } from '../src/migrate.ts';
import {
  DrizzleAnalyticsReader,
  DrizzleMemoryStore,
  DrizzleQuarantineStore,
  DrizzleStageStore,
  DrizzleWorkflowStore,
  StorageConflictError,
} from '../src/repositories/index.ts';

const RUN_LIVE = process.env.RUN_PG_TESTS === '1';
// `bun test` ignores node:test's `{ skip }` option, so the opt-in is enforced by choosing the
// suite function. Without RUN_PG_TESTS=1 nothing here migrates, connects or writes.
const liveDescribe = RUN_LIVE ? describe : describe.skip;

liveDescribe('PostgreSQL live CRUD & ETL integration (RUN_PG_TESTS=1)', () => {
  const runSuffix = randomUUID().slice(0, 8);
  const projectId = `pg-test-${runSuffix}`;
  const scope = `scope-${runSuffix}`;
  const epochId = `epoch-${runSuffix}`;
  let conn: DbConnection;

  before(async () => {
    await runMigrations();
    conn = createDb();
  });

  after(async () => {
    if (conn) {
      await conn.sql`DELETE FROM workflow.journal WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM workflow.audit WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM workflow.projects WHERE id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_commands WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_approvals WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_context WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_runs WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_documents WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_records WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM studio.stage_executions WHERE project_id = ${projectId}`;
      await conn.sql`DELETE FROM memory.metacognitive_observations WHERE scope = ${scope}`;
      await conn.sql`DELETE FROM memory.epistemic_claims WHERE scope = ${scope}`;
      await conn.sql`DELETE FROM memory.session_checkpoints WHERE scope = ${scope}`;
      await conn.sql`DELETE FROM raw.ingest_quarantine WHERE tenant_id = ${scope}`;
      await conn.close();
    }
  });

  test('DrizzleWorkflowStore enforces CAS revision and idempotency keys', async () => {
    const store = new DrizzleWorkflowStore(conn);
    await store.createProject({ id: projectId, revision: 0, mode: 'fixture' });

    const loaded = await store.findProject(projectId);
    assert.equal(loaded?.revision, 0);

    await store.commit(
      0,
      { id: projectId, revision: 1, mode: 'fixture' },
      { revision: 1, key: 'cmd-1', action: 'draft_research_intent' },
    );

    await assert.rejects(
      () =>
        store.commit(
          0,
          { id: projectId, revision: 1, mode: 'fixture' },
          { revision: 1, key: 'cmd-stale' },
        ),
      (err: unknown) => err instanceof StorageConflictError && err.code === 'REVISION_CONFLICT',
    );

    await assert.rejects(
      () =>
        store.commit(
          1,
          { id: projectId, revision: 2, mode: 'fixture' },
          { revision: 2, key: 'cmd-1' },
        ),
      (err: unknown) => err instanceof StorageConflictError && err.code === 'IDEMPOTENCY_CONFLICT',
    );

    await store.appendAudit({
      projectId,
      actor: 'reviewer-1',
      phase: 'context',
      action: 'approve',
      status: 'HOLD',
      code: 'MISSING_EVIDENCE',
      at: new Date().toISOString(),
    });

    const entries = await store.listJournal(projectId);
    assert.equal(entries.length, 1);
    const audits = await store.listAudit(projectId);
    assert.equal(audits.length, 1);
  });

  test('DrizzleStageStore applies atomic stage execution, document, and approval', async () => {
    const store = new DrizzleStageStore(conn);
    await store.apply(projectId, {
      executions: [
        {
          expectedRevision: 0,
          next: { projectId, stage: 'ideation', revision: 1, state: 'FINISHED' },
          record: { projectId, stage: 'ideation', event: 'COMPLETE' },
        },
      ],
      documents: [
        { projectId, stage: 'ideation', revision: 1, reason: 'generated' },
      ],
      runs: [
        { runId: `run-${runSuffix}`, projectId, stage: 'ideation', status: 'finished' },
      ],
      context: [
        { projectId, key: 'problem', version: 1, value: 'Checkout drop-off' },
      ],
      command: {
        projectId,
        key: 'stage-cmd-1',
        actor: 'author-1',
        digest: 'sha256:abc',
        response: { ok: true },
      },
    });

    await store.apply(projectId, {
      approval: {
        projectId,
        stage: 'ideation',
        revision: 1,
        actor: 'reviewer-1',
        at: new Date().toISOString(),
        expectedExecutionRevision: 1,
      },
    });

    assert.equal(await store.approvedRevision(projectId, 'ideation'), 1);
    assert.equal((await store.listDocuments(projectId, 'ideation')).length, 1);
  });

  test('DrizzleMemoryStore, DrizzleQuarantineStore, and Gold ETL views sync end-to-end', async () => {
    const memory = new DrizzleMemoryStore(conn);
    const quarantine = new DrizzleQuarantineStore(conn);
    const analytics = new DrizzleAnalyticsReader(conn);

    for (let i = 0; i < 5; i += 1) {
      await memory.appendObservation({
        id: `obs-${runSuffix}-${i}`,
        schemaVersion: 'metacognitive-memory-1',
        scope,
        sessionId: `sess-${runSuffix}`,
        epochId,
        layer: 'inner',
        version: 1,
        classification: i < 2 ? 'concerning' : 'interesting',
        severity: i < 2 ? 'high' : 'low',
        pathwayAction: i === 0 ? 'pivot' : 'continue',
        sunkCostRisk: i * 0.2,
        epistemicStatus: 'provisional',
        evidenceDigest: `sha256:obs-${i}`,
        numericFeatures: { latencyMs: 100 + i * 10 },
        metadata: { synthetic: true },
        observedAt: new Date(Date.now() + i * 1000).toISOString(),
      });
    }

    await memory.appendClaim({
      claimId: `claim-${runSuffix}`,
      version: 1,
      scope,
      subject: 'workflow.router',
      claim: 'Deterministic routing handles explicit commands without LLM calls.',
      claimType: 'hypothesis',
      status: 'provisional',
      confidence: { kind: 'uncalibrated', value: null, basis: 'synthetic test' },
      applicability: 'explicit workflow commands',
      limitations: 'ambiguous inputs excluded',
      owner: 'mea',
    });

    const firstInsert = await quarantine.quarantine({
      id: `q-${runSuffix}`,
      tenantId: scope,
      projectId,
      sourceSystem: 'csv-import',
      sourceSchemaVersion: 'v1',
      sourceRef: 'fixture:upload-1',
      disposition: 'quarantined',
      reasonCode: 'UNMAPPED_COLUMNS',
      payloadDigest: `sha256:q-${runSuffix}`,
      unmappedFields: { extra_col: 'val' },
      rawPayload: { extra_col: 'val' },
      acquiredAt: new Date().toISOString(),
    });
    assert.equal(firstInsert, true);

    const syncResult = await syncAnalyticsViews(conn);
    assert.equal(syncResult.viewsRefreshed.length, 3);

    const epochRows = await analytics.getMetacognitiveEpochFeatures(scope);
    assert.equal(epochRows.length, 1);
    assert.equal(epochRows[0].sample_size, 5);
    assert.equal(epochRows[0].sufficiency_status, 'sufficient');

    const activityRows = await analytics.getProjectActivity(projectId);
    assert.equal(activityRows.length, 1);
    assert.equal(activityRows[0].journal_entries, 1);
    assert.equal(activityRows[0].denied_attempts, 1);

    const qSummary = await analytics.getQuarantineSummary(scope);
    assert.equal(qSummary.length, 1);
    assert.equal(qSummary[0].record_count, 1);
  });
});
