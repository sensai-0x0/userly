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
import { runRecord } from '../src/workflow/runs.ts';
import { hold } from './errors.ts';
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
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
  const row = db.prepare("SELECT version FROM schema_version WHERE component = 'documents'").get() as { version: number } | undefined;
  const current = row?.version ?? 0;
  if (current > migrations.length) throw new Error('The database was written by a newer Userly version.');
  for (let index = current; index < migrations.length; index += 1) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migrations[index]);
      db.prepare("INSERT INTO schema_version (component, version) VALUES ('documents', ?) ON CONFLICT(component) DO UPDATE SET version = excluded.version")
        .run(index + 1);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return migrations.length;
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

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2000;');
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
      this.#db.prepare('INSERT INTO stage_runs (run_id, project_id, status, body) VALUES (?, ?, ?, ?) ON CONFLICT(run_id) DO UPDATE SET status = excluded.status, body = excluded.body')
        .run(run.runId, projectId, run.status, JSON.stringify(run));
    }
    for (const item of batch.context ?? []) {
      this.#db.prepare('INSERT INTO stage_context (project_id, key, version, body) VALUES (?, ?, ?, ?)')
        .run(projectId, item.key, item.version, JSON.stringify(item));
    }
    if (batch.approval) {
      const { stage, revision, actor, at } = batch.approval;
      // Compare-and-swap: approval applies only to the revision that is still canonical at write time.
      const latest = this.#db.prepare("SELECT revision FROM stage_documents WHERE project_id = ? AND stage = ? AND json_extract(body, '$.reason') != 'conflict_copy' ORDER BY revision DESC LIMIT 1")
        .get(projectId, stage) as { revision: number } | undefined;
      if (latest?.revision !== revision) stageConflict();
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

  async close() {
    this.#db.close();
  }
}
