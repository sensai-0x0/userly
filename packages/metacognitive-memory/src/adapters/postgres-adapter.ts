import {
  type InnerEventRecord,
  InnerEventRecordSchema,
  type LoopLayer,
  type MetacognitiveObservation,
  MetacognitiveObservationSchema,
  type OuterThemeRecord,
  OuterThemeRecordSchema,
  type SessionMemoryRecord,
  SessionMemoryRecordSchema,
} from '../contracts.ts';
import type {
  MemoryAdapterBundle,
  ObservationPort,
  ScopeFilter,
  SqlQueryExecutor,
} from '../ports.ts';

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

function asJson<T>(val: unknown, fallback: T): T {
  if (typeof val === 'string') return JSON.parse(val) as T;
  return (val ?? fallback) as T;
}

function asIso(val: unknown): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

/**
 * Full configurable PostgreSQL adapter bundle covering all 3 loops + `Metacognitive_observations`.
 * Requires migrations 001–003 applied to the target PostgreSQL database.
 */
export function createPostgresAdapterBundle(
  config: PostgresObservationAdapterConfig,
): MemoryAdapterBundle {
  const observations = createPostgresObservationAdapter(config);
  const exec = config.executor;

  return {
    observations,

    inner: {
      async appendEvent(record: InnerEventRecord) {
        const p = InnerEventRecordSchema.parse(record);
        await exec.query(
          `INSERT INTO metacognitive_inner_events (
            id, schema_version, scope, session_id, epoch_id, occurred_at,
            tags, summary, evidence_digest, sunk_cost, classification, severity, sunk_cost_risk
          ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10::jsonb,$11,$12,$13)`,
          [
            p.id,
            p.schemaVersion,
            p.scope,
            p.sessionId,
            p.epochId,
            p.occurredAt,
            JSON.stringify(p.tags),
            p.summary,
            p.evidenceDigest,
            JSON.stringify(p.sunkCost),
            p.classification,
            p.severity,
            p.sunkCostRisk,
          ],
        );
      },

      async listEvents(filter: ScopeFilter) {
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
        const limit = filter.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : '';
        const { rows } = await exec.query<Record<string, unknown>>(
          `SELECT * FROM metacognitive_inner_events WHERE ${clauses.join(' AND ')} ORDER BY occurred_at ASC${limit}`,
          params,
        );
        return rows.map((r) =>
          InnerEventRecordSchema.parse({
            id: r.id,
            schemaVersion: r.schema_version,
            scope: r.scope,
            sessionId: r.session_id,
            epochId: r.epoch_id,
            occurredAt: asIso(r.occurred_at),
            tags: asJson<string[]>(r.tags, []),
            summary: r.summary,
            evidenceDigest: r.evidence_digest,
            sunkCost: asJson(r.sunk_cost, {}),
            layer: 'inner',
            classification: r.classification,
            severity: r.severity,
            sunkCostRisk: Number(r.sunk_cost_risk),
          }),
        );
      },
    },

    middle: {
      async putCheckpoint(record: SessionMemoryRecord) {
        const p = SessionMemoryRecordSchema.parse(record);
        await exec.query(
          `INSERT INTO metacognitive_session_checkpoints (
            id, schema_version, scope, session_id, epoch_id, version,
            active_pathway, phase, event_ids, checkpoint_summary, created_at, expires_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12)`,
          [
            p.id,
            p.schemaVersion,
            p.scope,
            p.sessionId,
            p.epochId,
            p.version,
            p.activePathway,
            p.phase,
            JSON.stringify(p.eventIds),
            p.checkpointSummary,
            p.createdAt,
            p.expiresAt,
          ],
        );
      },

      async getLatestCheckpoint(scope: string, sessionId: string) {
        const { rows } = await exec.query<Record<string, unknown>>(
          `SELECT * FROM metacognitive_session_checkpoints
           WHERE scope = $1 AND session_id = $2 ORDER BY created_at DESC LIMIT 1`,
          [scope, sessionId],
        );
        const r = rows[0];
        if (!r) return null;
        return SessionMemoryRecordSchema.parse({
          schemaVersion: r.schema_version,
          id: r.id,
          scope: r.scope,
          sessionId: r.session_id,
          epochId: r.epoch_id,
          layer: 'middle',
          version: Number(r.version),
          activePathway: r.active_pathway,
          phase: r.phase,
          eventIds: asJson<string[]>(r.event_ids, []),
          checkpointSummary: r.checkpoint_summary,
          createdAt: asIso(r.created_at),
          expiresAt: r.expires_at == null ? null : asIso(r.expires_at),
        });
      },

      async listCheckpoints(filter: ScopeFilter) {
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
        const limit = filter.limit ? ` LIMIT ${Math.max(1, Math.floor(filter.limit))}` : '';
        const { rows } = await exec.query<Record<string, unknown>>(
          `SELECT * FROM metacognitive_session_checkpoints WHERE ${clauses.join(' AND ')} ORDER BY created_at ASC${limit}`,
          params,
        );
        return rows.map((r) =>
          SessionMemoryRecordSchema.parse({
            schemaVersion: r.schema_version,
            id: r.id,
            scope: r.scope,
            sessionId: r.session_id,
            epochId: r.epoch_id,
            layer: 'middle',
            version: Number(r.version),
            activePathway: r.active_pathway,
            phase: r.phase,
            eventIds: asJson<string[]>(r.event_ids, []),
            checkpointSummary: r.checkpoint_summary,
            createdAt: asIso(r.created_at),
            expiresAt: r.expires_at == null ? null : asIso(r.expires_at),
          }),
        );
      },

      async pruneExpired(nowIso: string) {
        const { rows } = await exec.query<{ count: number }>(
          `WITH deleted AS (
             DELETE FROM metacognitive_session_checkpoints
             WHERE expires_at IS NOT NULL AND expires_at <= $1
             RETURNING 1
           ) SELECT COUNT(*)::INT AS count FROM deleted`,
          [nowIso],
        );
        return Number(rows[0]?.count ?? 0);
      },
    },

    outer: {
      async appendTheme(record: OuterThemeRecord) {
        const p = OuterThemeRecordSchema.parse(record);
        if (p.status === 'validated') {
          throw new Error(
            'Epistemic boundary violation: outer loop cannot directly append validated themes',
          );
        }
        await exec.query(
          `INSERT INTO metacognitive_outer_themes (
            id, version, schema_version, scope, theme_key, interpretation, status,
            supporting_refs, counterevidence_refs, supersedes_id, epoch_ids, created_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11::jsonb,$12)`,
          [
            p.id,
            p.version,
            p.schemaVersion,
            p.scope,
            p.themeKey,
            p.interpretation,
            p.status,
            JSON.stringify(p.supportingRefs),
            JSON.stringify(p.counterevidenceRefs),
            p.supersedesId,
            JSON.stringify(p.epochIds),
            p.createdAt,
          ],
        );
      },

      async listThemes(scope: string, themeKey?: string) {
        const sql = themeKey
          ? `SELECT * FROM metacognitive_outer_themes WHERE scope = $1 AND theme_key = $2 ORDER BY created_at ASC`
          : `SELECT * FROM metacognitive_outer_themes WHERE scope = $1 ORDER BY created_at ASC`;
        const params = themeKey ? [scope, themeKey] : [scope];
        const { rows } = await exec.query<Record<string, unknown>>(sql, params);
        return rows.map((r) =>
          OuterThemeRecordSchema.parse({
            schemaVersion: r.schema_version,
            id: r.id,
            scope: r.scope,
            layer: 'outer',
            version: Number(r.version),
            themeKey: r.theme_key,
            interpretation: r.interpretation,
            status: r.status,
            supportingRefs: asJson<string[]>(r.supporting_refs, []),
            counterevidenceRefs: asJson<string[]>(r.counterevidence_refs, []),
            supersedesId: r.supersedes_id ?? null,
            epochIds: asJson<string[]>(r.epoch_ids, []),
            createdAt: asIso(r.created_at),
          }),
        );
      },
    },
  };
}
