// SQLite adapter for the durable job queue. Claiming is one UPDATE … RETURNING, so a job is
// leased exactly once; an expired lease makes a crashed worker's job runnable again.
import { decodeCursor, toPage } from '../../lib/pagination.ts';
import type { JobRecord, JobRepository } from '../ports.ts';
import type { Run } from './research.ts';

type JobRow = Omit<JobRecord, 'payload' | 'depends_on' | 'error'> & { payload: string; depends_on: string; error: string | null };

const fromRow = (row: JobRow): JobRecord => ({
  ...row,
  payload: JSON.parse(row.payload),
  depends_on: JSON.parse(row.depends_on),
  error: row.error ? JSON.parse(row.error) : null,
});

export function sqliteJobs(run: Run): JobRepository {
  return {
    create: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO jobs (id, project_id, kind, provider, state, payload, depends_on, attempts, max_attempts,
             run_after, lease_until, error, result_id, actor_id, created_at, updated_at)
           VALUES ($id, $project_id, $kind, $provider, $state, $payload, $depends_on, $attempts, $max_attempts,
             $run_after, $lease_until, $error, $result_id, $actor_id, $created_at, $updated_at)`,
        ).run({
          ...record,
          payload: JSON.stringify(record.payload),
          depends_on: JSON.stringify(record.depends_on),
          error: record.error ? JSON.stringify(record.error) : null,
        });
        return record;
      }),
    findById: (id) =>
      run((db) => {
        const row = db.query<JobRow, [string]>('SELECT * FROM jobs WHERE id = ?').get(id);
        return row ? fromRow(row) : null;
      }),
    listByProject: (projectId, rawCursor, limit) =>
      run((db) => {
        const cursor = decodeCursor(rawCursor);
        const rows = cursor
          ? db
              .query<JobRow, [string, string, string, string, number]>(
                `SELECT * FROM jobs WHERE project_id = ? AND (created_at > ? OR (created_at = ? AND id > ?))
                 ORDER BY created_at, id LIMIT ?`,
              )
              .all(projectId, cursor.t, cursor.t, cursor.i, limit + 1)
          : db.query<JobRow, [string, number]>('SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at, id LIMIT ?').all(projectId, limit + 1);
        return toPage(rows.map(fromRow), limit);
      }),
    listAllByProject: (projectId) =>
      run((db) =>
        db.query<JobRow, [string]>('SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at, id LIMIT 5000').all(projectId).map(fromRow),
      ),
    claimNext: (now, leaseUntil) =>
      run((db) => {
        const row = db
          .query<JobRow, [string, string, string, string]>(
            `UPDATE jobs SET state = 'ACTIVE', attempts = attempts + 1, lease_until = ?, updated_at = ?
             WHERE id = (
               SELECT id FROM jobs
               WHERE (state = 'INACTIVE' AND run_after <= ?) OR (state = 'ACTIVE' AND lease_until < ?)
               ORDER BY run_after, created_at, id LIMIT 1
             )
             RETURNING *`,
          )
          .get(leaseUntil, now, now, now);
        return row ? fromRow(row) : null;
      }),
    complete: (id, resultId, at) =>
      run((db) => {
        db.query(`UPDATE jobs SET state = 'FINISHED', result_id = ?, error = NULL, lease_until = NULL, updated_at = ? WHERE id = ?`).run(resultId, at, id);
      }),
    fail: (id, error, at) =>
      run((db) => {
        db.query(`UPDATE jobs SET state = 'ERROR', error = ?, lease_until = NULL, updated_at = ? WHERE id = ?`).run(JSON.stringify(error), at, id);
      }),
    reschedule: (id, runAfter, error, at) =>
      run((db) => {
        db.query(`UPDATE jobs SET state = 'INACTIVE', run_after = ?, error = ?, lease_until = NULL, updated_at = ? WHERE id = ?`).run(
          runAfter,
          JSON.stringify(error),
          at,
          id,
        );
      }),
    transition: (id, from, to, at, error) =>
      run((db) => {
        const reset = to === 'INACTIVE' ? ', attempts = 0, run_after = $at' : '';
        const row = db
          .query<JobRow, Record<string, string | null>>(
            `UPDATE jobs SET state = $to, error = $error, lease_until = NULL, updated_at = $at${reset}
             WHERE id = $id AND state = $from RETURNING *`,
          )
          .get({ id, from, to, at, error: error ? JSON.stringify(error) : null });
        return row ? fromRow(row) : null;
      }),
  };
}
