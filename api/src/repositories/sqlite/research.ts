// SQLite adapters for consent, participants, evidence, syntheses and evaluations.
import type { Database } from 'bun:sqlite';
import { decodeCursor, toPage } from '../../lib/pagination.ts';
import type {
  ConsentRecord, ConsentRepository, EvaluationRecord, EvaluationRepository, EvidenceRecord, EvidenceRepository,
  ParticipantRecord, ParticipantRepository, SynthesisRecord, SynthesisRepository,
} from '../ports.ts';

/** Runs one synchronous statement block against the connection, serialised by the store. */
export type Run = <T>(statement: (db: Database) => T) => Promise<T>;

type ConsentRow = Omit<ConsentRecord, 'purposes' | 'granted'> & { purposes: string; granted: number };
const consentFromRow = (row: ConsentRow): ConsentRecord => ({ ...row, purposes: JSON.parse(row.purposes), granted: row.granted === 1 });

export function sqliteConsents(run: Run): ConsentRepository {
  return {
    create: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO consents (id, project_id, participant_id, purposes, granted, recorded_at, recorded_by, created_at)
           VALUES ($id, $project_id, $participant_id, $purposes, $granted, $recorded_at, $recorded_by, $created_at)`,
        ).run({ ...record, purposes: JSON.stringify(record.purposes), granted: record.granted ? 1 : 0 });
        return record;
      }),
    findById: (projectId, id) =>
      run((db) => {
        const row = db.query<ConsentRow, [string, string]>('SELECT * FROM consents WHERE project_id = ? AND id = ?').get(projectId, id);
        return row ? consentFromRow(row) : null;
      }),
    latestForParticipant: (projectId, participantId) =>
      run((db) => {
        const row = db
          .query<ConsentRow, [string, string]>(
            `SELECT * FROM consents WHERE project_id = ? AND participant_id = ?
             ORDER BY recorded_at DESC, created_at DESC, rowid DESC LIMIT 1`,
          )
          .get(projectId, participantId);
        return row ? consentFromRow(row) : null;
      }),
  };
}

export function sqliteParticipants(run: Run): ParticipantRepository {
  const byId = (db: Database, projectId: string, id: string) =>
    db.query<ParticipantRecord, [string, string]>('SELECT * FROM participants WHERE project_id = ? AND id = ?').get(projectId, id);
  return {
    upsert: (record) =>
      run((db) => {
        const { deleted_at: _ignored, ...values } = record;
        db.query(
          `INSERT INTO participants (id, project_id, email_hash, email_encrypted, name_encrypted, consent_id, deleted_at, created_at, updated_at)
           VALUES ($id, $project_id, $email_hash, $email_encrypted, $name_encrypted, $consent_id, NULL, $created_at, $updated_at)
           ON CONFLICT(project_id, id) DO UPDATE SET email_hash = excluded.email_hash, email_encrypted = excluded.email_encrypted,
             name_encrypted = excluded.name_encrypted, consent_id = excluded.consent_id, deleted_at = NULL,
             updated_at = excluded.updated_at`,
        ).run(values);
        return byId(db, record.project_id, record.id) ?? record;
      }),
    findById: (projectId, id) => run((db) => byId(db, projectId, id) ?? null),
    erase: (projectId, id, at) =>
      run((db) => {
        db.query(
          `UPDATE participants SET email_hash = NULL, email_encrypted = NULL, name_encrypted = NULL, deleted_at = ?, updated_at = ?
           WHERE project_id = ? AND id = ?`,
        ).run(at, at, projectId, id);
      }),
  };
}

function pageRows<Row>(db: Database, table: string, projectId: string, rawCursor: string | undefined, limit: number): Row[] {
  const cursor = decodeCursor(rawCursor);
  if (!cursor) {
    return db
      .query<Row, [string, number]>(`SELECT * FROM ${table} WHERE project_id = ? ORDER BY created_at, id LIMIT ?`)
      .all(projectId, limit + 1);
  }
  return db
    .query<Row, [string, string, string, string, number]>(
      `SELECT * FROM ${table} WHERE project_id = ? AND (created_at > ? OR (created_at = ? AND id > ?))
       ORDER BY created_at, id LIMIT ?`,
    )
    .all(projectId, cursor.t, cursor.t, cursor.i, limit + 1);
}

export function sqliteEvidence(run: Run): EvidenceRepository {
  return {
    insertIfAbsent: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO evidence (id, project_id, source_id, provider, participant_id, content, consent_id, captured_at, job_id, redacted_at, created_at)
           VALUES ($id, $project_id, $source_id, $provider, $participant_id, $content, $consent_id, $captured_at, $job_id, $redacted_at, $created_at)
           ON CONFLICT(project_id, provider, source_id) DO NOTHING`,
        ).run({ ...record });
        return (
          db
            .query<EvidenceRecord, [string, string, string]>('SELECT * FROM evidence WHERE project_id = ? AND provider = ? AND source_id = ?')
            .get(record.project_id, record.provider, record.source_id) ?? record
        );
      }),
    findMany: (projectId, ids) =>
      run((db) => {
        if (ids.length === 0) return [];
        const placeholders = ids.map(() => '?').join(',');
        return db
          .query<EvidenceRecord, string[]>(`SELECT * FROM evidence WHERE project_id = ? AND id IN (${placeholders})`)
          .all(projectId, ...ids);
      }),
    list: (projectId, cursor, limit) => run((db) => toPage(pageRows<EvidenceRecord>(db, 'evidence', projectId, cursor, limit), limit)),
    redactForParticipant: (projectId, participantId, at) =>
      run(
        (db) =>
          db
            .query(
              `UPDATE evidence SET content = '[redacted: participant deletion]', redacted_at = ?
               WHERE project_id = ? AND participant_id = ? AND redacted_at IS NULL`,
            )
            .run(at, projectId, participantId).changes,
      ),
  };
}

type SynthesisRow = Omit<SynthesisRecord, 'findings'> & { findings: string };

export function sqliteSyntheses(run: Run): SynthesisRepository {
  return {
    create: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO syntheses (id, project_id, job_id, research_question, findings, actor_id, created_at)
           VALUES ($id, $project_id, $job_id, $research_question, $findings, $actor_id, $created_at)`,
        ).run({ ...record, findings: JSON.stringify(record.findings) });
        return record;
      }),
    findById: (projectId, id) =>
      run((db) => {
        const row = db.query<SynthesisRow, [string, string]>('SELECT * FROM syntheses WHERE project_id = ? AND id = ?').get(projectId, id);
        return row ? { ...row, findings: JSON.parse(row.findings) } : null;
      }),
  };
}

type EvaluationRow = Omit<EvaluationRecord, 'verdicts'> & { verdicts: string };

export function sqliteEvaluations(run: Run): EvaluationRepository {
  return {
    create: (record) =>
      run((db) => {
        db.query(
          `INSERT INTO evaluations (id, project_id, synthesis_id, job_id, verdicts, created_at)
           VALUES ($id, $project_id, $synthesis_id, $job_id, $verdicts, $created_at)`,
        ).run({ ...record, verdicts: JSON.stringify(record.verdicts) });
        return record;
      }),
    findById: (projectId, id) =>
      run((db) => {
        const row = db.query<EvaluationRow, [string, string]>('SELECT * FROM evaluations WHERE project_id = ? AND id = ?').get(projectId, id);
        return row ? { ...row, verdicts: JSON.parse(row.verdicts) } : null;
      }),
  };
}
