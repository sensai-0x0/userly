import { sql } from 'drizzle-orm';
import {
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  vector,
} from 'drizzle-orm/pg-core';

/**
 * PII-free Memory schema combining:
 *  1. 3-loop Metacognitive Memory (packages/metacognitive-memory/sql/001_metacognitive_observations.sql)
 *  2. Epistemic Claim Ledger (agents/metacogna/architecture/05-epistemic-memory.md)
 *  3. Session Checkpoints (middle-loop bounded TTL checkpoints)
 *
 * Strictly separate from participant PII and secrets.
 */
export const memorySchema = pgSchema('memory');

export const metacognitiveObservations = memorySchema.table(
  'metacognitive_observations',
  {
    id: text('id').primaryKey(),
    schemaVersion: text('schema_version').notNull(),
    scope: text('scope').notNull(),
    sessionId: text('session_id').notNull(),
    epochId: text('epoch_id').notNull(),
    layer: text('layer').notNull(), // 'inner' | 'middle' | 'outer'
    version: integer('version').notNull(),
    classification: text('classification'), // 'interesting' | 'concerning' | 'neutral'
    severity: text('severity'), // 'low' | 'medium' | 'high' | 'critical'
    pathwayAction: text('pathway_action'), // 'continue' | 'pivot' | 'hedge' | 'escalate' | 'abstain' | 'rollback'
    sunkCostRisk: doublePrecision('sunk_cost_risk'),
    epistemicStatus: text('epistemic_status').notNull(), // 'provisional' | 'challenged' | 'validated' | 'superseded' | 'unknown'
    evidenceDigest: text('evidence_digest').notNull(),
    numericFeatures: jsonb('numeric_features').$type<Record<string, number>>().notNull().default({}),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('idx_memory_mc_obs_scope_epoch').on(t.scope, t.epochId, t.observedAt),
    index('idx_memory_mc_obs_scope_session_layer').on(t.scope, t.sessionId, t.layer, t.observedAt),
    check('chk_mc_layer', sql`${t.layer} IN ('inner', 'middle', 'outer')`),
    check('chk_mc_version_pos', sql`${t.version} > 0`),
    check(
      'chk_mc_classification',
      sql`${t.classification} IS NULL OR ${t.classification} IN ('interesting', 'concerning', 'neutral')`,
    ),
    check(
      'chk_mc_severity',
      sql`${t.severity} IS NULL OR ${t.severity} IN ('low', 'medium', 'high', 'critical')`,
    ),
    check(
      'chk_mc_pathway_action',
      sql`${t.pathwayAction} IS NULL OR ${t.pathwayAction} IN ('continue', 'pivot', 'hedge', 'escalate', 'abstain', 'rollback')`,
    ),
    check(
      'chk_mc_sunk_cost_range',
      sql`${t.sunkCostRisk} IS NULL OR (${t.sunkCostRisk} >= 0 AND ${t.sunkCostRisk} <= 1)`,
    ),
    check(
      'chk_mc_epistemic_status',
      sql`${t.epistemicStatus} IN ('provisional', 'challenged', 'validated', 'superseded', 'unknown')`,
    ),
  ],
);

/**
 * Append-only Epistemic Claim Ledger (05-epistemic-memory.md).
 * Never overwrites prior versions; revisions append with `supersedesId` and bumped `version`.
 * Optional pgvector `embedding` column enables scoped retrieval when approved.
 */
export const epistemicClaims = memorySchema.table(
  'epistemic_claims',
  {
    claimId: text('claim_id').notNull(),
    version: integer('version').notNull(),
    scope: text('scope').notNull(), // tenant/project scope (project-scoped by default)
    subject: text('subject').notNull(),
    claim: text('claim').notNull(),
    claimType: text('claim_type').notNull(), // 'observation' | 'inference' | 'hypothesis' | 'rule' | 'verified_result'
    status: text('status').notNull(), // 'provisional' | 'supported' | 'challenged' | 'unknown' | 'validated' | 'superseded'
    supportingEvidenceRefs: jsonb('supporting_evidence_refs').$type<string[]>().notNull().default([]),
    counterevidenceRefs: jsonb('counterevidence_refs').$type<string[]>().notNull().default([]),
    sourceVersions: jsonb('source_versions').$type<string[]>().notNull().default([]),
    confidence: jsonb('confidence')
      .$type<{ kind: string; value: number | null; basis: string }>()
      .notNull(),
    sampleSize: integer('sample_size'),
    applicability: text('applicability').notNull(),
    limitations: text('limitations').notNull(),
    supersedesId: text('supersedes_id'),
    owner: text('owner').notNull(),
    embedding: vector('embedding', { dimensions: 1536 }),
    reviewAt: timestamp('review_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.claimId, t.version] }),
    index('idx_memory_claims_scope_subject').on(t.scope, t.subject, t.status),
    check('chk_claim_version_pos', sql`${t.version} > 0`),
    check(
      'chk_claim_type',
      sql`${t.claimType} IN ('observation', 'inference', 'hypothesis', 'rule', 'verified_result')`,
    ),
    check(
      'chk_claim_status',
      sql`${t.status} IN ('provisional', 'supported', 'challenged', 'unknown', 'validated', 'superseded')`,
    ),
  ],
);

/**
 * Middle-loop bounded session checkpoints (TTL-managed working/execution memory).
 * Distinct from canonical project knowledge; never promoted without validation.
 */
export const sessionCheckpoints = memorySchema.table(
  'session_checkpoints',
  {
    id: text('id').primaryKey(),
    schemaVersion: text('schema_version').notNull(),
    scope: text('scope').notNull(),
    sessionId: text('session_id').notNull(),
    epochId: text('epoch_id').notNull(),
    revision: integer('revision').notNull(),
    phase: text('phase').notNull(),
    activePathway: text('active_pathway').notNull(),
    eventIds: jsonb('event_ids').$type<string[]>().notNull().default([]),
    checkpointSummary: text('checkpoint_summary').notNull(),
    stateSnapshot: jsonb('state_snapshot').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [
    index('idx_memory_checkpoints_scope_session').on(t.scope, t.sessionId, t.revision),
    index('idx_memory_checkpoints_expiry').on(t.expiresAt),
  ],
);
