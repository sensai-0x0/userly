import { and, asc, desc, eq, lt, type SQL } from 'drizzle-orm';
import type { DbConnection } from '../client.ts';
import {
  epistemicClaims,
  metacognitiveObservations,
  sessionCheckpoints,
} from '../schema/memory.ts';

export type LoopLayer = 'inner' | 'middle' | 'outer';
export type SignalClassification = 'interesting' | 'concerning' | 'neutral';
export type ThreatSeverity = 'low' | 'medium' | 'high' | 'critical';
export type PathwayAction = 'continue' | 'pivot' | 'hedge' | 'escalate' | 'abstain' | 'rollback';
export type EpistemicStatus = 'provisional' | 'challenged' | 'validated' | 'superseded' | 'unknown';

export interface MetacognitiveObservationInput {
  readonly id: string;
  readonly schemaVersion: string;
  readonly scope: string;
  readonly sessionId: string;
  readonly epochId: string;
  readonly layer: LoopLayer;
  readonly version: number;
  readonly classification: SignalClassification | null;
  readonly severity: ThreatSeverity | null;
  readonly pathwayAction: PathwayAction | null;
  readonly sunkCostRisk: number | null;
  readonly epistemicStatus: EpistemicStatus;
  readonly evidenceDigest: string;
  readonly numericFeatures: Record<string, number>;
  readonly metadata: Record<string, unknown>;
  readonly observedAt: string;
}

export interface ObservationFilter {
  readonly scope: string;
  readonly epochId?: string;
  readonly sessionId?: string;
  readonly layer?: LoopLayer;
  readonly limit?: number;
}

export interface EpistemicClaimInput {
  readonly claimId: string;
  readonly version: number;
  readonly scope: string;
  readonly subject: string;
  readonly claim: string;
  readonly claimType: 'observation' | 'inference' | 'hypothesis' | 'rule' | 'verified_result';
  readonly status: 'provisional' | 'supported' | 'challenged' | 'unknown' | 'validated' | 'superseded';
  readonly supportingEvidenceRefs?: string[];
  readonly counterevidenceRefs?: string[];
  readonly sourceVersions?: string[];
  readonly confidence: { kind: string; value: number | null; basis: string };
  readonly sampleSize?: number | null;
  readonly applicability: string;
  readonly limitations: string;
  readonly supersedesId?: string | null;
  readonly owner: string;
  readonly embedding?: number[] | null;
  readonly reviewAt?: string | null;
}

export interface SessionCheckpointInput {
  readonly id: string;
  readonly schemaVersion: string;
  readonly scope: string;
  readonly sessionId: string;
  readonly epochId: string;
  readonly revision: number;
  readonly phase: string;
  readonly activePathway: string;
  readonly eventIds: string[];
  readonly checkpointSummary: string;
  readonly stateSnapshot: Record<string, unknown>;
  readonly expiresAt?: string | null;
}

/**
 * PII-free Drizzle repository for the `memory` schema:
 * - Append-only 3-loop `metacognitive_observations` (compatible with `ObservationPort`)
 * - Append-only `epistemic_claims` ledger
 * - TTL-bounded `session_checkpoints`
 */
export class DrizzleMemoryStore {
  readonly #conn: DbConnection;

  constructor(conn: DbConnection) {
    this.#conn = conn;
  }

