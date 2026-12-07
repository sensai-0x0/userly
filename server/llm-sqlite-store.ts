import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { llmEvent, llmEventVersion, llmFailureCode, queuedInstructionResponse, type DurableLlmEvent, type LlmAttemptTrace, type LlmEvent } from '../src/workflow/llm-http-contracts.ts';
import { runIdSchema } from '../src/workflow/execution.ts';
import { identifier } from '../src/workflow/artifacts.ts';
import { hashPayload } from './digest.ts';
import { hold, notFound, parse } from './errors.ts';
import {
  artifactVersionRef, budgetLimits, contextSnapshot, invocationAttempt, invocationScope, invocationTask, queuedInstruction,
  type InvocationAttempt, type InvocationScope, type InvocationTask,
} from './llm-domain.ts';

const migrations = [`
  CREATE TABLE llm_context_snapshots (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, digest TEXT NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (tenant_id, project_id, digest)
  );
  CREATE TABLE llm_tasks (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, task_id TEXT NOT NULL, owner_kind TEXT NOT NULL,
    owner_id TEXT NOT NULL, request_key TEXT NOT NULL, fingerprint TEXT NOT NULL, body TEXT NOT NULL,
    context_digest TEXT NOT NULL, deadline_ms INTEGER NOT NULL, artifact_ref TEXT,
    PRIMARY KEY (tenant_id, project_id, task_id),
    UNIQUE (tenant_id, project_id, owner_kind, owner_id, request_key),
    FOREIGN KEY (tenant_id, project_id, context_digest) REFERENCES llm_context_snapshots (tenant_id, project_id, digest)
  );
  CREATE TABLE llm_attempts (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, task_id TEXT NOT NULL, attempt_id TEXT NOT NULL,
    sequence INTEGER NOT NULL, status TEXT NOT NULL, day TEXT NOT NULL, billed INTEGER NOT NULL,
    held INTEGER NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (tenant_id, project_id, task_id, sequence), UNIQUE (attempt_id),
    FOREIGN KEY (tenant_id, project_id, task_id) REFERENCES llm_tasks (tenant_id, project_id, task_id)
  );
  CREATE INDEX llm_attempts_budget ON llm_attempts (tenant_id, day);
  CREATE INDEX llm_attempts_active ON llm_attempts (tenant_id, status);
  CREATE UNIQUE INDEX llm_task_active_attempt ON llm_attempts (tenant_id, project_id, task_id) WHERE status = 'reserved';
  CREATE TABLE llm_event_cursors (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, run_id TEXT NOT NULL, sequence INTEGER NOT NULL,
    PRIMARY KEY (tenant_id, project_id, run_id)
  );
  CREATE TABLE llm_events (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, run_id TEXT NOT NULL, sequence INTEGER NOT NULL,
    event_key TEXT NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (tenant_id, project_id, run_id, sequence), UNIQUE (tenant_id, project_id, run_id, event_key)
  );
  CREATE TABLE llm_instructions (
    tenant_id TEXT NOT NULL, project_id TEXT NOT NULL, run_id TEXT NOT NULL, sequence INTEGER NOT NULL,
    instruction_id TEXT NOT NULL, request_key TEXT NOT NULL, fingerprint TEXT NOT NULL, queued_at_ms INTEGER NOT NULL,
    status TEXT NOT NULL, body TEXT,
    PRIMARY KEY (tenant_id, project_id, run_id, sequence), UNIQUE (tenant_id, project_id, run_id, request_key)
  );
`, `
  ALTER TABLE llm_instructions ADD COLUMN task_id TEXT;
  UPDATE llm_instructions SET task_id = json_extract(body, '$.taskId') WHERE status = 'applied' AND body IS NOT NULL;
`];

function transaction<T>(db: DatabaseSync, operation: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db: DatabaseSync): void {
  transaction(db, () => {
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
    const version = db.prepare("SELECT version FROM schema_version WHERE component = 'llm_invocations'").get()?.version as number | undefined;
    if ((version ?? 0) > migrations.length) throw new Error('The invocation database was written by a newer Userly version.');
    for (let index = version ?? 0; index < migrations.length; index += 1) {
      db.exec(migrations[index]);
      db.prepare("INSERT INTO schema_version VALUES ('llm_invocations', ?) ON CONFLICT(component) DO UPDATE SET version = excluded.version")
        .run(index + 1);
    }
  });
}

