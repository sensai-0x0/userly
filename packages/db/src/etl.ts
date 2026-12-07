import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { createDb, type DbConnection } from './client.ts';
import { etlRuns } from './schema/analytics.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ANALYTICS_SQL_PATH = resolve(__dirname, '../sql/001_analytics_views.sql');

const MATERIALIZED_VIEWS = [
  'analytics.mv_llm_daily_usage',
  'analytics.mv_stage_throughput',
  'analytics.mv_metacognitive_epoch_features',
] as const;

export interface EtlSyncResult {
  readonly runId: number;
  readonly viewsRefreshed: readonly string[];
  readonly durationMs: number;
}

/**
 * Apply analytical view definitions and refresh all Gold materialized views,
 * recording an execution audit entry in `analytics.etl_runs`.
 */
export async function syncAnalyticsViews(conn: DbConnection): Promise<EtlSyncResult> {
  const startedAt = Date.now();
  const [inserted] = await conn.db
    .insert(etlRuns)
    .values({
      pipeline: 'analytics_views_sync',
      status: 'running',
      metadata: { views: [...MATERIALIZED_VIEWS] },
    })
    .returning({ id: etlRuns.id });

  try {
    const ddl = readFileSync(ANALYTICS_SQL_PATH, 'utf8');
    await conn.sql.unsafe(ddl);

    for (const view of MATERIALIZED_VIEWS) {
      await conn.sql.unsafe(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view}`);
    }

    const durationMs = Date.now() - startedAt;
    await conn.db
      .update(etlRuns)
      .set({
        status: 'succeeded',
        finishedAt: new Date(),
        durationMs,
        watermark: new Date().toISOString(),
      })
      .where(eq(etlRuns.id, inserted.id));

    return {
      runId: inserted.id,
      viewsRefreshed: MATERIALIZED_VIEWS,
      durationMs,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : String(error);
    await conn.db
      .update(etlRuns)
      .set({
        status: 'failed',
        finishedAt: new Date(),
        durationMs,
        error: message,
      })
      .where(eq(etlRuns.id, inserted.id));
    throw error;
  }
}

if (import.meta.main) {
  const conn = createDb();
  try {
    const result = await syncAnalyticsViews(conn);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  } finally {
    await conn.close();
  }
}
