import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * External Research API schema (ADR 0004, api/src/repositories/ports.ts).
 * PII BOUNDARY: stores participant contact data (encrypted), consent decisions,
 * evidence segments, async jobs, untrusted syntheses, evaluations, and webhooks.
 * Never joined into `memory` or `analytics` views with raw PII.
 */
export const researchApiSchema = pgSchema('research_api');

export const consents = researchApiSchema.table(
  'consents',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    participantId: text('participant_id').notNull(),
    purposes: jsonb('purposes').$type<string[]>().notNull(),
    granted: boolean('granted').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
    recordedBy: text('recorded_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_rapi_consents_participant').on(
      t.projectId,
      t.participantId,
      t.recordedAt,
      t.createdAt,
    ),
  ],
);

export const participants = researchApiSchema.table(
  'participants',
  {
    id: text('id').notNull(),
    projectId: text('project_id').notNull(),
    emailHash: text('email_hash'),
    emailEncrypted: text('email_encrypted'),
    nameEncrypted: text('name_encrypted'),
    consentId: text('consent_id')
      .notNull()
      .references(() => consents.id, { onDelete: 'restrict' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.id] }),
    uniqueIndex('uq_rapi_participants_email')
      .on(t.projectId, t.emailHash)
      .where(sql`${t.emailHash} IS NOT NULL`),
  ],
);

export const resources = researchApiSchema.table(
  'resources',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    provider: text('provider').notNull(),
    kind: text('kind').notNull(),
    externalId: text('external_id'),
    participantId: text('participant_id'),
    jobId: text('job_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_rapi_resources_external').on(t.provider, t.externalId, t.createdAt),
    index('idx_rapi_resources_participant').on(t.projectId, t.participantId),
  ],
);

export const jobs = researchApiSchema.table(
  'jobs',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    kind: text('kind').notNull(),
    provider: text('provider'),
    state: text('state').notNull(), // 'INACTIVE' | 'ACTIVE' | 'FINISHED' | 'ERROR'
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    dependsOn: jsonb('depends_on').$type<string[]>().notNull().default([]),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull(),
    runAfter: timestamp('run_after', { withTimezone: true }).notNull(),
    leaseUntil: timestamp('lease_until', { withTimezone: true }),
    error: jsonb('error').$type<Record<string, unknown> | null>(),
    resultId: text('result_id'),
    actorId: text('actor_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_rapi_jobs_project').on(t.projectId, t.createdAt, t.id),
    index('idx_rapi_jobs_runnable').on(t.state, t.runAfter),
  ],
);

export const evidence = researchApiSchema.table(
  'evidence',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    sourceId: text('source_id').notNull(),
    provider: text('provider').notNull(),
    participantId: text('participant_id'),
    content: text('content').notNull(),
    consentId: text('consent_id')
      .notNull()
      .references(() => consents.id, { onDelete: 'restrict' }),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
    jobId: text('job_id'),
    redactedAt: timestamp('redacted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_rapi_evidence_source').on(t.projectId, t.provider, t.sourceId),
    index('idx_rapi_evidence_page').on(t.projectId, t.createdAt, t.id),
    index('idx_rapi_evidence_participant').on(t.projectId, t.participantId),
  ],
);

export const syntheses = researchApiSchema.table(
  'syntheses',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    jobId: text('job_id').notNull(),
    researchQuestion: text('research_question').notNull(),
    findings: jsonb('findings')
      .$type<Array<{ claim: string; evidence_ids: string[] }>>()
      .notNull(),
    actorId: text('actor_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_rapi_syntheses_project').on(t.projectId, t.createdAt, t.id)],
);

export const evaluations = researchApiSchema.table(
  'evaluations',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    synthesisId: text('synthesis_id')
      .notNull()
      .references(() => syntheses.id, { onDelete: 'restrict' }),
    jobId: text('job_id').notNull(),
    verdicts: jsonb('verdicts')
      .$type<Array<{ findingId: string; supported: boolean; rationale: string }>>()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_rapi_evaluations_project').on(t.projectId, t.createdAt)],
);

export const idempotencyKeys = researchApiSchema.table(
  'idempotency_keys',
  {
    scope: text('scope').notNull(),
    key: text('key').notNull(),
    requestHash: text('request_hash').notNull(),
    status: integer('status'),
    responseBody: text('response_body'),
    responseHeaders: text('response_headers'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.scope, t.key] }),
    index('idx_rapi_idempotency_expiry').on(t.expiresAt),
  ],
);

export const webhookEvents = researchApiSchema.table(
  'webhook_events',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    eventType: text('event_type'),
    externalId: text('external_id'),
    projectId: text('project_id'),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: text('status').notNull(), // 'received' | 'processed' | 'unmatched' | 'failed'
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('uq_rapi_webhook_dedupe').on(t.provider, t.dedupeKey)],
);

export const auditEvents = researchApiSchema.table(
  'audit_events',
  {
    id: text('id').primaryKey(),
    action: text('action').notNull(),
    actorId: text('actor_id').notNull(),
    projectId: text('project_id'),
    targetId: text('target_id'),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
    traceId: text('trace_id'),
  },
  (t) => [index('idx_rapi_audit_page').on(t.timestamp, t.id)],
);

export const integrationStatus = researchApiSchema.table('integration_status', {
  provider: text('provider').primaryKey(),
  status: text('status').notNull(),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
});
