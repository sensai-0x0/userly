import { desc } from 'drizzle-orm';
import type { DbConnection } from '../client.ts';
import { etlRuns } from '../schema/analytics.ts';

export interface DailyLlmUsageRow {
  readonly tenant_id: string;
  readonly project_id: string;
  readonly day: string;
  readonly total_attempts: number;
  readonly succeeded_attempts: number;
  readonly failed_attempts: number;
  readonly cancelled_attempts: number;
  readonly unknown_attempts: number;
  readonly billed_micro_usd: string;
  readonly held_micro_usd: string;
}

export interface StageThroughputRow {
  readonly project_id: string;
  readonly stage: string;
  readonly current_state: string;
  readonly current_revision: number;
  readonly total_runs: number;
  readonly finished_runs: number;
  readonly failed_runs: number;
  readonly document_revisions: number;
  readonly approvals: number;
}

export interface MetacognitiveEpochFeatureRow {
  readonly scope: string;
  readonly epoch_id: string;
  readonly sample_size: number;
  readonly sufficiency_status: 'sufficient' | 'unknown';
  readonly concerning_rate: number | null;
  readonly interesting_rate: number | null;
  readonly pivot_rate: number | null;
  readonly mean_sunk_cost_risk: number | null;
  readonly challenged_count: number;
  readonly first_observed_at: Date;
  readonly last_observed_at: Date;
}

export interface ProjectActivityRow {
  readonly project_id: string;
  readonly mode: string;
  readonly revision: number;
  readonly journal_entries: number;
  readonly denied_attempts: number;
  readonly stages_initialized: number;
}

export interface QuarantineSummaryRow {
  readonly tenant_id: string;
  readonly source_system: string;
  readonly disposition: string;
  readonly reason_code: string;
  readonly record_count: number;
  readonly latest_at: Date;
}

/**
 * Typed read-only reader for the Gold `analytics` schema (strictly PII-free).
 */
export class DrizzleAnalyticsReader {
  readonly #conn: DbConnection;

  constructor(conn: DbConnection) {
    this.#conn = conn;
  }

  async getDailyLlmUsage(tenantId: string, projectId?: string): Promise<DailyLlmUsageRow[]> {
    if (projectId) {
      return this.#conn.sql<DailyLlmUsageRow[]>`
        SELECT * FROM analytics.mv_llm_daily_usage
        WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
        ORDER BY day DESC
      `;
    }
    return this.#conn.sql<DailyLlmUsageRow[]>`
      SELECT * FROM analytics.mv_llm_daily_usage
      WHERE tenant_id = ${tenantId}
      ORDER BY day DESC, project_id ASC
    `;
  }

  async getStageThroughput(projectId: string): Promise<StageThroughputRow[]> {
    return this.#conn.sql<StageThroughputRow[]>`
      SELECT * FROM analytics.mv_stage_throughput
      WHERE project_id = ${projectId}
      ORDER BY stage ASC
    `;
  }

  async getMetacognitiveEpochFeatures(scope: string): Promise<MetacognitiveEpochFeatureRow[]> {
    return this.#conn.sql<MetacognitiveEpochFeatureRow[]>`
      SELECT * FROM analytics.mv_metacognitive_epoch_features
      WHERE scope = ${scope}
      ORDER BY last_observed_at DESC
    `;
  }

  async getProjectActivity(projectId?: string): Promise<ProjectActivityRow[]> {
    if (projectId) {
      return this.#conn.sql<ProjectActivityRow[]>`
        SELECT project_id, mode, revision, journal_entries, denied_attempts, stages_initialized
        FROM analytics.v_project_activity
        WHERE project_id = ${projectId}
      `;
    }
    return this.#conn.sql<ProjectActivityRow[]>`
      SELECT project_id, mode, revision, journal_entries, denied_attempts, stages_initialized
      FROM analytics.v_project_activity
      ORDER BY updated_at DESC
    `;
  }

  async getQuarantineSummary(tenantId: string): Promise<QuarantineSummaryRow[]> {
    return this.#conn.sql<QuarantineSummaryRow[]>`
      SELECT * FROM analytics.v_quarantine_summary
      WHERE tenant_id = ${tenantId}
      ORDER BY latest_at DESC
    `;
  }

  async getRecentEtlRuns(limit = 20) {
    return this.#conn.db
      .select()
      .from(etlRuns)
      .orderBy(desc(etlRuns.startedAt))
      .limit(Math.min(Math.max(limit, 1), 100));
  }
}
