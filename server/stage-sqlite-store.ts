// SQLite documentation store with explicit, forward-only schema migrations. Every row read back
// is validated against its contract, so a tampered or outdated row fails closed.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ZodType } from 'zod';
import { contextItem } from '../src/workflow/context.ts';
import { documentRevision } from '../src/workflow/documents.ts';
import { executionRecord, stageExecution } from '../src/workflow/execution.ts';
import { interviewProposal, interviewTurn } from '../src/workflow/interview.ts';
import type { LifecycleStage } from '../src/workflow/lifecycle.ts';
import { llmFailureCode } from '../src/workflow/llm-http-contracts.ts';
import { exceptionCode, mayRetry } from '../src/workflow/exceptions.ts';
import { runRecord, type RunRecord } from '../src/workflow/runs.ts';
import { hold } from './errors.ts';
import { redactClosedRunInstructions, redactRunInstructions, linkCommittedArtifact, writeRunEvent } from './llm-sqlite-store.ts';
import { migrateComponent } from './sqlite-migrations.ts';
import { stageConflict, type StageBatch, type StageStore, type StoredCommand } from './stage-store.ts';

/** Ordered migrations. Never edit an applied migration; append a new one. */
export const migrations: readonly string[] = [
  `CREATE TABLE stage_executions (
     project_id TEXT NOT NULL, stage TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL,
     PRIMARY KEY (project_id, stage));
   CREATE TABLE stage_records (
     id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, body TEXT NOT NULL);
   CREATE INDEX stage_records_project ON stage_records(project_id, id);
   CREATE TABLE stage_runs (
     seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL UNIQUE, project_id TEXT NOT NULL, status TEXT NOT NULL,
     body TEXT NOT NULL);
   CREATE INDEX stage_runs_project ON stage_runs(project_id, seq);
   CREATE INDEX stage_runs_status ON stage_runs(status);
   CREATE TABLE stage_documents (
     project_id TEXT NOT NULL, stage TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL,
     PRIMARY KEY (project_id, stage, revision));
   CREATE TABLE stage_context (
     project_id TEXT NOT NULL, key TEXT NOT NULL, version INTEGER NOT NULL, body TEXT NOT NULL,
     PRIMARY KEY (project_id, key, version));
   CREATE TABLE stage_approvals (
     id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, stage TEXT NOT NULL, revision INTEGER NOT NULL,
     actor TEXT NOT NULL, at TEXT NOT NULL);
   CREATE TABLE stage_commands (
     project_id TEXT NOT NULL, key TEXT NOT NULL, actor TEXT NOT NULL, digest TEXT NOT NULL, response TEXT NOT NULL,
     PRIMARY KEY (project_id, key));`,
  // 2 · Agent interview (docs/design/agent-interview): append-only turns and proposal versions.
  `CREATE TABLE interview_turns (
     project_id TEXT NOT NULL, seq INTEGER NOT NULL, body TEXT NOT NULL,
     PRIMARY KEY (project_id, seq));
   CREATE TABLE interview_proposals (
     seq INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, body TEXT NOT NULL,
     UNIQUE (project_id, id, version));
   CREATE INDEX interview_proposals_project ON interview_proposals(project_id, seq);`,
];

export function migrate(db: DatabaseSync): number {
  return migrateComponent(db, 'documents', migrations);
}

function read<T>(contract: ZodType<T>, body: string): T {
  const parsed = contract.safeParse(JSON.parse(body));
  if (!parsed.success) throw new Error('A stored documentation record does not match its contract.');
  return parsed.data;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE|PRIMARY KEY/i.test(error.message);
}

export class SqliteStageStore implements StageStore {
  readonly #db: DatabaseSync;
  readonly #tenantId?: string;

  constructor(path: string, tenantId?: string) {
    this.#tenantId = tenantId;
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2000; PRAGMA secure_delete = ON;');
    migrate(this.#db);
  }

  #all(sql: string, ...params: (string | number)[]) {
    return this.#db.prepare(sql).all(...params) as { body: string }[];
  }

  async listExecutions(projectId: string) {
    return this.#all('SELECT body FROM stage_executions WHERE project_id = ?', projectId).map((row) => read(stageExecution, row.body));
  }

  async listRecords(projectId: string, limit: number) {
    return this.#all('SELECT body FROM stage_records WHERE project_id = ? ORDER BY id DESC LIMIT ?', projectId, limit)
      .map((row) => read(executionRecord, row.body));
  }

  async getRun(projectId: string, runId: string) {
    const row = this.#db.prepare('SELECT body FROM stage_runs WHERE run_id = ? AND project_id = ?').get(runId, projectId) as { body: string } | undefined;
    return row ? read(runRecord, row.body) : null;
  }