function scopeKey(scope: InvocationScope): [string, string] {
  const parsed = parse(invocationScope, scope);
  return [parsed.tenantId, parsed.projectId];
}

function read<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(JSON.parse(body as string));
  if (!parsed.success) throw new Error('A stored model invocation record does not match its contract.');
  return parsed.data;
}

type Snapshot = z.infer<typeof contextSnapshot>;
type ArtifactRef = z.infer<typeof artifactVersionRef>;
type Instruction = z.infer<typeof queuedInstruction>;
type Limits = z.infer<typeof budgetLimits>;
type ReservedAttempt = Extract<InvocationAttempt, { status: 'reserved' }>;
type SettledAttempt = Exclude<InvocationAttempt, ReservedAttempt>;
type EventInput<Event = LlmEvent> = Event extends LlmEvent ? Omit<Event, 'runId' | 'sequence' | 'schemaVersion'> : never;

const scoped = 'tenant_id = ? AND project_id = ?';
const instructionRetentionMs = 24 * 60 * 60 * 1_000;

export function attemptTrace(attempt: InvocationAttempt): LlmAttemptTrace {
  const done = attempt.status !== 'reserved';
  return {
    taskId: attempt.taskId, attemptId: attempt.attemptId, traceId: attempt.traceId ?? null, status: attempt.status,
    durationMs: done ? Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt) : null,
    usageStatus: done ? attempt.usage.status : null, failure: attempt.status === 'failed' ? attempt.failure : null,
  };
}

export function writeRunEvent(db: DatabaseSync, scope: InvocationScope, runId: string, event: EventInput, eventKey?: string): LlmEvent {
  const key = [...scopeKey(scope), parse(runIdSchema, runId)] as const;
  const durableKey = event.durability === 'durable' ? parse(z.string().min(1).max(120), eventKey) : null;
  if (durableKey !== null) {
    const row = db.prepare(`SELECT body FROM llm_events WHERE ${scoped} AND run_id = ? AND event_key = ?`).get(...key, durableKey);
    if (row) {
      const existing = read(llmEvent, row.body);
      if (existing.type !== event.type || hashPayload(existing.data) !== hashPayload(event.data)) {
        hold('IDEMPOTENCY_CONFLICT', 'The event key was already used for a different event.');
      }
      return existing;
    }
  }
  const cursor = db.prepare(`INSERT INTO llm_event_cursors VALUES (?, ?, ?, 1)
    ON CONFLICT(tenant_id, project_id, run_id) DO UPDATE SET sequence = sequence + 1 RETURNING sequence`).get(...key)!;
  const envelope = parse(llmEvent, { ...event, runId, sequence: cursor.sequence, schemaVersion: llmEventVersion });
  if (envelope.durability === 'durable') {
    db.prepare('INSERT INTO llm_events VALUES (?, ?, ?, ?, ?, ?)')
      .run(...key, envelope.sequence, durableKey, JSON.stringify(envelope));
  }
  return envelope;
}

export function linkCommittedArtifact(db: DatabaseSync, scope: InvocationScope, taskId: string, artifact: ArtifactRef, runId?: string): void {
  const key = scopeKey(scope);
  const ref = parse(artifactVersionRef, artifact);
  const row = db.prepare(`SELECT artifact_ref, owner_kind, owner_id FROM llm_tasks WHERE ${scoped} AND task_id = ?`).get(...key, taskId);
  if (runId && (row?.owner_kind !== 'stage_run' || row.owner_id !== runId)) {
    hold('ARTIFACT_TASK_MISMATCH', 'The task does not belong to the document run.');
  }
  if (row?.artifact_ref) {
    if (hashPayload(read(artifactVersionRef, row.artifact_ref)) === hashPayload(ref)) return;
    hold('ARTIFACT_ALREADY_LINKED', 'The task already points to a different artifact version.');
  }
  const changed = db.prepare(`UPDATE llm_tasks SET artifact_ref = ? WHERE ${scoped} AND task_id = ?
    AND EXISTS (SELECT 1 FROM llm_attempts WHERE ${scoped} AND task_id = ? AND status = 'succeeded')`)
    .run(JSON.stringify(ref), ...key, taskId, ...key, taskId).changes;
  if (!changed) hold('NO_SUCCESSFUL_ATTEMPT', 'The artifact must refer to a successfully executed task.');
}

