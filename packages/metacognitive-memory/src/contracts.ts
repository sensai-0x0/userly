import { z } from 'zod';

export const SCHEMA_VERSION = 'metacognitive-memory-1' as const;

export const LoopLayerSchema = z.enum(['inner', 'middle', 'outer']);
export type LoopLayer = z.infer<typeof LoopLayerSchema>;

export const SignalClassificationSchema = z.enum(['interesting', 'concerning', 'neutral']);
export type SignalClassification = z.infer<typeof SignalClassificationSchema>;

export const ThreatSeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export type ThreatSeverity = z.infer<typeof ThreatSeveritySchema>;

export const EpistemicStatusSchema = z.enum([
  'provisional',
  'challenged',
  'validated',
  'superseded',
  'unknown',
]);
export type EpistemicStatus = z.infer<typeof EpistemicStatusSchema>;

export const PathwayActionSchema = z.enum([
  'continue',
  'pivot',
  'hedge',
  'escalate',
  'abstain',
  'rollback',
]);
export type PathwayAction = z.infer<typeof PathwayActionSchema>;

export const ExecutionPhaseSchema = z.enum([
  'idle',
  'monitoring',
  'evaluating',
  'pivoting',
  'escalated',
  'halted',
]);
export type ExecutionPhase = z.infer<typeof ExecutionPhaseSchema>;

export const ThreatModelSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  concerningTags: z.array(z.string().min(1)).default([]),
  interestingTags: z.array(z.string().min(1)).default([]),
  criticalTags: z.array(z.string().min(1)).default([]),
  sunkCostStepThreshold: z.number().int().positive().default(3),
  sunkCostFailureThreshold: z.number().int().positive().default(2),
});
export type ThreatModel = z.infer<typeof ThreatModelSchema>;

export const SunkCostIndicatorsSchema = z.object({
  stepsInvested: z.number().int().nonnegative(),
  consecutiveFailures: z.number().int().nonnegative(),
  marginalGainRatio: z.number().min(0).max(1),
  priorPivotsInSession: z.number().int().nonnegative().default(0),
});
export type SunkCostIndicators = z.infer<typeof SunkCostIndicatorsSchema>;

export const InnerEventInputSchema = z.object({
  id: z.string().min(1),
  scope: z.string().min(1),
  sessionId: z.string().min(1),
  epochId: z.string().min(1),
  occurredAt: z.string().datetime(),
  tags: z.array(z.string().min(1)),
  summary: z.string().min(1).max(500),
  evidenceDigest: z.string().min(1),
  sunkCost: SunkCostIndicatorsSchema,
});
export type InnerEventInput = z.infer<typeof InnerEventInputSchema>;

export const InnerEventRecordSchema = InnerEventInputSchema.extend({
  schemaVersion: z.literal(SCHEMA_VERSION),
  layer: z.literal('inner'),
  classification: SignalClassificationSchema,
  severity: ThreatSeveritySchema,
  sunkCostRisk: z.number().min(0).max(1),
});
export type InnerEventRecord = z.infer<typeof InnerEventRecordSchema>;

export const SessionMemoryRecordSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  scope: z.string().min(1),
  sessionId: z.string().min(1),
  epochId: z.string().min(1),
  layer: z.literal('middle'),
  version: z.number().int().positive(),
  activePathway: PathwayActionSchema,
  phase: ExecutionPhaseSchema,
  eventIds: z.array(z.string().min(1)),
  checkpointSummary: z.string().min(1).max(1000),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
});
export type SessionMemoryRecord = z.infer<typeof SessionMemoryRecordSchema>;

export const OuterThemeRecordSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  scope: z.string().min(1),
  layer: z.literal('outer'),
  version: z.number().int().positive(),
  themeKey: z.string().min(1),
  interpretation: z.string().min(1).max(1000),
  status: EpistemicStatusSchema,
  supportingRefs: z.array(z.string().min(1)),
  counterevidenceRefs: z.array(z.string().min(1)).default([]),
  supersedesId: z.string().min(1).nullable().default(null),
  epochIds: z.array(z.string().min(1)).min(1),
  createdAt: z.string().datetime(),
});
export type OuterThemeRecord = z.infer<typeof OuterThemeRecordSchema>;

