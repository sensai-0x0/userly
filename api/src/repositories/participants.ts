// Participants are pseudonymous: the ID is the consent's participant_id. Contact details are
// stored encrypted (AES-256-GCM) and indexed only by a keyed hash, never in plaintext.
import type { Db } from '../db/database.ts';

export interface ParticipantRecord {
  readonly id: string;
  readonly project_id: string;
  readonly email_hash: string | null;
  readonly email_encrypted: string | null;
  readonly name_encrypted: string | null;
  readonly consent_id: string;
  readonly deleted_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ParticipantRepository {
  upsert(record: ParticipantRecord): ParticipantRecord;
  findById(projectId: string, id: string): ParticipantRecord | null;
  erase(projectId: string, id: string, at: string): void;
}

export function createParticipantRepository(db: Db): ParticipantRepository {
  const upsert = db.query(
    `INSERT INTO participants (id, project_id, email_hash, email_encrypted, name_encrypted, consent_id, deleted_at, created_at, updated_at)
     VALUES ($id, $project_id, $email_hash, $email_encrypted, $name_encrypted, $consent_id, NULL, $created_at, $updated_at)
     ON CONFLICT(id) DO UPDATE SET email_hash = excluded.email_hash, email_encrypted = excluded.email_encrypted,
       name_encrypted = excluded.name_encrypted, consent_id = excluded.consent_id, deleted_at = NULL,
       updated_at = excluded.updated_at`,
  );
  const byId = db.query<ParticipantRecord, [string, string]>('SELECT * FROM participants WHERE project_id = ? AND id = ?');

  return {
    upsert(record) {
      const { deleted_at: _ignored, ...values } = record;
      upsert.run(values);
      return byId.get(record.project_id, record.id) ?? record;
    },
    findById: (projectId, id) => byId.get(projectId, id) ?? null,
    erase(projectId, id, at) {
      db.query(
        `UPDATE participants SET email_hash = NULL, email_encrypted = NULL, name_encrypted = NULL, deleted_at = ?, updated_at = ?
         WHERE project_id = ? AND id = ?`,
      ).run(at, at, projectId, id);
    },
  };
}
