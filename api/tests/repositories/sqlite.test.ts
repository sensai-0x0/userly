import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { migrations } from '../../src/repositories/sqlite/migrations.ts';
import { migrate, openSqliteStore } from '../../src/repositories/sqlite/store.ts';
import { describeStoreConformance } from './conformance.ts';

describeStoreConformance('sqlite', async () => openSqliteStore(':memory:'));

describe('sqlite migrations', () => {
  test('v2 retires workflow-owned tables as legacy history, keeps service-owned rows and stops pending work', async () => {
    const db = new Database(':memory:', { strict: true });
    db.exec('PRAGMA foreign_keys = ON;');
    migrate(db, migrations.filter((migration) => migration.version === 1));
    db.exec(`
      INSERT INTO projects (id, name, phase, state, owner_id, created_at, updated_at)
        VALUES ('p1', 'Legacy', 'IDEATION', 'ACTIVE', 'alice', 't', 't');
      INSERT INTO consents (id, project_id, participant_id, purposes, granted, recorded_at, recorded_by, created_at)
        VALUES ('c1', 'p1', 'u1', '["contact"]', 1, 't', 'alice', 't');
      INSERT INTO jobs (id, project_id, kind, provider, state, payload, depends_on, attempts, max_attempts, run_after, actor_id, created_at, updated_at)
        VALUES ('j1', 'p1', 'tally.create_form', 'tally', 'FINISHED', '{}', '[]', 1, 3, 't', 'alice', 't', 't'),
               ('j2', 'p1', 'brevo.send_invitation', 'brevo', 'INACTIVE', '{}', '[]', 0, 3, 't', 'alice', 't', 't'),
               ('j3', 'p1', 'cal.create_booking', 'cal', 'ACTIVE', '{}', '[]', 1, 3, 't', 'alice', 't', 't');
      INSERT INTO findings (id, project_id, claim, evidence_ids, status, author_id, reviewed_by, review_reason, created_at, updated_at)
        VALUES ('f1', 'p1', 'Claim', '[]', 'approved', 'alice', 'rob', 'Supported.', 't', 't');
      INSERT INTO idempotency_keys (scope, key, request_hash, status, created_at, expires_at)
        VALUES ('s', 'pending', 'h', NULL, 't', 't'), ('s', 'done', 'h', 202, 't', 't');
    `);

    migrate(db, migrations);

    const tables = db.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name);
    expect(tables).not.toContain('projects');
    expect(tables).not.toContain('findings');
    expect(tables).toEqual(expect.arrayContaining(['syntheses', 'legacy_projects_v1', 'legacy_findings_v1', 'legacy_evaluations_v1']));
    expect(db.query('SELECT id, reviewed_by, review_reason FROM legacy_findings_v1').all()).toEqual([{ id: 'f1', reviewed_by: 'rob', review_reason: 'Supported.' }]);
    expect(db.query<{ id: string }, []>('SELECT id FROM consents').all()).toEqual([{ id: 'c1' }]);
    const jobs = db.query<{ id: string; state: string; error: string | null }, []>('SELECT id, state, error FROM jobs ORDER BY id').all();
    expect(jobs.map(({ id, state }) => [id, state])).toEqual([['j1', 'FINISHED'], ['j2', 'ERROR'], ['j3', 'ERROR']]);
    expect(JSON.parse(jobs[1]!.error!)).toMatchObject({ code: 'MIGRATED_PROJECT_UNKNOWN', retryable: false });
    expect(db.query<{ key: string }, []>('SELECT key FROM idempotency_keys').all()).toEqual([{ key: 'done' }]);
    expect(db.query<{ foreign_keys: number }, []>('PRAGMA foreign_keys').get()?.foreign_keys).toBe(1);
    expect(db.query('PRAGMA foreign_key_check').all()).toEqual([]);
    const versions = db.query<{ version: number }, []>('SELECT version FROM schema_migrations ORDER BY version').all();
    expect(versions.map((row) => row.version)).toEqual(migrations.map((migration) => migration.version));
    db.close();
  });
});
