import type { DatabaseSync } from 'node:sqlite';

const version = 1;
const component = 'project-catalog';
const schema = `
  CREATE TABLE users (
    id TEXT PRIMARY KEY, display_name TEXT, role_title TEXT, development_preferences TEXT, updated_at TEXT,
    CHECK ((display_name IS NULL AND updated_at IS NULL) OR (display_name IS NOT NULL AND updated_at IS NOT NULL))
  ) STRICT;
  ALTER TABLE projects ADD COLUMN owner_id TEXT REFERENCES users(id);
  ALTER TABLE projects ADD COLUMN research_goal TEXT;
  ALTER TABLE projects ADD COLUMN description TEXT;
  ALTER TABLE projects ADD COLUMN development_preferences TEXT;
  ALTER TABLE projects ADD COLUMN created_at TEXT;
  ALTER TABLE projects ADD COLUMN creation_key TEXT;
  ALTER TABLE projects ADD COLUMN creation_digest TEXT;
  CREATE UNIQUE INDEX project_creation_key ON projects(owner_id, creation_key);
  CREATE INDEX projects_owner ON projects(owner_id, id);
  CREATE TABLE project_memberships (
    project_id TEXT NOT NULL REFERENCES projects(id), user_id TEXT NOT NULL REFERENCES users(id),
    added_by TEXT NOT NULL REFERENCES users(id), added_at TEXT NOT NULL,
    PRIMARY KEY (project_id, user_id)
  ) STRICT;
  CREATE INDEX project_memberships_user ON project_memberships(user_id, project_id);
  CREATE TABLE project_experiments (
    project_id TEXT NOT NULL REFERENCES projects(id), id TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, hypothesis TEXT, created_at TEXT NOT NULL,
    creation_key TEXT NOT NULL, creation_digest TEXT NOT NULL,
    PRIMARY KEY (project_id, id), UNIQUE (project_id, created_by, creation_key)
  ) STRICT;
`;

export function migrateProjectCatalog(db: DatabaseSync) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
    const stored = db.prepare('SELECT version FROM schema_version WHERE component = ?').get(component);
    if (!stored) {
      db.exec(schema);
      db.prepare('INSERT INTO schema_version (component, version) VALUES (?, ?)').run(component, version);
    } else if (stored.version !== version) {
      throw new Error('Unsupported project catalog schema version.');
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