export const LoopStatsSnapshotSchema = z.object({
  scope: z.string().min(1),
  epochId: z.string().min(1),
  sampleSize: z.number().int().nonnegative(),
  minSampleThreshold: z.number().int().positive().default(5),
  concerningRate: z.number().min(0).max(1).nullable(),
  interestingRate: z.number().min(0).max(1).nullable(),
  pivotRate: z.number().min(0).max(1).nullable(),
  meanSunkCostRisk: z.number().min(0).max(1).nullable(),
  challengedThemeCount: z.number().int().nonnegative(),
  status: z.enum(['sufficient', 'unknown']),
});
export type LoopStatsSnapshot = z.infer<typeof LoopStatsSnapshotSchema>;

export const PathwayCandidateSchema = z.object({
  action: PathwayActionSchema,
  score: z.number().min(0).max(1),
  rationale: z.string().min(1),
  invocable: z.boolean(),
  requiresHumanApproval: z.boolean().default(false),
});
export type PathwayCandidate = z.infer<typeof PathwayCandidateSchema>;

export const PathwayEvaluationSchema = z.object({
  eventId: z.string().min(1),
  classification: SignalClassificationSchema,
  severity: ThreatSeveritySchema,
  sunkCostRisk: z.number().min(0).max(1),
  recommended: PathwayActionSchema,
  alternatives: z.array(PathwayCandidateSchema).min(1),
  tieBreakerApplied: z.string().nullable(),
});
export type PathwayEvaluation = z.infer<typeof PathwayEvaluationSchema>;

/** Canonical row contract for the PostgreSQL `Metacognitive_observations` table. */
export const MetacognitiveObservationSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(SCHEMA_VERSION),
  scope: z.string().min(1),
  sessionId: z.string().min(1),
  epochId: z.string().min(1),
  layer: LoopLayerSchema,
  version: z.number().int().positive(),
  classification: SignalClassificationSchema.nullable(),
  severity: ThreatSeveritySchema.nullable(),
  pathwayAction: PathwayActionSchema.nullable(),
  sunkCostRisk: z.number().min(0).max(1).nullable(),
  epistemicStatus: EpistemicStatusSchema,
  evidenceDigest: z.string().min(1),
  numericFeatures: z.record(z.string(), z.number().finite()).default({}),
  metadata: z.record(z.string(), z.unknown()).default({}),
  observedAt: z.string().datetime(),
});
export type MetacognitiveObservation = z.infer<typeof MetacognitiveObservationSchema>;

export const TransitionAuditEntrySchema = z.object({
  revision: z.number().int().nonnegative(),
  idempotencyKey: z.string().min(1),
  fromPhase: ExecutionPhaseSchema,
  toPhase: ExecutionPhaseSchema,
  action: PathwayActionSchema,
  eventId: z.string().min(1).nullable(),
  reason: z.string().min(1),
  at: z.string().datetime(),
});
export type TransitionAuditEntry = z.infer<typeof TransitionAuditEntrySchema>;

export const MetacognitiveStateSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  scope: z.string().min(1),
  sessionId: z.string().min(1),
  epochId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  phase: ExecutionPhaseSchema,
  activePathway: PathwayActionSchema,
  sunkCostSteps: z.number().int().nonnegative(),
  consecutiveFailures: z.number().int().nonnegative(),
  pivotCount: z.number().int().nonnegative(),
  appliedKeys: z.array(z.string().min(1)),
  audit: z.array(TransitionAuditEntrySchema),
});
export type MetacognitiveState = z.infer<typeof MetacognitiveStateSchema>;

export const StateCommandSchema = z.object({
  idempotencyKey: z.string().min(1),
  expectedRevision: z.number().int().nonnegative(),
  targetPhase: ExecutionPhaseSchema,
  action: PathwayActionSchema,
  eventId: z.string().min(1).nullable().default(null),
  failureObserved: z.boolean().default(false),
  reason: z.string().min(1).max(500),
  at: z.string().datetime(),
});
export type StateCommand = z.infer<typeof StateCommandSchema>;
