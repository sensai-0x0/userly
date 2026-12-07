// Repository boundary for outcome measurements (outcome-1). Append-only, idempotent per project and
// key. The SQLite adapter versions its table as the `outcomes` component of `schema_version`.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { outcomeMeasurement, type OutcomeMeasurement } from '../src/workflow/outcomes.ts';
import { migrateComponent } from './sqlite-migrations.ts';

export interface OutcomeStore {
  list(projectId: string): Promise<OutcomeMeasurement[]>;
  findByKey(projectId: string, key: string): Promise<OutcomeMeasurement | null>;
  /** Appends with the next per-project sequence. Rejects a duplicate key. */
  append(record: Omit<OutcomeMeasurement, 'id'>): Promise<OutcomeMeasurement>;
  close(): Promise<void>;
}

export class DuplicateOutcomeKey extends Error {
  constructor() {
    super('This outcome key is already recorded.');
    this.name = 'DuplicateOutcomeKey';
  }
}

export class MemoryOutcomeStore implements OutcomeStore {
  #records: OutcomeMeasurement[] = [];

  async list(projectId: string) {
    return structuredClone(this.#records.filter((item) => item.projectId === projectId));
  }

  async findByKey(projectId: string, key: string) {
    const found = this.#records.find((item) => item.projectId === projectId && item.key === key);
    return found ? structuredClone(found) : null;
  }

  async append(record: Omit<OutcomeMeasurement, 'id'>) {
    if (await this.findByKey(record.projectId, record.key)) throw new DuplicateOutcomeKey();
    const sequence = this.#records.filter((item) => item.projectId === record.projectId).length + 1;
    const stored = outcomeMeasurement.parse({ ...record, id: 'm-' + sequence });
    this.#records = [...this.#records, stored];
    return structuredClone(stored);
  }

  async close() {}
}

/** Ordered migrations for the `outcomes` component. Append; never edit. */
export const outcomeMigrations: readonly string[] = [`
  CREATE TABLE outcome_measurements (
    project_id TEXT NOT NULL, sequence INTEGER NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (project_id, sequence), UNIQUE (project_id, key));
`];

function read(body: string): OutcomeMeasurement {
  const parsed = outcomeMeasurement.safeParse(JSON.parse(body));
  if (!parsed.success) throw new Error('A stored outcome measurement does not match its contract.');
  return parsed.data;
}

export class SqliteOutcomeStore implements OutcomeStore {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2000;');
    migrateComponent(this.#db, 'outcomes', outcomeMigrations);
  }

  async list(projectId: string) {
    const rows = this.#db.prepare('SELECT body FROM outcome_measurements WHERE project_id = ? ORDER BY sequence').all(projectId) as { body: string }[];
    return rows.map((row) => read(row.body));
  }

  async findByKey(projectId: string, key: string) {
    const row = this.#db.prepare('SELECT body FROM outcome_measurements WHERE project_id = ? AND key = ?').get(projectId, key) as { body: string } | undefined;
    return row ? read(row.body) : null;
  }

  async append(record: Omit<OutcomeMeasurement, 'id'>) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const { next } = this.#db.prepare('SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM outcome_measurements WHERE project_id = ?')
        .get(record.projectId) as { next: number };
      const stored = outcomeMeasurement.parse({ ...record, id: 'm-' + next });
      this.#db.prepare('INSERT INTO outcome_measurements (project_id, sequence, key, body) VALUES (?, ?, ?, ?)')
        .run(record.projectId, next, record.key, JSON.stringify(stored));
      this.#db.exec('COMMIT');
      return stored;
    } catch (error) {
      this.#db.exec('ROLLBACK');
      if (error instanceof Error && /UNIQUE/i.test(error.message)) throw new DuplicateOutcomeKey();
      throw error;
    }
  }

  async close() {
    this.#db.close();
  }
}
