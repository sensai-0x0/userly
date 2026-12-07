import { sql } from 'drizzle-orm';
import {
  bigint,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * Model Gateway / LLM Invocation schema (ADR 0006, server/llm-sqlite-store.ts).
 * Tracks tenant/project-scoped context snapshots, tasks, budget-tracked attempts,
 * durable SSE events, and redacted user instructions.
 */
export const llmSchema = pgSchema('llm');

export const llmContextSnapshots = llmSchema.table(
  'llm_context_snapshots',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    digest: text('digest').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.projectId, t.digest] })],
);

export const llmTasks = llmSchema.table(
  'llm_tasks',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    taskId: text('task_id').notNull(),
    ownerKind: text('owner_kind').notNull(),
    ownerId: text('owner_id').notNull(),
    requestKey: text('request_key').notNull(),
    fingerprint: text('fingerprint').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    contextDigest: text('context_digest').notNull(),
    deadlineMs: bigint('deadline_ms', { mode: 'number' }).notNull(),
    artifactRef: jsonb('artifact_ref').$type<Record<string, unknown> | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.projectId, t.taskId] }),
    uniqueIndex('uq_llm_tasks_owner_request').on(
      t.tenantId,
      t.projectId,
      t.ownerKind,
      t.ownerId,
      t.requestKey,
    ),
    foreignKey({
      columns: [t.tenantId, t.projectId, t.contextDigest],
      foreignColumns: [
        llmContextSnapshots.tenantId,
        llmContextSnapshots.projectId,
        llmContextSnapshots.digest,
      ],
      name: 'fk_llm_tasks_context_snapshot',
    }),
  ],
);

export const llmAttempts = llmSchema.table(
  'llm_attempts',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    taskId: text('task_id').notNull(),
    attemptId: text('attempt_id').notNull(),
    sequence: integer('sequence').notNull(),
    status: text('status').notNull(), // 'reserved' | 'succeeded' | 'failed' | 'cancelled' | 'unknown'
    day: text('day').notNull(), // YYYY-MM-DD UTC
    billed: bigint('billed', { mode: 'number' }).notNull().default(0), // millionths of USD
    held: bigint('held', { mode: 'number' }).notNull().default(0), // millionths of USD
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.projectId, t.taskId, t.sequence] }),
    uniqueIndex('uq_llm_attempts_attempt_id').on(t.attemptId),
    index('idx_llm_attempts_budget').on(t.tenantId, t.day),
    index('idx_llm_attempts_active').on(t.tenantId, t.status),
    uniqueIndex('uq_llm_task_active_attempt')
      .on(t.tenantId, t.projectId, t.taskId)
      .where(sql`${t.status} = 'reserved'`),
    foreignKey({
      columns: [t.tenantId, t.projectId, t.taskId],
      foreignColumns: [llmTasks.tenantId, llmTasks.projectId, llmTasks.taskId],
      name: 'fk_llm_attempts_task',
    }),
  ],
);

export const llmEventCursors = llmSchema.table(
  'llm_event_cursors',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    runId: text('run_id').notNull(),
    sequence: integer('sequence').notNull(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.projectId, t.runId] })],
);

export const llmEvents = llmSchema.table(
  'llm_events',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    runId: text('run_id').notNull(),
    sequence: integer('sequence').notNull(),
    eventKey: text('event_key').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.projectId, t.runId, t.sequence] }),
    uniqueIndex('uq_llm_events_key').on(t.tenantId, t.projectId, t.runId, t.eventKey),
  ],
);

export const llmInstructions = llmSchema.table(
  'llm_instructions',
  {
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id').notNull(),
    runId: text('run_id').notNull(),
    sequence: integer('sequence').notNull(),
    instructionId: text('instruction_id').notNull(),
    requestKey: text('request_key').notNull(),
    fingerprint: text('fingerprint').notNull(),
    queuedAtMs: bigint('queued_at_ms', { mode: 'number' }).notNull(),
    status: text('status').notNull(), // 'queued' | 'applied' | 'discarded'
    taskId: text('task_id'),
    body: jsonb('body').$type<Record<string, unknown> | null>(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.projectId, t.runId, t.sequence] }),
    uniqueIndex('uq_llm_instructions_request').on(t.tenantId, t.projectId, t.runId, t.requestKey),
  ],
);
