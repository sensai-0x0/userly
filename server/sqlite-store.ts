// SQLite workflow store (node:sqlite, also provided by Bun). Every row read back is validated
// against the contracts, so a tampered or outdated database fails closed instead of loading.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { journalEntrySchema, storedProjectSchema, type JournalEntry, type Project } from '../src/workflow/contracts.ts';
import { SqliteProjectCatalog } from './sqlite-project-catalog.ts';
import {
  keyConflict, pageSize, projectExists, revisionConflict,
  type AuditRecord, type PageQuery, type WorkflowStore,
} from './store.ts';
import { migrateComponent } from './sqlite-migrations.ts';

/**
 * Ordered workflow migrations (component `workflow`). Migration 1 adopts the v1.0 tables with
 * `IF NOT EXISTS`, so databases created before versioning load unchanged. Append; never edit.
 * The New Project catalogue versions its own additions separately (component `project-catalog`).
 */
export const workflowMigrations: readonly string[] = [`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS journal (
    project_id TEXT NOT NULL REFERENCES projects(id), revision INTEGER NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (project_id, revision), UNIQUE (project_id, key));
  CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, actor TEXT NOT NULL, phase TEXT NOT NULL,
    action TEXT NOT NULL, status TEXT NOT NULL, code TEXT NOT NULL, at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS audit_project ON audit(project_id, id);
`];

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE|PRIMARY KEY/i.test(error.message);
}

function readProject(body: string): Project {
  const parsed = storedProjectSchema.safeParse(JSON.parse(body));
  if (!parsed.success) throw new Error('Stored project does not match the workflow contract.');
  return parsed.data as Project;
}

function readEntry(body: string): JournalEntry {
  const parsed = journalEntrySchema.safeParse(JSON.parse(body));
  if (!parsed.success) throw new Error('Stored journal entry does not match the workflow contract.');
  return parsed.data;
}

export class SqliteStore implements WorkflowStore {
  #db: DatabaseSync;
  readonly catalog: SqliteProjectCatalog;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    migrateComponent(this.#db, 'workflow', workflowMigrations);
    // The catalogue alters `projects`, so it migrates after the workflow tables exist.
    this.catalog = new SqliteProjectCatalog(this.#db);
  }

  hasProjectAccess(id: string, principalId: string) {
    return this.catalog.hasAccess(id, principalId);
  }

  createCatalogProject(...args: Parameters<SqliteProjectCatalog['create']>) {
    return this.catalog.create(...args);
  }

  async createProject(project: Project) {
    try {
      this.#db.prepare('INSERT INTO projects (id, revision, body) VALUES (?, ?, ?)')
        .run(project.id, project.revision, JSON.stringify(project));
    } catch (error) {
      if (isUniqueViolation(error)) projectExists(project.id);
      throw error;
    }
  }

  async findProject(id: string) {
    const row = this.#db.prepare('SELECT body FROM projects WHERE id = ?').get(id) as { body: string } | undefined;
    return row ? readProject(row.body) : null;
  }

  async findEntryByKey(projectId: string, key: string) {
    const row = this.#db.prepare('SELECT body FROM journal WHERE project_id = ? AND key = ?')
      .get(projectId, key) as { body: string } | undefined;
    return row ? readEntry(row.body) : null;
  }

  async listJournal(projectId: string, query?: PageQuery) {
    const rows = this.#db.prepare('SELECT body FROM journal WHERE project_id = ? AND revision > ? ORDER BY revision LIMIT ?')
      .all(projectId, query?.after ?? 0, pageSize(query)) as { body: string }[];
    return rows.map((row) => readEntry(row.body));
  }

  async listAudit(projectId: string, query?: PageQuery) {
    const rows = this.#db.prepare(
      'SELECT project_id AS projectId, actor, phase, action, status, code, at FROM audit WHERE project_id = ? ORDER BY id LIMIT ? OFFSET ?',
    ).all(projectId, pageSize(query), query?.after ?? 0);
    return rows as unknown as AuditRecord[];
  }

  async commit(expectedRevision: number, project: Project, entry: JournalEntry) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const updated = this.#db.prepare('UPDATE projects SET revision = ?, body = ? WHERE id = ? AND revision = ?')
        .run(project.revision, JSON.stringify(project), project.id, expectedRevision);
      if (Number(updated.changes) !== 1) revisionConflict();
      try {
        this.#db.prepare('INSERT INTO journal (project_id, revision, key, body) VALUES (?, ?, ?, ?)')
          .run(project.id, entry.revision, entry.key, JSON.stringify(entry));
      } catch (error) {
        if (isUniqueViolation(error)) keyConflict(entry.key);
        throw error;
      }
      this.#db.exec('COMMIT');
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
  }

  async appendAudit(record: AuditRecord) {
    this.#db.prepare('INSERT INTO audit (project_id, actor, phase, action, status, code, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(record.projectId, record.actor, record.phase, record.action, record.status, record.code, record.at);
  }

  async close() {
    this.#db.close();
  }
}
