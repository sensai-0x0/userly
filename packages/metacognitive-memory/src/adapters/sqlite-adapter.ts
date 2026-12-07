import { Database } from 'bun:sqlite';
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
import type { MemoryAdapterBundle, ScopeFilter } from '../ports.ts';

export interface SqliteAdapterOptions {
  /** File path or ':memory:' for ephemeral/test databases. */
  filename?: string;
  maxSessionCheckpoints?: number;
}

const SQLITE_DDL = `
CREATE TABLE IF NOT EXISTS metacognitive_inner_events (
  id TEXT PRIMARY KEY,
  schema_version TEXT NOT NULL,
  scope TEXT NOT NULL,
  session_id TEXT NOT NULL,
  epoch_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  tags TEXT NOT NULL,
  summary TEXT NOT NULL,
  evidence_digest TEXT NOT NULL,
  sunk_cost TEXT NOT NULL,
  classification TEXT NOT NULL,
  severity TEXT NOT NULL,
  sunk_cost_risk REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS metacognitive_session_checkpoints (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL,
  schema_version TEXT NOT NULL,
  scope TEXT NOT NULL,
  session_id TEXT NOT NULL,
  epoch_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  active_pathway TEXT NOT NULL,
  phase TEXT NOT NULL,
  event_ids TEXT NOT NULL,
  checkpoint_summary TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NULL
);

CREATE TABLE IF NOT EXISTS metacognitive_outer_themes (
  id TEXT NOT NULL,
  version INTEGER NOT NULL,
  schema_version TEXT NOT NULL,
  scope TEXT NOT NULL,
  theme_key TEXT NOT NULL,
  interpretation TEXT NOT NULL,
  status TEXT NOT NULL,
  supporting_refs TEXT NOT NULL,
  counterevidence_refs TEXT NOT NULL,
  supersedes_id TEXT NULL,
  epoch_ids TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS "Metacognitive_observations" (
  id TEXT PRIMARY KEY,
  schema_version TEXT NOT NULL,
  scope TEXT NOT NULL,
  session_id TEXT NOT NULL,
  epoch_id TEXT NOT NULL,
  layer TEXT NOT NULL,
  version INTEGER NOT NULL,
  classification TEXT NULL,
  severity TEXT NULL,
  pathway_action TEXT NULL,
  sunk_cost_risk REAL NULL,
  epistemic_status TEXT NOT NULL,
  evidence_digest TEXT NOT NULL,
  numeric_features TEXT NOT NULL,
  metadata TEXT NOT NULL,
  observed_at TEXT NOT NULL
);
`;

/**
 * Local SQLite adapter implementing all 4 repository ports using Bun's built-in SQLite.
 * Mirrors the PostgreSQL schema (`Metacognitive_observations` + 3-loop tables).
 */
