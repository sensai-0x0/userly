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
 * Authoritative Workflow Core schema (server/store.ts, server/sqlite-store.ts).
 * Owns projects, atomic CAS journal transitions, and redacted deny audit log.
 */
export const workflowSchema = pgSchema('workflow');

export const projects = workflowSchema.table('projects', {
  id: text('id').primaryKey(),
  revision: integer('revision').notNull(),
  mode: text('mode').notNull().default('fixture'), // 'fixture' | 'research'
  body: jsonb('body').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const journal = workflowSchema.table(
  'journal',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'restrict' }),
    revision: integer('revision').notNull(),
    key: text('key').notNull(),
    body: jsonb('body').$type<Record<string, unknown>>().notNull(),
    committedAt: timestamp('committed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.revision] }),
    uniqueIndex('uq_workflow_journal_project_key').on(t.projectId, t.key),
  ],
);

export const audit = workflowSchema.table(
  'audit',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    projectId: text('project_id').notNull(),
    actor: text('actor').notNull(),
    phase: text('phase').notNull(),
    action: text('action').notNull(),
    status: text('status').notNull(), // 'HOLD' | 'BLOCK'
    code: text('code').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('idx_workflow_audit_project').on(t.projectId, t.id)],
);