  async listRuns(projectId: string, limit: number) {
    return this.#all('SELECT body FROM stage_runs WHERE project_id = ? ORDER BY seq DESC LIMIT ?', projectId, limit)
      .map((row) => read(runRecord, row.body));
  }

  async listActiveRuns() {
    return this.#all("SELECT body FROM stage_runs WHERE status = 'running'").map((row) => read(runRecord, row.body));
  }

  async listDocuments(projectId: string, stage: LifecycleStage) {
    return this.#all('SELECT body FROM stage_documents WHERE project_id = ? AND stage = ? ORDER BY revision', projectId, stage)
      .map((row) => read(documentRevision, row.body));
  }

  async listContext(projectId: string) {
    return this.#all('SELECT body FROM stage_context WHERE project_id = ? ORDER BY key, version', projectId).map((row) => read(contextItem, row.body));
  }

  async approvedRevision(projectId: string, stage: LifecycleStage) {
    const row = this.#db.prepare('SELECT revision FROM stage_approvals WHERE project_id = ? AND stage = ? ORDER BY id DESC LIMIT 1')
      .get(projectId, stage) as { revision: number } | undefined;
    return row?.revision ?? null;
  }

  async findCommand(projectId: string, key: string): Promise<StoredCommand | null> {
    const row = this.#db.prepare('SELECT actor, digest, response FROM stage_commands WHERE project_id = ? AND key = ?')
      .get(projectId, key) as { actor: string; digest: string; response: string } | undefined;
    return row ? { projectId, key, actor: row.actor, digest: row.digest, response: JSON.parse(row.response) as unknown } : null;
  }

  async listTurns(projectId: string, limit: number, stage?: LifecycleStage) {
    const rows = stage
      ? this.#all("SELECT body FROM interview_turns WHERE project_id = ? AND json_extract(body, '$.stage') = ? ORDER BY seq DESC LIMIT ?", projectId, stage, limit)
      : this.#all('SELECT body FROM interview_turns WHERE project_id = ? ORDER BY seq DESC LIMIT ?', projectId, limit);
    return rows.map((row) => read(interviewTurn, row.body)).reverse();
  }

  async listProposals(projectId: string) {
    return this.#all('SELECT body FROM interview_proposals WHERE project_id = ? ORDER BY seq', projectId).map((row) => read(interviewProposal, row.body));
  }

