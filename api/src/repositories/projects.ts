import type { Db } from '../db/database.ts';
import type { JobState, Phase, Project } from '../schemas/common.ts';

export interface ProjectRecord extends Project {
  readonly owner_id: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ProjectRepository {
  create(record: ProjectRecord): ProjectRecord;
  findById(id: string): ProjectRecord | null;
  updatePhase(id: string, phase: Phase, state: JobState, at: string): ProjectRecord | null;
}

export function createProjectRepository(db: Db): ProjectRepository {
  const insert = db.query(
    `INSERT INTO projects (id, name, phase, state, owner_id, created_at, updated_at)
     VALUES ($id, $name, $phase, $state, $owner_id, $created_at, $updated_at)`,
  );
  const byId = db.query<ProjectRecord, [string]>('SELECT * FROM projects WHERE id = ?');
  const setPhase = db.query('UPDATE projects SET phase = ?, state = ?, updated_at = ? WHERE id = ?');

  return {
    create(record) {
      insert.run({ ...record });
      return record;
    },
    findById: (id) => byId.get(id) ?? null,
    updatePhase(id, phase, state, at) {
      setPhase.run(phase, state, at, id);
      return byId.get(id) ?? null;
    },
  };
}

export const toProject = ({ id, name, phase, state }: ProjectRecord): Project => ({ id, name, phase, state });