export function redactRunInstructions(db: DatabaseSync, scope: InvocationScope, runId: string): void {
  db.prepare(`UPDATE llm_instructions SET status = CASE WHEN status = 'queued' THEN 'discarded' ELSE status END, body = NULL
    WHERE ${scoped} AND run_id = ? AND body IS NOT NULL`).run(...scopeKey(scope), runId);
}

export function redactClosedRunInstructions(db: DatabaseSync): void {
  db.prepare(`UPDATE llm_instructions SET status = CASE WHEN status = 'queued' THEN 'discarded' ELSE status END, body = NULL
    WHERE body IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM stage_runs r WHERE r.run_id = llm_instructions.run_id
      AND r.project_id = llm_instructions.project_id AND r.status IN ('running', 'waiting'))`).run();
}

function requireOpenRun(db: DatabaseSync, projectId: string, runId: string, waiting: boolean, task?: InvocationTask) {
  const run = db.prepare(`SELECT status, json_extract(body, '$.stage') AS stage, json_extract(body, '$.actor') AS actor
    FROM stage_runs WHERE project_id = ? AND run_id = ?`).get(projectId, runId);
  if (!run) notFound('RUN_NOT_FOUND', 'No run has this ID in the project.');
  if (run.status !== 'running' && !(waiting && run.status === 'waiting')) hold('RUN_TERMINAL', 'The run no longer accepts work.');
  if (task && (task.owner.kind !== 'stage_run' || task.owner.stage !== run.stage || task.actor.role !== 'author' || task.actor.id !== run.actor)) {
    hold('RUN_TASK_MISMATCH', 'The invocation must belong to the authorised stage run.');
  }
}

/** Invocation records in the workflow SQLite database. Callers authorise access before passing scope. */
export class SqliteInvocationStore {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    try {
      this.#db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 2000; PRAGMA secure_delete = ON;');
      migrate(this.#db);
    } catch (error) {
      this.#db.close();
      throw error;
    }
  }

  close(): void {
    this.#db.close();
  }

