import {
  bigserial,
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
 * Documentation Lifecycle / Studio schema (ADR 0003, server/stage-store.ts).
 * Kept outside the research project body; documents and context are append-only.
 */
export const studioSchema = pgSchema('studio');

export const stageExecutions = studioSchema.table(
  'stage_executions',
  {
    projectId: text('project_id').notNull(),
    stage: text('stage').notNull(),
    revision: integer('revision').notNull(),
    state: text('state').notNull(), // 'INACTIVE' | 'ACTIVE' | 'FINISHED' | 'ERROR'
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.stage] })],
);

export const stageRecords = studioSchema.table(
  'stage_records',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    projectId: text('project_id').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_studio_stage_records_project').on(t.projectId, t.id)],
);

export const stageRuns = studioSchema.table(
  'stage_runs',
  {
    seq: bigserial('seq', { mode: 'number' }).primaryKey(),
    runId: text('run_id').notNull(),
    projectId: text('project_id').notNull(),
    stage: text('stage').notNull(),
    status: text('status').notNull(), // 'running' | 'waiting' | 'finished' | 'cancelled' | 'failed'
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_studio_stage_runs_run_id').on(t.runId),
    index('idx_studio_stage_runs_project').on(t.projectId, t.seq),
    index('idx_studio_stage_runs_status').on(t.status),
  ],
);

export const stageDocuments = studioSchema.table(
  'stage_documents',
  {
    projectId: text('project_id').notNull(),
    stage: text('stage').notNull(),
    revision: integer('revision').notNull(),
    reason: text('reason').notNull().default('generated'),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.stage, t.revision] })],
);

export const stageContext = studioSchema.table(
  'stage_context',
  {
    projectId: text('project_id').notNull(),
    key: text('key').notNull(),
    version: integer('version').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.key, t.version] })],
);

export const stageApprovals = studioSchema.table(
  'stage_approvals',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    projectId: text('project_id').notNull(),
    stage: text('stage').notNull(),
    revision: integer('revision').notNull(),
    actor: text('actor').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('idx_studio_stage_approvals_lookup').on(t.projectId, t.stage, t.id)],
);

export const stageCommands = studioSchema.table(
  'stage_commands',
  {
    projectId: text('project_id').notNull(),
    key: text('key').notNull(),
    actor: text('actor').notNull(),
    digest: text('digest').notNull(),
    response: jsonb('response').$type<unknown>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.key] })],
);