  async appendObservation(record: MetacognitiveObservationInput): Promise<void> {
    await this.#conn.db.insert(metacognitiveObservations).values({
      id: record.id,
      schemaVersion: record.schemaVersion,
      scope: record.scope,
      sessionId: record.sessionId,
      epochId: record.epochId,
      layer: record.layer,
      version: record.version,
      classification: record.classification,
      severity: record.severity,
      pathwayAction: record.pathwayAction,
      sunkCostRisk: record.sunkCostRisk,
      epistemicStatus: record.epistemicStatus,
      evidenceDigest: record.evidenceDigest,
      numericFeatures: record.numericFeatures,
      metadata: record.metadata,
      observedAt: new Date(record.observedAt),
    });
  }

  async queryObservations(filter: ObservationFilter): Promise<MetacognitiveObservationInput[]> {
    const clauses: SQL[] = [eq(metacognitiveObservations.scope, filter.scope)];
    if (filter.epochId) clauses.push(eq(metacognitiveObservations.epochId, filter.epochId));
    if (filter.sessionId) clauses.push(eq(metacognitiveObservations.sessionId, filter.sessionId));
    if (filter.layer) clauses.push(eq(metacognitiveObservations.layer, filter.layer));

    const baseQuery = this.#conn.db
      .select()
      .from(metacognitiveObservations)
      .where(and(...clauses))
      .orderBy(asc(metacognitiveObservations.observedAt));

    const rows = filter.limit
      ? await baseQuery.limit(Math.max(1, Math.floor(filter.limit)))
      : await baseQuery;

    return rows.map((r) => ({
      id: r.id,
      schemaVersion: r.schemaVersion,
      scope: r.scope,
      sessionId: r.sessionId,
      epochId: r.epochId,
      layer: r.layer as LoopLayer,
      version: r.version,
      classification: (r.classification as SignalClassification | null) ?? null,
      severity: (r.severity as ThreatSeverity | null) ?? null,
      pathwayAction: (r.pathwayAction as PathwayAction | null) ?? null,
      sunkCostRisk: r.sunkCostRisk,
      epistemicStatus: r.epistemicStatus as EpistemicStatus,
      evidenceDigest: r.evidenceDigest,
      numericFeatures: r.numericFeatures,
      metadata: r.metadata,
      observedAt: r.observedAt.toISOString(),
    }));
  }

  async appendClaim(input: EpistemicClaimInput): Promise<void> {
    await this.#conn.db.insert(epistemicClaims).values({
      claimId: input.claimId,
      version: input.version,
      scope: input.scope,
      subject: input.subject,
      claim: input.claim,
      claimType: input.claimType,
      status: input.status,
      supportingEvidenceRefs: input.supportingEvidenceRefs ?? [],
      counterevidenceRefs: input.counterevidenceRefs ?? [],
      sourceVersions: input.sourceVersions ?? [],
      confidence: input.confidence,
      sampleSize: input.sampleSize ?? null,
      applicability: input.applicability,
      limitations: input.limitations,
      supersedesId: input.supersedesId ?? null,
      owner: input.owner,
      embedding: input.embedding ?? null,
      reviewAt: input.reviewAt ? new Date(input.reviewAt) : null,
    });
  }

  async listClaims(scope: string, subject?: string) {
    const clauses: SQL[] = [eq(epistemicClaims.scope, scope)];
    if (subject) clauses.push(eq(epistemicClaims.subject, subject));

    return this.#conn.db
      .select()
      .from(epistemicClaims)
      .where(and(...clauses))
      .orderBy(asc(epistemicClaims.claimId), asc(epistemicClaims.version));
  }

  async saveCheckpoint(input: SessionCheckpointInput): Promise<void> {
    await this.#conn.db.insert(sessionCheckpoints).values({
      id: input.id,
      schemaVersion: input.schemaVersion,
      scope: input.scope,
      sessionId: input.sessionId,
      epochId: input.epochId,
      revision: input.revision,
      phase: input.phase,
      activePathway: input.activePathway,
      eventIds: input.eventIds,
      checkpointSummary: input.checkpointSummary,
      stateSnapshot: input.stateSnapshot,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    });
  }

  async getLatestCheckpoint(scope: string, sessionId: string) {
    const [row] = await this.#conn.db
      .select()
      .from(sessionCheckpoints)
      .where(and(eq(sessionCheckpoints.scope, scope), eq(sessionCheckpoints.sessionId, sessionId)))
      .orderBy(desc(sessionCheckpoints.revision))
      .limit(1);
    return row ?? null;
  }

  async purgeExpiredCheckpoints(now: Date = new Date()): Promise<number> {
    const deleted = await this.#conn.db
      .delete(sessionCheckpoints)
      .where(lt(sessionCheckpoints.expiresAt, now))
      .returning({ id: sessionCheckpoints.id });
    return deleted.length;
  }
}
