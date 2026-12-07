// Forward-only SQLite migrations, versioned per component in one shared `schema_version` table.
// Each step runs in its own transaction. Never edit an applied migration; append a new one.
import type { DatabaseSync } from 'node:sqlite';

export function migrateComponent(db: DatabaseSync, component: string, migrations: readonly string[]): number {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
  const row = db.prepare('SELECT version FROM schema_version WHERE component = ?').get(component) as { version: number } | undefined;
  const current = row?.version ?? 0;
  if (current > migrations.length) throw new Error('The database was written by a newer Userly version.');
  for (let index = current; index < migrations.length; index += 1) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migrations[index]);
      db.prepare('INSERT INTO schema_version (component, version) VALUES (?, ?) ON CONFLICT(component) DO UPDATE SET version = excluded.version')
        .run(component, index + 1);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return migrations.length;
}
