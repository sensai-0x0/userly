import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  catalogProject, projectExperiment, projectMembership, userProfile,
  type ExperimentInput, type NewProjectInput, type UserProfileInput,
} from '../src/workflow/project-catalog.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { hashPayload } from './digest.ts';
import { keyConflict } from './store.ts';
import { migrateProjectCatalog } from './project-catalog-migration.ts';

const projectFields = `p.id, p.owner_id AS ownerId, p.revision, json_extract(p.body, '$.name') AS name,
  p.research_goal AS researchGoal, p.description, p.development_preferences AS development, p.created_at AS createdAt`;
const experimentFields = `id, project_id AS projectId, created_by AS createdBy, name, hypothesis, created_at AS createdAt`;

function readDevelopment(row: Record<string, unknown>) {
  return { ...row, development: JSON.parse(String(row.development)) as unknown };
}

export class SqliteProjectCatalog {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
    migrateProjectCatalog(db);
  }

  ensureUser(id: string) {
    this.#db.prepare('INSERT INTO users (id) VALUES (?) ON CONFLICT (id) DO NOTHING').run(id);
  }

  profile(id: string) {
    const row = this.#db.prepare(`SELECT id AS userId, display_name AS displayName, role_title AS roleTitle,
      development_preferences AS development, updated_at AS updatedAt
      FROM users WHERE id = ? AND updated_at IS NOT NULL`).get(id);
    return row ? userProfile.parse(readDevelopment(row)) : null;
  }

  updateProfile(id: string, input: UserProfileInput, at: string) {
    this.#db.prepare(`INSERT INTO users (id, display_name, role_title, development_preferences, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET display_name = excluded.display_name, role_title = excluded.role_title,
      development_preferences = excluded.development_preferences, updated_at = excluded.updated_at`)
      .run(id, input.displayName, input.roleTitle, JSON.stringify(input.development), at);
    return { ...input, userId: id, updatedAt: at };
  }

  hasAccess(projectId: string, userId: string) {
    const result = this.#db.prepare(`SELECT p.owner_id = ? OR EXISTS (
      SELECT 1 FROM project_memberships WHERE project_id = p.id AND user_id = ?
    ) AS allowed FROM projects p WHERE p.id = ? AND p.owner_id IS NOT NULL`).get(userId, userId, projectId);
    return result === undefined || result.allowed === 1;
  }

  list(userId: string, scope: '*' | string[], after: string, limit: number) {
    const rows = this.#db.prepare(`SELECT ${projectFields} FROM projects p
      WHERE p.owner_id IS NOT NULL AND p.id > ?
      AND (? OR p.id IN (SELECT value FROM json_each(?)))
      AND (p.owner_id = ? OR EXISTS (SELECT 1 FROM project_memberships WHERE project_id = p.id AND user_id = ?))
      ORDER BY p.id LIMIT ?`).all(after, Number(scope === '*'), JSON.stringify(scope), userId, userId, limit + 1);
    const items = rows.slice(0, limit).map((row) => catalogProject.parse(readDevelopment(row)));
    return { items, nextAfter: rows.length > limit ? items.at(-1)!.id : null };
  }

  project(id: string) {
    const row = this.#db.prepare(`SELECT ${projectFields} FROM projects p WHERE p.id = ? AND p.owner_id IS NOT NULL`).get(id);
    return row ? catalogProject.parse(readDevelopment(row)) : null;
  }

  create(input: NewProjectInput, ownerId: string, at: string, initialize: (id: string) => Project) {
    const { key, ...answers } = input;
    const digest = hashPayload(answers);
    return this.#transaction(() => {
      const previous = this.#db.prepare('SELECT id, creation_digest FROM projects WHERE owner_id = ? AND creation_key = ?')
        .get(ownerId, key);
      if (previous) {
        if (previous.creation_digest !== digest) keyConflict(key);
        return { project: this.project(String(previous.id))!, replayed: true };
      }
      const project = initialize(randomUUID());
      this.ensureUser(ownerId);
      this.#db.prepare(`INSERT INTO projects (id, revision, body, owner_id, research_goal, description,
        development_preferences, created_at, creation_key, creation_digest) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(project.id, project.revision, JSON.stringify(project), ownerId, answers.researchGoal,
          answers.description, JSON.stringify(answers.development), at, key, digest);
      return { project: this.project(project.id)!, replayed: false };
    });
  }

  members(projectId: string) {
    return this.#db.prepare(`SELECT project_id AS projectId, user_id AS userId, added_by AS addedBy, added_at AS addedAt
      FROM project_memberships WHERE project_id = ? ORDER BY added_at, user_id`).all(projectId).map((row) => projectMembership.parse(row));
  }

  setMember(projectId: string, userId: string, ownerId: string, active: boolean, at: string) {
    if (!active) {
      this.#db.prepare('DELETE FROM project_memberships WHERE project_id = ? AND user_id = ?').run(projectId, userId);
    } else {
      this.#transaction(() => {
        this.ensureUser(userId);
        this.#db.prepare(`INSERT INTO project_memberships (project_id, user_id, added_by, added_at)
          VALUES (?, ?, ?, ?) ON CONFLICT (project_id, user_id) DO NOTHING`).run(projectId, userId, ownerId, at);
      });
    }
    return this.members(projectId);
  }

  experiments(projectId: string) {
    return this.#db.prepare(`SELECT ${experimentFields} FROM project_experiments WHERE project_id = ? ORDER BY created_at, id`)
      .all(projectId).map((row) => projectExperiment.parse(row));
  }

  createExperiment(projectId: string, userId: string, input: ExperimentInput, at: string) {
    const { key, ...details } = input;
    const digest = hashPayload(details);
    return this.#transaction(() => {
      const prior = this.#db.prepare(`SELECT id, creation_digest FROM project_experiments
        WHERE project_id = ? AND created_by = ? AND creation_key = ?`).get(projectId, userId, key);
      if (prior && prior.creation_digest !== digest) keyConflict(key);
      const id = prior ? String(prior.id) : randomUUID();
      if (!prior) {
        this.ensureUser(userId);
        this.#db.prepare(`INSERT INTO project_experiments
          (project_id, id, created_by, name, hypothesis, created_at, creation_key, creation_digest)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(projectId, id, userId, input.name, input.hypothesis, at, key, digest);
      }
      const row = this.#db.prepare(`SELECT ${experimentFields} FROM project_experiments WHERE project_id = ? AND id = ?`).get(projectId, id);
      return { experiment: projectExperiment.parse(row), replayed: prior !== undefined };
    });
  }

  #transaction<T>(write: () => T): T {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      this.#db.exec('COMMIT');
      return result;
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
  }
}