export function createSqliteAdapter(
  options: SqliteAdapterOptions = {},
): MemoryAdapterBundle & { close(): void } {
  const db = new Database(options.filename ?? ':memory:');
  const maxSessionCheckpoints = options.maxSessionCheckpoints ?? 100;
  db.exec(SQLITE_DDL);

  return {
    close() {
      db.close();
    },

    inner: {
      async appendEvent(record: InnerEventRecord) {
        const p = InnerEventRecordSchema.parse(record);
        try {
          db.query(
            `INSERT INTO metacognitive_inner_events
             (id, schema_version, scope, session_id, epoch_id, occurred_at, tags, summary, evidence_digest, sunk_cost, classification, severity, sunk_cost_risk)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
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
          );
        } catch (err) {
          throw new Error(`Append-only violation: inner event ${p.id} already exists`, {
            cause: err,
          });
        }
      },

      async listEvents(filter: ScopeFilter) {
        const clauses = ['scope = ?'];
        const params: (string | number)[] = [filter.scope];
        if (filter.epochId) {
          clauses.push('epoch_id = ?');
          params.push(filter.epochId);
        }
        if (filter.sessionId) {
          clauses.push('session_id = ?');
          params.push(filter.sessionId);
        }
        const rows = db
          .query<Record<string, unknown>, (string | number)[]>(
            `SELECT * FROM metacognitive_inner_events WHERE ${clauses.join(' AND ')} ORDER BY rowid ASC`,
          )
          .all(...params);
        const mapped = rows.map((r) =>
          InnerEventRecordSchema.parse({
            id: r.id,
            schemaVersion: r.schema_version,
            scope: r.scope,
            sessionId: r.session_id,
            epochId: r.epoch_id,
            occurredAt: r.occurred_at,
            tags: JSON.parse(String(r.tags)),
            summary: r.summary,
            evidenceDigest: r.evidence_digest,
            sunkCost: JSON.parse(String(r.sunk_cost)),
            layer: 'inner',
            classification: r.classification,
            severity: r.severity,
            sunkCostRisk: Number(r.sunk_cost_risk),
          }),
        );
        return filter.limit ? mapped.slice(-filter.limit) : mapped;
      },
    },

    middle: {
      async putCheckpoint(record: SessionMemoryRecord) {
        const p = SessionMemoryRecordSchema.parse(record);
        db.query(
          `INSERT INTO metacognitive_session_checkpoints
           (id, schema_version, scope, session_id, epoch_id, version, active_pathway, phase, event_ids, checkpoint_summary, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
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
        );

        const countRow = db
          .query<{ c: number }, [string, string]>(
            `SELECT COUNT(*) AS c FROM metacognitive_session_checkpoints WHERE scope = ? AND session_id = ?`,
          )
          .get(p.scope, p.sessionId);
        if ((countRow?.c ?? 0) > maxSessionCheckpoints) {
          const excess = (countRow?.c ?? 0) - maxSessionCheckpoints;
          db.query(
            `DELETE FROM metacognitive_session_checkpoints WHERE seq IN (
               SELECT seq FROM metacognitive_session_checkpoints
               WHERE scope = ? AND session_id = ?
               ORDER BY seq ASC LIMIT ?
             )`,
          ).run(p.scope, p.sessionId, excess);
        }
      },

      async getLatestCheckpoint(scope: string, sessionId: string) {
        const r = db
          .query<Record<string, unknown>, [string, string]>(
            `SELECT * FROM metacognitive_session_checkpoints
             WHERE scope = ? AND session_id = ? ORDER BY seq DESC LIMIT 1`,
          )
          .get(scope, sessionId);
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
          eventIds: JSON.parse(String(r.event_ids)),
          checkpointSummary: r.checkpoint_summary,
          createdAt: r.created_at,
          expiresAt: r.expires_at ?? null,
        });
      },

      async listCheckpoints(filter: ScopeFilter) {
        const clauses = ['scope = ?'];
        const params: (string | number)[] = [filter.scope];
        if (filter.epochId) {
          clauses.push('epoch_id = ?');
          params.push(filter.epochId);
        }
        if (filter.sessionId) {
          clauses.push('session_id = ?');
          params.push(filter.sessionId);
        }
        const rows = db
          .query<Record<string, unknown>, (string | number)[]>(
            `SELECT * FROM metacognitive_session_checkpoints WHERE ${clauses.join(' AND ')} ORDER BY seq ASC`,
          )
          .all(...params);
        const mapped = rows.map((r) =>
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
            eventIds: JSON.parse(String(r.event_ids)),
            checkpointSummary: r.checkpoint_summary,
            createdAt: r.created_at,
            expiresAt: r.expires_at ?? null,
          }),
        );
        return filter.limit ? mapped.slice(-filter.limit) : mapped;
      },

      async pruneExpired(nowIso: string) {
        const res = db
          .query(
            `DELETE FROM metacognitive_session_checkpoints WHERE expires_at IS NOT NULL AND expires_at <= ?`,
          )
          .run(nowIso);
        return res.changes;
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
        try {
          db.query(
            `INSERT INTO metacognitive_outer_themes
             (id, version, schema_version, scope, theme_key, interpretation, status, supporting_refs, counterevidence_refs, supersedes_id, epoch_ids, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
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
          );
        } catch (err) {
          throw new Error(
            `Append-only violation: outer theme ${p.id}@v${p.version} already exists`,
            { cause: err },
          );
        }
      },

      async listThemes(scope: string, themeKey?: string) {
        const rows = themeKey
          ? db
              .query<Record<string, unknown>, [string, string]>(
                `SELECT * FROM metacognitive_outer_themes WHERE scope = ? AND theme_key = ? ORDER BY rowid ASC`,
              )
              .all(scope, themeKey)
          : db
              .query<Record<string, unknown>, [string]>(
                `SELECT * FROM metacognitive_outer_themes WHERE scope = ? ORDER BY rowid ASC`,
              )
              .all(scope);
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
            supportingRefs: JSON.parse(String(r.supporting_refs)),
            counterevidenceRefs: JSON.parse(String(r.counterevidence_refs)),
            supersedesId: r.supersedes_id ?? null,
            epochIds: JSON.parse(String(r.epoch_ids)),
            createdAt: r.created_at,
          }),
        );
      },
    },

    observations: {
      async appendObservation(record: MetacognitiveObservation) {
        const p = MetacognitiveObservationSchema.parse(record);
        try {
          db.query(
            `INSERT INTO "Metacognitive_observations"
             (id, schema_version, scope, session_id, epoch_id, layer, version, classification, severity, pathway_action, sunk_cost_risk, epistemic_status, evidence_digest, numeric_features, metadata, observed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            p.id,
            p.schemaVersion,
            p.scope,
            p.sessionId,
            p.epochId,
            p.layer,
            p.version,
            p.classification,
            p.severity,
            p.pathwayAction,
            p.sunkCostRisk,
            p.epistemicStatus,
            p.evidenceDigest,
            JSON.stringify(p.numericFeatures),
            JSON.stringify(p.metadata),
            p.observedAt,
          );
        } catch (err) {
          throw new Error(`Append-only violation: observation ${p.id} already exists`, {
            cause: err,
          });
        }
      },

      async queryObservations(filter: ScopeFilter & { layer?: LoopLayer }) {
        const clauses = ['scope = ?'];
        const params: (string | number)[] = [filter.scope];
        if (filter.epochId) {
          clauses.push('epoch_id = ?');
          params.push(filter.epochId);
        }
        if (filter.sessionId) {
          clauses.push('session_id = ?');
          params.push(filter.sessionId);
        }
        if (filter.layer) {
          clauses.push('layer = ?');
          params.push(filter.layer);
        }
        const rows = db
          .query<Record<string, unknown>, (string | number)[]>(
            `SELECT * FROM "Metacognitive_observations" WHERE ${clauses.join(' AND ')} ORDER BY observed_at ASC, rowid ASC`,
          )
          .all(...params);
        const mapped = rows.map((r) =>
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
            numericFeatures: JSON.parse(String(r.numeric_features)),
            metadata: JSON.parse(String(r.metadata)),
            observedAt: r.observed_at,
          }),
        );
        return filter.limit ? mapped.slice(-filter.limit) : mapped;
      },
    },
  };
}
