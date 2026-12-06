// SQLite adapters for operational records: provider resources, idempotency keys, the webhook
// inbox, the audit log of service-owned operations and cached integration health.
import type {
  AuditRecord, AuditRepository, IdempotencyRecord, IdempotencyRepository, IntegrationRepository, ResourceRecord,
  ResourceRepository, WebhookEventRecord, WebhookRepository,
} from '../ports.ts';
import type { ProviderId } from '../../schemas/common.ts';
import type { Run } from './research.ts';

export function sqliteResources(run: Run): ResourceRepository {
  return {
    create: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO resources (id, project_id, provider, kind, external_id, participant_id, job_id, created_at)
           VALUES ($id, $project_id, $provider, $kind, $external_id, $participant_id, $job_id, $created_at)`,
        ).run({ ...record });
        return record;
      }),
    findByExternal: (provider, externalId) =>
      run(
        (db) =>
          db
            .query<ResourceRecord, [string, string]>(
              'SELECT * FROM resources WHERE provider = ? AND external_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1',
            )
            .get(provider, externalId) ?? null,
      ),
    find: (projectId, id) =>
      run((db) => db.query<ResourceRecord, [string, string]>('SELECT * FROM resources WHERE project_id = ? AND id = ?').get(projectId, id) ?? null),
    listForParticipant: (projectId, participantId) =>
      run((db) =>
        db.query<ResourceRecord, [string, string]>('SELECT * FROM resources WHERE project_id = ? AND participant_id = ? ORDER BY created_at').all(projectId, participantId),
      ),
  };
}

export function sqliteIdempotency(run: Run): IdempotencyRepository {
  return {
    find: (scope, key) =>
      run((db) => db.query<IdempotencyRecord, [string, string]>('SELECT * FROM idempotency_keys WHERE scope = ? AND key = ?').get(scope, key) ?? null),
    reserve: (record) =>
      run((db) => {
        const { status: _s, response_body: _b, response_headers: _h, ...values } = record;
        const outcome = db
          .query(
            `INSERT INTO idempotency_keys (scope, key, request_hash, status, response_body, response_headers, created_at, expires_at)
             VALUES ($scope, $key, $request_hash, NULL, NULL, NULL, $created_at, $expires_at)
             ON CONFLICT(scope, key) DO NOTHING`,
          )
          .run(values);
        if (outcome.changes === 1) return { reserved: true, existing: null };
        const existing = db
          .query<IdempotencyRecord, [string, string]>('SELECT * FROM idempotency_keys WHERE scope = ? AND key = ?')
          .get(record.scope, record.key);
        return { reserved: false, existing: existing ?? null };
      }),
    complete: (scope, key, status, body, headers) =>
      run((db) => {
        db.query('UPDATE idempotency_keys SET status = ?, response_body = ?, response_headers = ? WHERE scope = ? AND key = ?').run(
          status,
          body,
          headers,
          scope,
          key,
        );
      }),
    purgeExpired: (now) => run((db) => db.query('DELETE FROM idempotency_keys WHERE expires_at < ?').run(now).changes),
  };
}

export function sqliteWebhooks(run: Run): WebhookRepository {
  return {
    insert: (record) =>
      run((db) => {
        const outcome = db
          .query(
            `INSERT INTO webhook_events (id, provider, dedupe_key, event_type, external_id, project_id, payload, status, received_at, processed_at)
             VALUES ($id, $provider, $dedupe_key, $event_type, $external_id, $project_id, $payload, $status, $received_at, $processed_at)
             ON CONFLICT(provider, dedupe_key) DO NOTHING`,
          )
          .run({ ...record });
        const event = db
          .query<WebhookEventRecord, [string, string]>('SELECT * FROM webhook_events WHERE provider = ? AND dedupe_key = ?')
          .get(record.provider, record.dedupe_key);
        return { inserted: outcome.changes === 1, event: event ?? record };
      }),
    findById: (id) => run((db) => db.query<WebhookEventRecord, [string]>('SELECT * FROM webhook_events WHERE id = ?').get(id) ?? null),
    mark: (id, status, projectId, at) =>
      run((db) => {
        db.query('UPDATE webhook_events SET status = ?, project_id = COALESCE(?, project_id), processed_at = ? WHERE id = ?').run(
          status,
          projectId,
          at,
          id,
        );
      }),
  };
}

export function sqliteAudit(run: Run): AuditRepository {
  return {
    append: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO audit_events (id, action, actor_id, project_id, target_id, timestamp, trace_id)
           VALUES ($id, $action, $actor_id, $project_id, $target_id, $timestamp, $trace_id)`,
        ).run({ ...record });
      }),
    list: (cursor, limit) =>
      run((db) =>
        cursor
          ? db
              .query<AuditRecord, [string, string, string, number]>(
                `SELECT * FROM audit_events WHERE timestamp < ? OR (timestamp = ? AND id < ?)
                 ORDER BY timestamp DESC, id DESC LIMIT ?`,
              )
              .all(cursor.t, cursor.t, cursor.i, limit + 1)
          : db.query<AuditRecord, [number]>('SELECT * FROM audit_events ORDER BY timestamp DESC, id DESC LIMIT ?').all(limit + 1),
      ),
  };
}

export function sqliteIntegrations(run: Run): IntegrationRepository {
  return {
    setStatus: (provider, status, at) =>
      run((db) => {
        db.query(
          `INSERT INTO integration_status (provider, status, checked_at) VALUES (?, ?, ?)
           ON CONFLICT(provider) DO UPDATE SET status = excluded.status, checked_at = excluded.checked_at`,
        ).run(provider, status, at);
      }),
    statuses: () =>
      run((db) => {
        const rows = db.query<{ provider: ProviderId; status: string }, []>('SELECT provider, status FROM integration_status').all();
        return new Map(rows.map((row) => [row.provider, row.status]));
      }),
  };
}
