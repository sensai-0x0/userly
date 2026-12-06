// Assembles the SQLite adapters behind the repository ports for one execution mode (outer or
// transactional). See store.ts for how `run` serialises access to the connection.
import type { Repositories } from '../ports.ts';
import { sqliteJobs } from './jobs.ts';
import { sqliteAudit, sqliteIdempotency, sqliteIntegrations, sqliteResources, sqliteWebhooks } from './operations.ts';
import { sqliteConsents, sqliteEvaluations, sqliteEvidence, sqliteParticipants, sqliteSyntheses, type Run } from './research.ts';

export type { Run };

export function createSqliteRepositories(run: Run): Repositories {
  return Object.freeze({
    consents: sqliteConsents(run),
    participants: sqliteParticipants(run),
    evidence: sqliteEvidence(run),
    syntheses: sqliteSyntheses(run),
    evaluations: sqliteEvaluations(run),
    jobs: sqliteJobs(run),
    resources: sqliteResources(run),
    idempotency: sqliteIdempotency(run),
    webhooks: sqliteWebhooks(run),
    audit: sqliteAudit(run),
    integrations: sqliteIntegrations(run),
  });
}
