// Evidence and findings: the research record. Evidence rows are unique per (provider, source_id)
// so re-importing the same upstream artifact is idempotent. Findings keep their author and
// reviewer so that approval can be checked for independence.
import type { Db } from '../db/database.ts';
import { decodeCursor, toPage, type Page } from '../lib/pagination.ts';
import type { Evidence, Finding, ProviderId } from '../schemas/common.ts';

export interface EvidenceRecord {
  readonly id: string;
  readonly project_id: string;
  readonly source_id: string;
  readonly provider: ProviderId;
  readonly participant_id: string | null;
  readonly content: string;
  readonly consent_id: string;
  readonly captured_at: string;
  readonly job_id: string | null;
  readonly redacted_at: string | null;
  readonly created_at: string;
}

export interface FindingRecord {
  readonly id: string;
  readonly project_id: string;
  readonly claim: string;
  readonly evidence_ids: readonly string[];
  readonly status: Finding['status'];
  readonly author_id: string;
  readonly job_id: string | null;
  readonly reviewed_by: string | null;
  readonly review_reason: string | null;
  readonly reviewed_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

type FindingRow = Omit<FindingRecord, 'evidence_ids'> & { evidence_ids: string };
const findingFromRow = (row: FindingRow): FindingRecord => ({ ...row, evidence_ids: JSON.parse(row.evidence_ids) });

function pageQuery<Row>(db: Db, table: string, projectId: string, rawCursor: string | undefined, limit: number): Row[] {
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

export interface EvidenceRepository {
  /** Insert or return the existing row for the same (provider, source_id). */
  insertIfAbsent(record: EvidenceRecord): EvidenceRecord;
  findMany(projectId: string, ids: readonly string[]): readonly EvidenceRecord[];
  list(projectId: string, cursor: string | undefined, limit: number): Page<EvidenceRecord>;
  redactForParticipant(projectId: string, participantId: string, at: string): number;
}

export function createEvidenceRepository(db: Db): EvidenceRepository {
  const insert = db.query(
    `INSERT INTO evidence (id, project_id, source_id, provider, participant_id, content, consent_id, captured_at, job_id, redacted_at, created_at)
     VALUES ($id, $project_id, $source_id, $provider, $participant_id, $content, $consent_id, $captured_at, $job_id, $redacted_at, $created_at)
     ON CONFLICT(project_id, provider, source_id) DO NOTHING`,
  );
  const bySource = db.query<EvidenceRecord, [string, string, string]>(
    'SELECT * FROM evidence WHERE project_id = ? AND provider = ? AND source_id = ?',
  );
  return {
    insertIfAbsent(record) {
      insert.run({ ...record });
      return bySource.get(record.project_id, record.provider, record.source_id) ?? record;
    },
    findMany(projectId, ids) {
      if (ids.length === 0) return [];
      const placeholders = ids.map(() => '?').join(',');
      return db
        .query<EvidenceRecord, string[]>(`SELECT * FROM evidence WHERE project_id = ? AND id IN (${placeholders})`)
        .all(projectId, ...ids);
    },
    list: (projectId, cursor, limit) => toPage(pageQuery<EvidenceRecord>(db, 'evidence', projectId, cursor, limit), limit),
    redactForParticipant(projectId, participantId, at) {
      return db
        .query(
          `UPDATE evidence SET content = '[redacted: participant deletion]', redacted_at = ?
           WHERE project_id = ? AND participant_id = ? AND redacted_at IS NULL`,
        )
        .run(at, projectId, participantId).changes;
    },
  };
}

export interface FindingRepository {
  createMany(records: readonly FindingRecord[]): void;
  findById(projectId: string, id: string): FindingRecord | null;
  findMany(projectId: string, ids: readonly string[]): readonly FindingRecord[];
  list(projectId: string, cursor: string | undefined, limit: number): Page<FindingRecord>;
  review(projectId: string, id: string, review: Pick<FindingRecord, 'status' | 'reviewed_by' | 'review_reason' | 'reviewed_at'>): FindingRecord | null;
}

export function createFindingRepository(db: Db): FindingRepository {
  const insert = db.query(
    `INSERT INTO findings (id, project_id, claim, evidence_ids, status, author_id, job_id, reviewed_by, review_reason, reviewed_at, created_at, updated_at)
     VALUES ($id, $project_id, $claim, $evidence_ids, $status, $author_id, $job_id, $reviewed_by, $review_reason, $reviewed_at, $created_at, $updated_at)`,
  );
  const byId = db.query<FindingRow, [string, string]>('SELECT * FROM findings WHERE project_id = ? AND id = ?');
  return {
    createMany(records) {
      db.transaction(() => {
        for (const record of records) insert.run({ ...record, evidence_ids: JSON.stringify(record.evidence_ids) });
      })();
    },
    findById(projectId, id) {
      const row = byId.get(projectId, id);
      return row ? findingFromRow(row) : null;
    },
    findMany(projectId, ids) {
      if (ids.length === 0) return [];
      const placeholders = ids.map(() => '?').join(',');
      return db
        .query<FindingRow, string[]>(`SELECT * FROM findings WHERE project_id = ? AND id IN (${placeholders})`)
        .all(projectId, ...ids)
        .map(findingFromRow);
    },
    list: (projectId, cursor, limit) =>
      toPage(pageQuery<FindingRow>(db, 'findings', projectId, cursor, limit).map(findingFromRow), limit),
    review(projectId, id, review) {
      db.query(
        `UPDATE findings SET status = ?, reviewed_by = ?, review_reason = ?, reviewed_at = ?, updated_at = ?
         WHERE project_id = ? AND id = ?`,
      ).run(review.status, review.reviewed_by, review.review_reason, review.reviewed_at, review.reviewed_at, projectId, id);
      const row = byId.get(projectId, id);
      return row ? findingFromRow(row) : null;
    },
  };
}

export const toEvidence = (record: EvidenceRecord): Evidence => ({
  id: record.id,
  project_id: record.project_id,
  source_id: record.source_id,
  provider: record.provider,
  ...(record.participant_id ? { participant_id: record.participant_id } : {}),
  content: record.content,
  consent_id: record.consent_id,
  captured_at: record.captured_at,
});

export const toFinding = (record: FindingRecord): Finding => ({
  id: record.id,
  claim: record.claim,
  evidence_ids: [...record.evidence_ids],
  status: record.status,
});
