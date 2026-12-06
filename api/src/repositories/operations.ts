// Operational records: provider resource mappings, idempotency keys, webhook inbox, audit log
// and cached integration health.
import type { Db } from '../db/database.ts';
import type { ProviderId } from '../schemas/common.ts';

export interface ResourceRecord {
  readonly id: string;
  readonly project_id: string;
  readonly provider: ProviderId;
  readonly kind: string;
  readonly external_id: string | null;
  readonly participant_id: string | null;
  readonly job_id: string | null;
  readonly created_at: string;
}

export interface IdempotencyRecord {
  readonly scope: string;
  readonly key: string;
  readonly request_hash: string;
  readonly status: number | null;
  readonly response_body: string | null;
  readonly response_headers: string | null;
  readonly created_at: string;
  readonly expires_at: string;
}

export interface WebhookEventRecord {
  readonly id: string;
  readonly provider: ProviderId;
  readonly dedupe_key: string;
  readonly event_type: string | null;
  readonly external_id: string | null;
  readonly project_id: string | null;
  readonly payload: string;
  readonly status: 'received' | 'processed' | 'unmatched' | 'failed';
  readonly received_at: string;
  readonly processed_at: string | null;
}

export interface AuditRecord {
  readonly id: string;
  readonly action: string;
  readonly actor_id: string;
  readonly project_id: string | null;
  readonly target_id: string | null;
  readonly timestamp: string;
  readonly trace_id: string | null;
}

export interface OperationsRepository {
  createResource(record: ResourceRecord): ResourceRecord;
  findResourceByExternal(provider: ProviderId, externalId: string): ResourceRecord | null;
  findResource(projectId: string, id: string): ResourceRecord | null;
  listParticipantResources(projectId: string, participantId: string): readonly ResourceRecord[];

  /** Reserve a key. Returns the existing record if the key is already taken. */
  reserveIdempotency(record: IdempotencyRecord): { readonly reserved: boolean; readonly existing: IdempotencyRecord | null };
  completeIdempotency(scope: string, key: string, status: number, body: string, headers: string): void;
  releaseIdempotency(scope: string, key: string): void;
  purgeExpiredIdempotency(now: string): number;

  insertWebhookEvent(record: WebhookEventRecord): { readonly inserted: boolean; readonly event: WebhookEventRecord };
  findWebhookEvent(id: string): WebhookEventRecord | null;
  markWebhookEvent(id: string, status: WebhookEventRecord['status'], projectId: string | null, at: string): void;

  audit(record: AuditRecord): void;
  listAudit(cursor: { t: string; i: string } | null, limit: number): readonly AuditRecord[];

  setIntegrationStatus(provider: ProviderId, status: string, at: string): void;
  integrationStatuses(): ReadonlyMap<ProviderId, string>;
}

