import {
  bigserial,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

/**
 * Gold / Analytics ETL schema.
 * Holds ETL pipeline run watermarks and strictly non-PII analytical views/marts
 * (see packages/db/sql/001_analytics_views.sql).
 */
export const analyticsSchema = pgSchema('analytics');

export const etlRuns = analyticsSchema.table(
  'etl_runs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    pipeline: text('pipeline').notNull(),
    status: text('status').notNull(), // 'running' | 'succeeded' | 'failed'
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
    rowsProcessed: integer('rows_processed'),
    watermark: text('watermark'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    error: text('error'),
  },
  (t) => [index('idx_analytics_etl_runs_pipeline').on(t.pipeline, t.startedAt)],
);
