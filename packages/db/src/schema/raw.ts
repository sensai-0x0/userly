import {
  index,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * Bronze / Raw staging & quarantine schema.
 * Preserves authorized source lineage and quarantines unmapped or rejected payloads
 * without silent coercion (MASTER_PROMPT_v0.3.md §Shared data processing).
 * Prohibited fields must be excluded prior to retention.
 */
export const rawSchema = pgSchema('raw');

export const ingestQuarantine = rawSchema.table(
  'ingest_quarantine',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id').notNull(),
    projectId: text('project_id'),
    sourceSystem: text('source_system').notNull(),
    sourceSchemaVersion: text('source_schema_version').notNull(),
    sourceRef: text('source_ref').notNull(),
    disposition: text('disposition').notNull(), // 'quarantined' | 'partial' | 'rejected' | 'resolved'
    reasonCode: text('reason_code').notNull(),
    payloadDigest: text('payload_digest').notNull(),
    unmappedFields: jsonb('unmapped_fields').$type<Record<string, unknown>>().notNull().default({}),
    rawPayload: jsonb('raw_payload').$type<Record<string, unknown>>().notNull(),
    acquiredAt: timestamp('acquired_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_raw_quarantine_scope').on(t.tenantId, t.projectId, t.disposition, t.createdAt),
    uniqueIndex('uq_raw_quarantine_source_digest').on(t.tenantId, t.sourceSystem, t.payloadDigest),
  ],
);

export const rawWebhookReceipts = rawSchema.table(
  'raw_webhook_receipts',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    eventType: text('event_type'),
    headersRedacted: jsonb('headers_redacted').$type<Record<string, string>>().notNull().default({}),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_raw_webhook_provider_dedupe').on(t.provider, t.dedupeKey)],
);
