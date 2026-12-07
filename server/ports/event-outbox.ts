// Committed-event outbox port (RF-03). A domain change is committed first; its event is recorded
// here once (by dedupe key) and delivered at least once. Delivery acknowledgement is tenant-scoped.
// The SQLite adapter lives in the existing workflow database file; no new database is introduced.
import { DatabaseSync } from 'node:sqlite';
import { domainEvent, type DomainEvent } from '../../src/workflow/capability-contracts.ts';

export interface AppendResult { readonly eventId: string; readonly duplicate: boolean }

export interface EventOutbox {
  append(event: DomainEvent): Promise<AppendResult>;
  pending(tenantId: string, limit?: number): Promise<DomainEvent[]>;
  markDelivered(tenantId: string, eventId: string): Promise<boolean>;
}

const defaultLimit = 100;

function validated(event: DomainEvent): DomainEvent {
  const parsed = domainEvent.safeParse(event);
  if (!parsed.success) throw new Error('EVENT_INVALID: the event does not match the domain event contract.');
  return parsed.data;
}

interface Entry { readonly event: DomainEvent; delivered: boolean }

export class MemoryEventOutbox implements EventOutbox {
  readonly #entries: Entry[] = [];

  async append(event: DomainEvent): Promise<AppendResult> {
    const value = validated(event);
    const existing = this.#entries.find((entry) => entry.event.dedupeKey === value.dedupeKey);
    if (existing) return { eventId: existing.event.eventId, duplicate: true };
    this.#entries.push({ event: structuredClone(value), delivered: false });
    return { eventId: value.eventId, duplicate: false };
  }

  async pending(tenantId: string, limit = defaultLimit): Promise<DomainEvent[]> {
    return this.#entries.filter((entry) => !entry.delivered && entry.event.scope.tenantId === tenantId)
      .slice(0, limit).map((entry) => structuredClone(entry.event));
  }

  async markDelivered(tenantId: string, eventId: string): Promise<boolean> {
    const entry = this.#entries.find((item) => item.event.eventId === eventId && item.event.scope.tenantId === tenantId && !item.delivered);
    if (!entry) return false;
    entry.delivered = true;
    return true;
  }
}

const migrations = [`
  CREATE TABLE domain_outbox (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL UNIQUE,
    tenant_id TEXT NOT NULL,
    dedupe_key TEXT NOT NULL UNIQUE,
    payload TEXT NOT NULL,
    delivered_at TEXT
  );
  CREATE INDEX domain_outbox_pending ON domain_outbox (tenant_id, delivered_at, sequence);
`];

function migrate(db: DatabaseSync): void {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
    const row = db.prepare("SELECT version FROM schema_version WHERE component = 'domain_outbox'").get() as { version: number } | undefined;
    const version = row?.version ?? 0;
    if (version > migrations.length) throw new Error('The event outbox was written by a newer Userly version.');
    for (let index = version; index < migrations.length; index += 1) {
      db.exec(migrations[index]);
      db.prepare("INSERT INTO schema_version VALUES ('domain_outbox', ?) ON CONFLICT(component) DO UPDATE SET version = excluded.version")
        .run(index + 1);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export class SqliteEventOutbox implements EventOutbox {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    this.#db = new DatabaseSync(path);
    try {
      this.#db.exec('PRAGMA busy_timeout = 5000');
      migrate(this.#db);
    } catch (error) {
      this.#db.close();
      throw error;
    }
  }

  async append(event: DomainEvent): Promise<AppendResult> {
    const value = validated(event);
    const existing = this.#db.prepare('SELECT event_id FROM domain_outbox WHERE dedupe_key = ?').get(value.dedupeKey) as { event_id: string } | undefined;
    if (existing) return { eventId: existing.event_id, duplicate: true };
    this.#db.prepare('INSERT INTO domain_outbox (event_id, tenant_id, dedupe_key, payload) VALUES (?, ?, ?, ?)')
      .run(value.eventId, value.scope.tenantId, value.dedupeKey, JSON.stringify(value));
    return { eventId: value.eventId, duplicate: false };
  }

  async pending(tenantId: string, limit = defaultLimit): Promise<DomainEvent[]> {
    const rows = this.#db.prepare('SELECT payload FROM domain_outbox WHERE tenant_id = ? AND delivered_at IS NULL ORDER BY sequence LIMIT ?')
      .all(tenantId, limit) as Array<{ payload: string }>;
    return rows.map((row) => {
      const parsed = domainEvent.safeParse(JSON.parse(row.payload));
      if (!parsed.success) throw new Error('A stored outbox event does not match its contract.');
      return parsed.data;
    });
  }

  async markDelivered(tenantId: string, eventId: string): Promise<boolean> {
    const result = this.#db.prepare('UPDATE domain_outbox SET delivered_at = ? WHERE event_id = ? AND tenant_id = ? AND delivered_at IS NULL')
      .run(new Date().toISOString(), eventId, tenantId);
    return Number(result.changes) === 1;
  }

  close(): void {
    this.#db.close();
  }
}