export function createOperationsRepository(db: Db): OperationsRepository {
  const insertResource = db.query(
    `INSERT INTO resources (id, project_id, provider, kind, external_id, participant_id, job_id, created_at)
     VALUES ($id, $project_id, $provider, $kind, $external_id, $participant_id, $job_id, $created_at)`,
  );
  const reserve = db.query(
    `INSERT INTO idempotency_keys (scope, key, request_hash, status, response_body, response_headers, created_at, expires_at)
     VALUES ($scope, $key, $request_hash, NULL, NULL, NULL, $created_at, $expires_at)
     ON CONFLICT(scope, key) DO NOTHING`,
  );
  const idemByKey = db.query<IdempotencyRecord, [string, string]>('SELECT * FROM idempotency_keys WHERE scope = ? AND key = ?');
  const insertEvent = db.query(
    `INSERT INTO webhook_events (id, provider, dedupe_key, event_type, external_id, project_id, payload, status, received_at, processed_at)
     VALUES ($id, $provider, $dedupe_key, $event_type, $external_id, $project_id, $payload, $status, $received_at, $processed_at)
     ON CONFLICT(provider, dedupe_key) DO NOTHING`,
  );
  const eventByDedupe = db.query<WebhookEventRecord, [string, string]>(
    'SELECT * FROM webhook_events WHERE provider = ? AND dedupe_key = ?',
  );
  const insertAudit = db.query(
    `INSERT INTO audit_events (id, action, actor_id, project_id, target_id, timestamp, trace_id)
     VALUES ($id, $action, $actor_id, $project_id, $target_id, $timestamp, $trace_id)`,
  );

  return {
    createResource(record) {
      insertResource.run({ ...record });
      return record;
    },
    findResourceByExternal: (provider, externalId) =>
      db
        .query<ResourceRecord, [string, string]>(
          'SELECT * FROM resources WHERE provider = ? AND external_id = ? ORDER BY created_at DESC LIMIT 1',
        )
        .get(provider, externalId) ?? null,
    findResource: (projectId, id) =>
      db.query<ResourceRecord, [string, string]>('SELECT * FROM resources WHERE project_id = ? AND id = ?').get(projectId, id) ??
      null,
    listParticipantResources: (projectId, participantId) =>
      db
        .query<ResourceRecord, [string, string]>('SELECT * FROM resources WHERE project_id = ? AND participant_id = ?')
        .all(projectId, participantId),

    reserveIdempotency(record) {
      const { status: _s, response_body: _b, response_headers: _h, ...values } = record;
      const outcome = reserve.run(values);
      return outcome.changes === 1
        ? { reserved: true, existing: null }
        : { reserved: false, existing: idemByKey.get(record.scope, record.key) ?? null };
    },
    completeIdempotency(scope, key, status, body, headers) {
      db.query('UPDATE idempotency_keys SET status = ?, response_body = ?, response_headers = ? WHERE scope = ? AND key = ?').run(
        status,
        body,
        headers,
        scope,
        key,
      );
    },
    releaseIdempotency(scope, key) {
      db.query('DELETE FROM idempotency_keys WHERE scope = ? AND key = ? AND status IS NULL').run(scope, key);
    },
    purgeExpiredIdempotency: (now) => db.query('DELETE FROM idempotency_keys WHERE expires_at < ?').run(now).changes,

    insertWebhookEvent(record) {
      const outcome = insertEvent.run({ ...record });
      const event = eventByDedupe.get(record.provider, record.dedupe_key) ?? record;
      return { inserted: outcome.changes === 1, event };
    },
    findWebhookEvent: (id) =>
      db.query<WebhookEventRecord, [string]>('SELECT * FROM webhook_events WHERE id = ?').get(id) ?? null,
    markWebhookEvent(id, status, projectId, at) {
      db.query('UPDATE webhook_events SET status = ?, project_id = COALESCE(?, project_id), processed_at = ? WHERE id = ?').run(
        status,
        projectId,
        at,
        id,
      );
    },

    audit(record) {
      insertAudit.run({ ...record });
    },
    listAudit(cursor, limit) {
      return cursor
        ? db
            .query<AuditRecord, [string, string, string, number]>(
              `SELECT * FROM audit_events WHERE timestamp < ? OR (timestamp = ? AND id < ?)
               ORDER BY timestamp DESC, id DESC LIMIT ?`,
            )
            .all(cursor.t, cursor.t, cursor.i, limit + 1)
        : db
            .query<AuditRecord, [number]>('SELECT * FROM audit_events ORDER BY timestamp DESC, id DESC LIMIT ?')
            .all(limit + 1);
    },

    setIntegrationStatus(provider, status, at) {
      db.query(
        `INSERT INTO integration_status (provider, status, checked_at) VALUES (?, ?, ?)
         ON CONFLICT(provider) DO UPDATE SET status = excluded.status, checked_at = excluded.checked_at`,
      ).run(provider, status, at);
    },
    integrationStatuses() {
      const rows = db.query<{ provider: ProviderId; status: string }, []>('SELECT provider, status FROM integration_status').all();
      return new Map(rows.map((row) => [row.provider, row.status]));
    },
  };
}
