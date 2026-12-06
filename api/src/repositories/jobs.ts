// Durable job queue. Jobs are claimed atomically with a lease so that a crashed worker's jobs
// become runnable again once the lease expires.
import type { Db } from '../db/database.ts';
import type { ErrorBody } from '../lib/errors.ts';
import { decodeCursor, toPage, type Page } from '../lib/pagination.ts';
import type { Job, JobState, ProviderId } from '../schemas/common.ts';

export interface JobRecord {
  readonly id: string;
  readonly project_id: string;
  readonly kind: string;
  readonly provider: ProviderId | null;
  readonly state: JobState;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly depends_on: readonly string[];
  readonly attempts: number;
  readonly max_attempts: number;
  readonly run_after: string;
  readonly lease_until: string | null;
  readonly error: ErrorBody | null;
  readonly result_id: string | null;
  readonly actor_id: string;
  readonly created_at: string;
  readonly updated_at: string;
}

type JobRow = Omit<JobRecord, 'payload' | 'depends_on' | 'error'> & { payload: string; depends_on: string; error: string | null };

const fromRow = (row: JobRow): JobRecord => ({
  ...row,
  payload: JSON.parse(row.payload),
  depends_on: JSON.parse(row.depends_on),
  error: row.error ? JSON.parse(row.error) : null,
});

export interface JobRepository {
  create(record: JobRecord): JobRecord;
  findById(id: string): JobRecord | null;
  listByProject(projectId: string, cursor: string | undefined, limit: number): Page<JobRecord>;
  listAllByProject(projectId: string): readonly JobRecord[];
  claimNext(now: string, leaseUntil: string): JobRecord | null;
  complete(id: string, resultId: string | null, at: string): void;
  fail(id: string, error: ErrorBody, at: string): void;
  reschedule(id: string, runAfter: string, error: ErrorBody, at: string): void;
  /** Conditional state change; returns the updated job or null when `from` did not match. */
  transition(id: string, from: JobState, to: JobState, at: string, error?: ErrorBody | null): JobRecord | null;
}

export function createJobRepository(db: Db): JobRepository {
  const insert = db.query(
    `INSERT INTO jobs (id, project_id, kind, provider, state, payload, depends_on, attempts, max_attempts,
       run_after, lease_until, error, result_id, actor_id, created_at, updated_at)
     VALUES ($id, $project_id, $kind, $provider, $state, $payload, $depends_on, $attempts, $max_attempts,
       $run_after, $lease_until, $error, $result_id, $actor_id, $created_at, $updated_at)`,
  );
  const byId = db.query<JobRow, [string]>('SELECT * FROM jobs WHERE id = ?');
  const claim = db.query<JobRow, [string, string, string, string]>(
    `UPDATE jobs SET state = 'ACTIVE', attempts = attempts + 1, lease_until = ?, updated_at = ?
     WHERE id = (
       SELECT id FROM jobs
       WHERE (state = 'INACTIVE' AND run_after <= ?) OR (state = 'ACTIVE' AND lease_until < ?)
       ORDER BY run_after, created_at LIMIT 1
     )
     RETURNING *`,
  );

  return {
    create(record) {
      insert.run({
        ...record,
        payload: JSON.stringify(record.payload),
        depends_on: JSON.stringify(record.depends_on),
        error: record.error ? JSON.stringify(record.error) : null,
      });
      return record;
    },
    findById(id) {
      const row = byId.get(id);
      return row ? fromRow(row) : null;
    },
    listByProject(projectId, rawCursor, limit) {
      const cursor = decodeCursor(rawCursor);
      const rows = cursor
        ? db
            .query<JobRow, [string, string, string, string, number]>(
              `SELECT * FROM jobs WHERE project_id = ? AND (created_at > ? OR (created_at = ? AND id > ?))
               ORDER BY created_at, id LIMIT ?`,
            )
            .all(projectId, cursor.t, cursor.t, cursor.i, limit + 1)
        : db
            .query<JobRow, [string, number]>('SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at, id LIMIT ?')
            .all(projectId, limit + 1);
      return toPage(rows.map(fromRow), limit);
    },
    listAllByProject: (projectId) =>
      db
        .query<JobRow, [string]>('SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at, id LIMIT 5000')
        .all(projectId)
        .map(fromRow),
    claimNext(now, leaseUntil) {
      const row = claim.get(leaseUntil, now, now, now);
      return row ? fromRow(row) : null;
    },
    complete(id, resultId, at) {
      db.query(
        `UPDATE jobs SET state = 'FINISHED', result_id = ?, error = NULL, lease_until = NULL, updated_at = ? WHERE id = ?`,
      ).run(resultId, at, id);
    },
    fail(id, error, at) {
      db.query(`UPDATE jobs SET state = 'ERROR', error = ?, lease_until = NULL, updated_at = ? WHERE id = ?`).run(
        JSON.stringify(error),
        at,
        id,
      );
    },
    reschedule(id, runAfter, error, at) {
      db.query(
        `UPDATE jobs SET state = 'INACTIVE', run_after = ?, error = ?, lease_until = NULL, updated_at = ? WHERE id = ?`,
      ).run(runAfter, JSON.stringify(error), at, id);
    },
    transition(id, from, to, at, error) {
      const reset = to === 'INACTIVE' ? ', attempts = 0, run_after = $at' : '';
      const row = db
        .query<JobRow, Record<string, string | null>>(
          `UPDATE jobs SET state = $to, error = $error, lease_until = NULL, updated_at = $at${reset}
           WHERE id = $id AND state = $from RETURNING *`,
        )
        .get({ id, from, to, at, error: error ? JSON.stringify(error) : null });
      return row ? fromRow(row) : null;
    },
  };
}

export function toJob(record: JobRecord): Job {
  return {
    id: record.id,
    state: record.state,
    project_id: record.project_id,
    created_at: record.created_at,
    ...(record.error ? { error: record.error } : {}),
    ...(record.result_id ? { result_id: record.result_id } : {}),
  };
}