  saveTask(task: InvocationTask, snapshot: Snapshot, requireStageRun = false): InvocationTask {
    const { taskId, createdAt, deadline, ...semantic } = parse(invocationTask, task);
    const context = parse(contextSnapshot, snapshot);
    const scope = scopeKey(semantic.scope);
    if (context.scope.tenantId !== scope[0] || context.scope.projectId !== scope[1] || semantic.contextDigest !== context.digest) {
      return hold('CONTEXT_MISMATCH', 'The context snapshot must belong to the invocation and project.');
    }
    const fingerprint = hashPayload(semantic);
    return transaction(this.#db, () => {
      if (requireStageRun) {
        if (semantic.owner.kind !== 'stage_run') throw new Error('Instructions require a stage run.');
        requireOpenRun(this.#db, semantic.scope.projectId, semantic.owner.id, false, task);
      }
      const previous = this.#db.prepare(`SELECT fingerprint, body FROM llm_tasks WHERE ${scoped}
        AND owner_kind = ? AND owner_id = ? AND request_key = ?`)
        .get(...scope, semantic.owner.kind, semantic.owner.id, semantic.idempotencyKey);
      if (previous) {
        if (previous.fingerprint !== fingerprint) hold('IDEMPOTENCY_CONFLICT', 'The invocation key was already used for different inputs.');
        return read(invocationTask, previous.body);
      }
      const record = { ...semantic, taskId, createdAt, deadline };
      this.#db.prepare('INSERT INTO llm_context_snapshots VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
        .run(...scope, context.digest, JSON.stringify(context));
      this.#db.prepare('INSERT INTO llm_tasks VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)')
        .run(...scope, taskId, semantic.owner.kind, semantic.owner.id, semantic.idempotencyKey, fingerprint,
          JSON.stringify(record), context.digest, Date.parse(deadline));
      return record;
    });
  }

  getTask(scope: InvocationScope, taskId: string): InvocationTask | null {
    const row = this.#db.prepare(`SELECT body FROM llm_tasks WHERE ${scoped} AND task_id = ?`).get(...scopeKey(scope), taskId);
    return row ? read(invocationTask, row.body) : null;
  }

  getContext(scope: InvocationScope, digest: string): Snapshot | null {
    const row = this.#db.prepare(`SELECT body FROM llm_context_snapshots WHERE ${scoped} AND digest = ?`).get(...scopeKey(scope), digest);
    return row ? read(contextSnapshot, row.body) : null;
  }

  getArtifact(scope: InvocationScope, taskId: string): ArtifactRef | null {
    const row = this.#db.prepare(`SELECT artifact_ref FROM llm_tasks WHERE ${scoped} AND task_id = ?`).get(...scopeKey(scope), taskId);
    return row?.artifact_ref ? read(artifactVersionRef, row.artifact_ref) : null;
  }

  linkArtifact(scope: InvocationScope, taskId: string, artifact: ArtifactRef): void {
    transaction(this.#db, () => linkCommittedArtifact(this.#db, scope, taskId, artifact));
  }

  reserve(scope: InvocationScope, taskId: string, amount: number, startedAt: string, limits: Limits,
    stageInstructions?: readonly number[], traceId?: string): ReservedAttempt {
    const key = scopeKey(scope);
    const policy = parse(budgetLimits, limits);
    const at = parse(z.iso.datetime(), startedAt);
    const day = new Date(at).toISOString().slice(0, 10);
    return transaction(this.#db, () => {
      const task = this.getTask(scope, taskId) ?? notFound('TASK_NOT_FOUND', 'The invocation task does not exist.');
      if (stageInstructions) {
        if (task.owner.kind !== 'stage_run') throw new Error('Instructions require a stage run.');
        requireOpenRun(this.#db, scope.projectId, task.owner.id, false, task);
      }
      if (Date.parse(at) < Date.parse(task.createdAt)) hold('INVALID_ATTEMPT_TIME', 'The attempt cannot start before the task.');
      if (Date.parse(at) >= Date.parse(task.deadline)) hold('MODEL_TIMEOUT', 'The invocation deadline passed before reservation.');
      const elapsed = this.#db.prepare(`SELECT COALESCE(MAX(sequence), 0) AS last,
        COALESCE(MAX(status = 'reserved'), 0) AS active, COALESCE(MAX(status = 'succeeded'), 0) AS succeeded
        FROM llm_attempts WHERE ${scoped} AND task_id = ?`).get(...key, taskId)!;
      if (elapsed.succeeded) hold('TASK_ALREADY_COMPLETED', 'A successful attempt already exists for this task.');
      if (elapsed.active) hold('CONCURRENCY_LIMIT', 'The invocation task already has a running attempt.');
      const budget = this.#db.prepare(`SELECT COALESCE(SUM(CASE WHEN day = ? THEN billed + held ELSE 0 END), 0) AS total,
        COALESCE(SUM(status = 'reserved'), 0) AS active FROM llm_attempts
        WHERE tenant_id = ? AND (day = ? OR status = 'reserved')`);
      budget.setReadBigInts(true);
      const totals = budget.get(day, key[0], day)!;
      if (Number(totals.active) >= policy.maxConcurrentRequests) hold('CONCURRENCY_LIMIT', 'The tenant already has the maximum number of running attempts.');
      const entry = parse(invocationAttempt, {
        scope, taskId, attemptId: randomUUID(), traceId, startedAt: at, reservedUsdMicros: amount,
        sequence: Number(elapsed.last) + 1, status: 'reserved',
      }) as ReservedAttempt;
      if ((totals.total as bigint) + BigInt(entry.reservedUsdMicros) > BigInt(policy.dailyUsdMicros)) {
        hold('BUDGET_EXHAUSTED', 'The invocation exceeds the tenant daily budget.');
      }
      this.#db.prepare('INSERT INTO llm_attempts VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
        .run(...key, taskId, entry.attemptId, entry.sequence, entry.status, day, amount, JSON.stringify(entry));
      for (const sequence of stageInstructions ?? []) {
        const instruction = this.#db.prepare(`SELECT status, body FROM llm_instructions
          WHERE ${scoped} AND run_id = ? AND sequence = ?`).get(...key, task.owner.id, sequence);
        if (!instruction?.body || instruction.status === 'discarded') hold('INSTRUCTION_NOT_AVAILABLE', 'A selected instruction is no longer available.');
        if (instruction.status === 'queued') this.#resolveInstruction([...key, task.owner.id, sequence], taskId);
      }
      if (stageInstructions) {
        const snapshot = this.getContext(scope, task.contextDigest);
        const referenceCount = Object.keys(snapshot?.inputRevisions ?? {}).length + (snapshot?.evidence.length ?? 0);
        writeRunEvent(this.#db, scope, task.owner.id, {
          type: 'context.prepared', durability: 'durable', at, data: { referenceCount },
        }, 'context-' + taskId);
        writeRunEvent(this.#db, scope, task.owner.id, {
          type: 'task.started', durability: 'durable', at, data: { taskId },
        }, 'task-' + taskId);
      }
      return entry;
    });
  }

  listAttempts(scope: InvocationScope, taskId: string): InvocationAttempt[] {
    return this.#db.prepare(`SELECT body FROM llm_attempts WHERE ${scoped} AND task_id = ? ORDER BY sequence`)
      .all(...scopeKey(scope), taskId).map((row) => read(invocationAttempt, row.body));
  }

  settle(attempt: SettledAttempt): SettledAttempt {
    const entry = parse(invocationAttempt, attempt);
    if (entry.status === 'reserved') throw new Error('Settlement requires a terminal attempt.');
    return transaction(this.#db, () => this.#settle(entry));
  }

  #settle(entry: SettledAttempt): SettledAttempt {
    const scope = scopeKey(entry.scope);
    const row = this.#db.prepare(`SELECT body FROM llm_attempts WHERE ${scoped}
      AND task_id = ? AND sequence = ? AND attempt_id = ?`).get(...scope, entry.taskId, entry.sequence, entry.attemptId);
    if (!row) return notFound('ATTEMPT_NOT_FOUND', 'The invocation attempt does not exist.');
    const previous = read(invocationAttempt, row.body);
    if (hashPayload(previous) === hashPayload(entry)) return entry;
    if (previous.status !== 'reserved' || previous.startedAt !== entry.startedAt || previous.reservedUsdMicros !== entry.reservedUsdMicros
      || previous.traceId !== entry.traceId) {
      return hold('ATTEMPT_ALREADY_SETTLED', 'The attempt reservation or terminal result has already been recorded.');
    }
    const billed = entry.usage.status === 'reported' ? entry.usage.billedUsdMicros : 0;
    const held = entry.usage.status === 'unknown' ? entry.reservedUsdMicros : 0;
    this.#db.prepare(`UPDATE llm_attempts SET status = ?, billed = ?, held = ?, body = ? WHERE ${scoped} AND attempt_id = ?`)
      .run(entry.status, billed, held, JSON.stringify(entry), ...scope, entry.attemptId);
    const task = this.getTask(entry.scope, entry.taskId);
    if (task?.owner.kind === 'stage_run') {
      const run = this.#db.prepare(`SELECT 1 FROM llm_events WHERE ${scoped} AND run_id = ? AND event_key = ?`);
      if (run.get(...scope, task.owner.id, 'run-started') && !run.get(...scope, task.owner.id, 'run-terminal')) {
        writeRunEvent(this.#db, entry.scope, task.owner.id, {
          type: 'usage.updated', durability: 'durable', at: entry.finishedAt, data: { taskId: entry.taskId, status: entry.usage.status },
        }, 'usage-' + entry.attemptId);
      }
    }
    return entry;
  }

  recoverExpired(now: string): number {
    const at = parse(z.iso.datetime(), now);
    return transaction(this.#db, () => {
      const expired = this.#db.prepare(`SELECT a.body FROM llm_attempts a JOIN llm_tasks t USING (tenant_id, project_id, task_id)
        WHERE a.status = 'reserved' AND t.deadline_ms <= ?`).all(Date.parse(at));
      for (const row of expired) {
        const entry = read(invocationAttempt, row.body);
        this.#settle({ ...entry, status: 'failed', failure: 'MODEL_TIMEOUT', finishedAt: at, usage: { status: 'unknown' } });
      }
      return expired.length;
    });
  }

  usage(scope: InvocationScope, utcDay: string) {
    const day = parse(z.iso.date(), utcDay);
    const row = this.#db.prepare(`SELECT COALESCE(SUM(billed), 0) AS billed, COALESCE(SUM(held), 0) AS held,
      COALESCE(SUM(json_extract(body, '$.usage.status') = 'unknown'), 0) AS unknown
      FROM llm_attempts WHERE ${scoped} AND day = ?`).get(...scopeKey(scope), day)!;
    return { billedUsdMicros: Number(row.billed), reservedUsdMicros: Number(row.held), unknownAttempts: Number(row.unknown) };
  }

  runTrace(scope: InvocationScope, runId: string): LlmAttemptTrace[] {
    return this.#db.prepare(`SELECT a.body FROM llm_tasks t JOIN llm_attempts a USING (tenant_id, project_id, task_id)
      WHERE t.tenant_id = ? AND t.project_id = ? AND t.owner_kind = 'stage_run' AND t.owner_id = ?
      ORDER BY json_extract(a.body, '$.startedAt'), a.task_id, a.sequence LIMIT 100`)
      .all(...scopeKey(scope), parse(runIdSchema, runId)).map((row) => attemptTrace(read(invocationAttempt, row.body)));
  }

  operationalMetrics(scope: InvocationScope, utcDay: string) {
    const key = [...scopeKey(scope), parse(z.iso.date(), utcDay)] as const;
    const totals = this.#db.prepare(`SELECT COALESCE(SUM(status = 'reserved'), 0) AS reserved,
      COALESCE(SUM(status = 'succeeded'), 0) AS succeeded, COALESCE(SUM(status = 'failed'), 0) AS failed,
      COALESCE(SUM(status = 'cancelled'), 0) AS cancelled, COALESCE(SUM(billed), 0) AS billed,
      COALESCE(SUM(held), 0) AS held, COALESCE(SUM(json_extract(body, '$.usage.status') = 'unknown'), 0) AS unknown
      FROM llm_attempts WHERE ${scoped} AND day = ?`).get(...key)!;
    const latency = this.#db.prepare(`SELECT COUNT(ms) AS count, COALESCE(SUM(ms), 0) AS total, COALESCE(MAX(ms), 0) AS max FROM (
      SELECT CAST(ROUND((unixepoch(json_extract(body, '$.finishedAt'), 'subsec')
        - unixepoch(json_extract(body, '$.startedAt'), 'subsec')) * 1000) AS INTEGER) AS ms
      FROM llm_attempts WHERE ${scoped} AND day = ? AND status != 'reserved')`).get(...key)!;
    const failures = this.#db.prepare(`SELECT json_extract(body, '$.failure') AS code, COUNT(*) AS total
      FROM llm_attempts WHERE ${scoped} AND day = ? AND status = 'failed' GROUP BY code ORDER BY code`).all(...key);
    return {
      billedUsdMicros: Number(totals.billed), reservedUsdMicros: Number(totals.held), unknownAttempts: Number(totals.unknown),
      attempts: { reserved: Number(totals.reserved), succeeded: Number(totals.succeeded), failed: Number(totals.failed), cancelled: Number(totals.cancelled) },
      latency: { count: Number(latency.count), totalMs: Number(latency.total), maxMs: Number(latency.max) },
      failures: failures.map(({ code, total }) => ({ code: llmFailureCode.parse(code), count: Number(total) })),
    };
  }

  appendEvent(scope: InvocationScope, runId: string, event: EventInput, eventKey?: string): LlmEvent {
    return transaction(this.#db, () => writeRunEvent(this.#db, scope, runId, event, eventKey));
  }

  lastEventSequence(scope: InvocationScope, runId: string): number {
    const cursor = this.#db.prepare(`SELECT sequence FROM llm_event_cursors WHERE ${scoped} AND run_id = ?`)
      .get(...scopeKey(scope), parse(runIdSchema, runId));
    return Number(cursor?.sequence ?? 0);
  }

  listEvents(scope: InvocationScope, runId: string, after: number, limit = 100): DurableLlmEvent[] {
    return this.#db.prepare(`SELECT body FROM llm_events WHERE ${scoped} AND run_id = ? AND sequence > ?
      ORDER BY sequence LIMIT ?`).all(...scopeKey(scope), parse(runIdSchema, runId), parse(z.int().nonnegative(), after), parse(z.int().min(1).max(100), limit))
      .map((row) => {
        const entry = read(llmEvent, row.body);
        if (entry.durability !== 'durable') throw new Error('The replay log contains a provisional event.');
        return entry;
      });
  }

  queueInstruction(input: { scope: InvocationScope; runId: string; key: string; author: string; text: string; at: string }, guardRun = false) {
    const { scope, runId, key, author, text, at } = input;
    const runKey = [...scopeKey(scope), parse(runIdSchema, runId)] as const;
    const requestKey = parse(identifier, key);
    return transaction(this.#db, () => {
      if (guardRun) this.redactExpiredInstructions(at);
      const instruction = this.#db.prepare(`SELECT fingerprint, instruction_id, sequence, status
        FROM llm_instructions WHERE ${scoped} AND run_id = ? AND request_key = ?`).get(...runKey, requestKey);
      const fingerprint = hashPayload({ author, text: text.trim() });
      if (instruction) {
        if (instruction.fingerprint !== fingerprint) hold('IDEMPOTENCY_CONFLICT', 'The instruction key was already used.');
        return queuedInstructionResponse.parse({ instructionId: instruction.instruction_id, sequence: instruction.sequence, status: instruction.status, replayed: true });
      }
      if (guardRun) requireOpenRun(this.#db, scope.projectId, runId, true);
      const row = this.#db.prepare(`SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM llm_instructions WHERE ${scoped} AND run_id = ?`).get(...runKey)!;
      if (guardRun && Number(row.next) > 8) hold('INSTRUCTION_LIMIT', 'This run has reached its instruction limit.');
      const record = parse(queuedInstruction, {
        scope, runId, author, text, queuedAt: at, sequence: row.next, instructionId: randomUUID(), status: 'queued',
      });
      this.#db.prepare(`INSERT INTO llm_instructions (tenant_id, project_id, run_id, sequence, instruction_id, request_key,
        fingerprint, queued_at_ms, status, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(...runKey, record.sequence, record.instructionId, requestKey, fingerprint, Date.parse(at), record.status, JSON.stringify(record));
      return { instructionId: record.instructionId, sequence: record.sequence, status: record.status, replayed: false };
    });
  }

  listQueuedInstructions(scope: InvocationScope, runId: string): Instruction[] {
    return this.#db.prepare(`SELECT body FROM llm_instructions WHERE ${scoped} AND run_id = ? AND status = 'queued' ORDER BY sequence`)
      .all(...scopeKey(scope), parse(runIdSchema, runId)).map((row) => read(queuedInstruction, row.body));
  }

  listRunInstructions(scope: InvocationScope, runId: string): Instruction[] {
    return this.#db.prepare(`SELECT body FROM llm_instructions WHERE ${scoped} AND run_id = ? AND status != 'discarded'
      AND body IS NOT NULL ORDER BY sequence`).all(...scopeKey(scope), parse(runIdSchema, runId)).map((row) => read(queuedInstruction, row.body));
  }

  resolveInstruction(scope: InvocationScope, runId: string, sequence: number, taskId?: string): void {
    const key = [...scopeKey(scope), parse(runIdSchema, runId), parse(z.int().positive(), sequence)] as const;
    transaction(this.#db, () => {
      if (taskId) {
        const task = this.getTask(scope, taskId);
        if (task?.owner.kind !== 'stage_run' || task.owner.id !== runId) hold('INSTRUCTION_TASK_MISMATCH', 'The task does not belong to this run.');
      }
      this.#resolveInstruction(key, taskId);
    });
  }

  #resolveInstruction(key: readonly [string, string, string, number], taskId?: string): void {
    const row = this.#db.prepare(`SELECT body FROM llm_instructions WHERE ${scoped} AND run_id = ? AND sequence = ? AND status = 'queued'`).get(...key);
    if (!row) return;
    const record = read(queuedInstruction, row.body);
    const resolved = parse(queuedInstruction, taskId ? { ...record, status: 'applied', taskId } : { ...record, status: 'discarded' });
    this.#db.prepare(`UPDATE llm_instructions SET status = ?, body = ?, task_id = ? WHERE ${scoped} AND run_id = ? AND sequence = ?`)
      .run(resolved.status, taskId ? JSON.stringify(resolved) : null, taskId ?? null, ...key);
  }

  redactResolvedInstructionsBefore(scope: InvocationScope, before: string): number {
    const cutoff = Date.parse(parse(z.iso.datetime(), before));
    const result = this.#db.prepare(`UPDATE llm_instructions SET body = NULL
      WHERE ${scoped} AND status != 'queued' AND body IS NOT NULL AND queued_at_ms < ?`).run(...scopeKey(scope), cutoff);
    return Number(result.changes);
  }

  redactExpiredInstructions(now: string): number {
    const cutoff = Date.parse(parse(z.iso.datetime(), now)) - instructionRetentionMs;
    const result = this.#db.prepare(`UPDATE llm_instructions SET status = CASE WHEN status = 'queued' THEN 'discarded' ELSE status END,
      body = NULL WHERE body IS NOT NULL AND queued_at_ms <= ?`).run(cutoff);
    return Number(result.changes);
  }
}
