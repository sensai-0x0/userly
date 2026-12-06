// Consent is append-only: each record is a new row, and the latest row for a participant is the
// effective decision. Withdrawal is recorded as a new row with granted = false.
import type { Db } from '../db/database.ts';
import type { ConsentPurpose } from '../schemas/common.ts';

export interface ConsentRecord {
  readonly id: string;
  readonly project_id: string;
  readonly participant_id: string;
  readonly purposes: readonly ConsentPurpose[];
  readonly granted: boolean;
  readonly recorded_at: string;
  readonly recorded_by: string;
  readonly created_at: string;
}

type ConsentRow = Omit<ConsentRecord, 'purposes' | 'granted'> & { purposes: string; granted: number };

const fromRow = (row: ConsentRow): ConsentRecord => ({
  ...row,
  purposes: JSON.parse(row.purposes),
  granted: row.granted === 1,
});

export interface ConsentRepository {
  create(record: ConsentRecord): ConsentRecord;
  findById(id: string): ConsentRecord | null;
  latestForParticipant(projectId: string, participantId: string): ConsentRecord | null;
}

export function createConsentRepository(db: Db): ConsentRepository {
  const insert = db.query(
    `INSERT INTO consents (id, project_id, participant_id, purposes, granted, recorded_at, recorded_by, created_at)
     VALUES ($id, $project_id, $participant_id, $purposes, $granted, $recorded_at, $recorded_by, $created_at)`,
  );
  const byId = db.query<ConsentRow, [string]>('SELECT * FROM consents WHERE id = ?');
  const latest = db.query<ConsentRow, [string, string]>(
    `SELECT * FROM consents WHERE project_id = ? AND participant_id = ?
     ORDER BY recorded_at DESC, created_at DESC LIMIT 1`,
  );

  return {
    create(record) {
      insert.run({ ...record, purposes: JSON.stringify(record.purposes), granted: record.granted ? 1 : 0 });
      return record;
    },
    findById(id) {
      const row = byId.get(id);
      return row ? fromRow(row) : null;
    },
    latestForParticipant(projectId, participantId) {
      const row = latest.get(projectId, participantId);
      return row ? fromRow(row) : null;
    },
  };
}
