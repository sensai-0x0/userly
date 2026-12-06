// SQLite adapter for the repository ports (bun:sqlite). One connection serves the HTTP server and
// the in-process worker, so every operation runs under an async lock: a transaction holds the
// lock until it commits, and other callers wait instead of joining it by accident.
import { Database } from 'bun:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Repositories, Store } from '../ports.ts';
import { migrations as allMigrations, type Migration } from './migrations.ts';
import { createSqliteRepositories, type Run } from './repositories.ts';

/** Serialises async critical sections on the single connection. */
class Lock {
  #tail: Promise<void> = Promise.resolve();

  async run<T>(section: () => Promise<T> | T): Promise<T> {
    const previous = this.#tail;
    let release = () => {};
    this.#tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await section();
    } finally {
      release();
    }
  }
}

export class OuterStoreInTransactionError extends Error {
  constructor() {
    super('The outer store was used inside a transaction; use the transaction repositories instead.');
    this.name = 'OuterStoreInTransactionError';
  }
}

export function migrate(db: Database, migrations: readonly Migration[] = allMigrations): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
  const applied = new Set(
    db.query<{ version: number }, []>('SELECT version FROM schema_migrations').all().map((row) => row.version),
  );
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    if (migration.foreignKeys === 'off') db.exec('PRAGMA foreign_keys = OFF;');
    try {
      db.transaction(() => {
        db.exec(migration.sql);
        if (migration.foreignKeys === 'off' && db.query('PRAGMA foreign_key_check').all().length > 0) {
          throw new Error(`Migration ${migration.version} left foreign key violations.`);
        }
        db.query('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(migration.version, new Date().toISOString());
      })();
    } finally {
      if (migration.foreignKeys === 'off') db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

export function openSqliteStore(path: string): Store {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true, strict: true });
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA synchronous = NORMAL;');
  migrate(db);

  const lock = new Lock();
  const inTransaction = new AsyncLocalStorage<true>();

  const outer: Run = (statement) => {
    if (inTransaction.getStore()) return Promise.reject(new OuterStoreInTransactionError());
    return lock.run(() => statement(db));
  };
  const inner: Run = async (statement) => statement(db);
  const repositories = createSqliteRepositories(outer);
  const transactional: Repositories = createSqliteRepositories(inner);

  return Object.freeze({
    ...repositories,
    transaction<T>(work: (tx: Repositories) => Promise<T>): Promise<T> {
      if (inTransaction.getStore()) return Promise.reject(new OuterStoreInTransactionError());
      return lock.run(() =>
        inTransaction.run(true, async () => {
          db.exec('BEGIN IMMEDIATE');
          try {
            const result = await work(transactional);
            db.exec('COMMIT');
            return result;
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }
        }),
      );
    },
    ping: () =>
      outer((connection) => {
        try {
          return connection.query<{ ok: number }, []>('SELECT 1 AS ok').get()?.ok === 1;
        } catch {
          return false;
        }
      }),
    close: () => lock.run(() => db.close()),
  });
}