  async apply(projectId: string, batch: StageBatch) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      this.#write(projectId, batch);
      this.#db.exec('COMMIT');
    } catch (error) {
      this.#db.exec('ROLLBACK');
      if (isUniqueViolation(error)) {
        if (batch.command && /stage_commands/.test(String(error))) hold('IDEMPOTENCY_CONFLICT', 'This idempotency key was already used.', [batch.command.key]);
        stageConflict();
      }
      throw error;
    }
  }

  #write(projectId: string, batch: StageBatch) {
    if (batch.checkpoint) {
      const { contextVersion, upstream } = batch.checkpoint;
      const count = this.#db.prepare('SELECT COUNT(*) AS total FROM stage_context WHERE project_id = ?').get(projectId);
      if (count?.total !== contextVersion) stageConflict();
      for (const [stage, revision] of upstream) {
        if (this.#canonicalRevision(projectId, stage) !== revision) stageConflict();
      }
    }
    for (const { expectedRevision, next, record } of batch.executions ?? []) {
      const changed = expectedRevision === 0
        ? this.#db.prepare('INSERT INTO stage_executions (project_id, stage, revision, body) VALUES (?, ?, ?, ?)')
          .run(projectId, next.stage, next.revision, JSON.stringify(next))
        : this.#db.prepare('UPDATE stage_executions SET revision = ?, body = ? WHERE project_id = ? AND stage = ? AND revision = ?')
          .run(next.revision, JSON.stringify(next), projectId, next.stage, expectedRevision);
      if (Number(changed.changes) !== 1) stageConflict();
      this.#db.prepare('INSERT INTO stage_records (project_id, body) VALUES (?, ?)').run(projectId, JSON.stringify(record));
    }
    for (const document of batch.documents ?? []) {
      this.#db.prepare('INSERT INTO stage_documents (project_id, stage, revision, body) VALUES (?, ?, ?, ?)')
        .run(projectId, document.stage, document.revision, JSON.stringify(document));
    }
    for (const run of batch.runs ?? []) {
      const written = this.#db.prepare(`INSERT INTO stage_runs (run_id, project_id, status, body) VALUES (?, ?, ?, ?)
        ON CONFLICT(run_id) DO UPDATE SET status = excluded.status, body = excluded.body
        WHERE stage_runs.project_id = excluded.project_id AND stage_runs.status IN ('running', 'waiting')`)
        .run(run.runId, projectId, run.status, JSON.stringify(run));
      if (!written.changes) stageConflict();
      if (this.#tenantId) this.#writeRunEvents(projectId, this.#tenantId, run, batch);
    }
    if (batch.modelTaskId) {
      const document = batch.documents?.[0];
      if (!this.#tenantId || !document?.runId || document.validation.status !== 'passed') throw new Error('A model task requires a committed document.');
      linkCommittedArtifact(this.#db, { projectId, tenantId: this.#tenantId }, batch.modelTaskId,
        { kind: 'document_revision', stage: document.stage, revision: document.revision }, document.runId);
    }
    for (const item of batch.context ?? []) {
      this.#db.prepare('INSERT INTO stage_context (project_id, key, version, body) VALUES (?, ?, ?, ?)')
        .run(projectId, item.key, item.version, JSON.stringify(item));
    }
    if (batch.approval) {
      const { stage, revision, actor, at, expectedExecutionRevision } = batch.approval;
      // Compare-and-swap: approval applies only to the revision that is still canonical at write time.
      if (this.#canonicalRevision(projectId, stage) !== revision) stageConflict();
      if (expectedExecutionRevision !== undefined && !this.#db.prepare(`SELECT 1 FROM stage_executions
        WHERE project_id = ? AND stage = ? AND revision = ? AND json_extract(body, '$.state') = 'FINISHED'`)
        .get(projectId, stage, expectedExecutionRevision)) {
        hold('APPROVAL_TARGET_CHANGED', 'The finished stage changed before approval. Reload the current revision.');
      }
      this.#db.prepare('INSERT INTO stage_approvals (project_id, stage, revision, actor, at) VALUES (?, ?, ?, ?, ?)').run(projectId, stage, revision, actor, at);
    }
    for (const turn of batch.turns ?? []) {
      this.#db.prepare('INSERT INTO interview_turns (project_id, seq, body) VALUES (?, ?, ?)').run(projectId, turn.seq, JSON.stringify(turn));
    }
    for (const proposal of batch.proposals ?? []) {
      this.#db.prepare('INSERT INTO interview_proposals (project_id, id, version, body) VALUES (?, ?, ?, ?)')
        .run(projectId, proposal.id, proposal.version, JSON.stringify(proposal));
    }
    if (batch.command) {
      const { key, actor, digest, response } = batch.command;
      this.#db.prepare('INSERT INTO stage_commands (project_id, key, actor, digest, response) VALUES (?, ?, ?, ?, ?)')
        .run(projectId, key, actor, digest, JSON.stringify(response));
    }
  }

  #writeRunEvents(projectId: string, tenantId: string, run: RunRecord, batch: StageBatch) {
    const scope = { projectId, tenantId };
    writeRunEvent(this.#db, scope, run.runId, {
      type: 'run.started', durability: 'durable', at: run.startedAt, data: { stage: run.stage },
    }, 'run-started');
    if (!run.finishedAt || run.status === 'running' || run.status === 'waiting') return;
    const stamp = { durability: 'durable' as const, at: run.finishedAt };
    redactRunInstructions(this.#db, scope, run.runId);
    if (run.status === 'succeeded') {
      const document = batch.documents?.find(({ runId }) => runId === run.runId);
      if (!document) throw new Error('A successful run requires a validated document in the transaction.');
      const data = { stage: document.stage, revision: document.revision };
      writeRunEvent(this.#db, scope, run.runId, {
        ...stamp, type: run.checkpointRevision === null ? 'artifact.created' : 'artifact.updated', data,
      }, 'run-artifact');
      writeRunEvent(this.#db, scope, run.runId, { ...stamp, type: 'run.completed', data }, 'run-terminal');
    } else if (run.status === 'cancelled') {
      writeRunEvent(this.#db, scope, run.runId, {
        ...stamp, type: 'run.cancelled', data: { checkpointRevision: run.checkpointRevision },
      }, 'run-terminal');
    } else {
      const failure = llmFailureCode.safeParse(run.error?.code);
      const code = failure.success ? failure.data : run.status === 'superseded' ? 'REVISION_CONFLICT' : 'UNEXPECTED_ERROR';
      const exception = exceptionCode.safeParse(code);
      const recoverable = run.status === 'interrupted' ? run.attempts < 3 : exception.success && mayRetry(exception.data, run.attempts);
      writeRunEvent(this.#db, scope, run.runId, { ...stamp, type: 'run.failed', data: { code, recoverable } }, 'run-terminal');
    }
  }

  #canonicalRevision(projectId: string, stage: LifecycleStage) {
    return this.#db.prepare("SELECT MAX(revision) AS revision FROM stage_documents WHERE project_id = ? AND stage = ? AND json_extract(body, '$.reason') != 'conflict_copy'")
      .get(projectId, stage)?.revision;
  }

  reconcileInstructions() {
    if (this.#db.prepare("SELECT version FROM schema_version WHERE component = 'llm_invocations'").get()) {
      redactClosedRunInstructions(this.#db);
    }
  }

  async close() {
    this.#db.close();
  }
}
