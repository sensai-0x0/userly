import {
  type LoopLayer,
  type MetacognitiveObservation,
  MetacognitiveObservationSchema,
} from '../contracts.ts';
import type { ObservationPort, ScopeFilter, SqlQueryExecutor } from '../ports.ts';

export interface PostgresObservationAdapterConfig {
  executor: SqlQueryExecutor;
  tableName?: string;
}

const SAFE_TABLE_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Configurable PostgreSQL adapter for the `Metacognitive_observations` table.
 * Accepts any driver-agnostic `SqlQueryExecutor` (e.g. pg Pool, postgres.js, Bun.sql).
 */
export function createPostgresObservationAdapter(
  config: PostgresObservationAdapterConfig,
): ObservationPort {
  const table = config.tableName ?? 'Metacognitive_observations';
  if (!SAFE_TABLE_RE.test(table)) {
    throw new Error(`Unsafe SQL table identifier: ${table}`);
  }
  const quotedTable = `"${table}"`;

  return {
    async appendObservation(record: MetacognitiveObservation): Promise<void> {
      const parsed = MetacognitiveObservationSchema.parse(record);
      await config.executor.query(
        `INSERT INTO ${quotedTable} (
          id, schema_version, scope, session_id, epoch_id, layer, version,
          classification, severity, pathway_action, sunk_cost_risk,
          epistemic_status, evidence_digest, numeric_features, metadata, observed_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16)`,
        [
          parsed.id,
          parsed.schemaVersion,
          parsed.scope,
          parsed.sessionId,
          parsed.epochId,
          parsed.layer,
          parsed.version,
          parsed.classification,
          parsed.severity,
          parsed.pathwayAction,
          parsed.sunkCostRisk,
          parsed.epistemicStatus,
          parsed.evidenceDigest,
          JSON.stringify(parsed.numericFeatures),
          JSON.stringify(parsed.metadata),
          parsed.observedAt,
        ],
      );
    },

    async queryObservations(
      filter: ScopeFilter & { layer?: LoopLayer },
    ): Promise<MetacognitiveObservation[]> {
      const clauses = ['scope = $1'];
      const params: unknown[] = [filter.scope];

      if (filter.epochId) {
        params.push(filter.epochId);
        clauses.push(`epoch_id = $${params.length}`);
      }
      if (filter.sessionId) {
        params.push(filter.sessionId);
        clauses.push(`session_id = $${params.length}`);
      }
      if (filter.layer) {
        params.push(filter.layer);
        clauses.push(`layer = $${params.length}`);
      }

      const limitClause = filter.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : '';
      const sql = `SELECT id, schema_version, scope, session_id, epoch_id, layer, version,
        classification, severity, pathway_action, sunk_cost_risk,
        epistemic_status, evidence_digest, numeric_features, metadata, observed_at
        FROM ${quotedTable}
        WHERE ${clauses.join(' AND ')}
        ORDER BY observed_at ASC${limitClause}`;

      const { rows } = await config.executor.query<Record<string, unknown>>(sql, params);
      return rows.map((r) =>
        MetacognitiveObservationSchema.parse({
          id: r.id,
          schemaVersion: r.schema_version,
          scope: r.scope,
          sessionId: r.session_id,
          epochId: r.epoch_id,
          layer: r.layer,
          version: Number(r.version),
          classification: r.classification ?? null,
          severity: r.severity ?? null,
          pathwayAction: r.pathway_action ?? null,
          sunkCostRisk: r.sunk_cost_risk == null ? null : Number(r.sunk_cost_risk),
          epistemicStatus: r.epistemic_status,
          evidenceDigest: r.evidence_digest,
          numericFeatures:
            typeof r.numeric_features === 'string'
              ? JSON.parse(r.numeric_features)
              : (r.numeric_features ?? {}),
          metadata:
            typeof r.metadata === 'string' ? JSON.parse(r.metadata) : (r.metadata ?? {}),
          observedAt:
            r.observed_at instanceof Date ? r.observed_at.toISOString() : String(r.observed_at),
        }),
      );
    },
  };
}
