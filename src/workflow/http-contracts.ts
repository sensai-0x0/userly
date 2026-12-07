import { z } from 'zod';
import {
  actorRoles, artifactContracts, artifactKind, artifactSchema, principalRoles, eventInput, gateResultSchema, identifier, journalEntrySchema,
  phaseId, phases, phaseStatuses, projectInput, projectSchema, stages, workflowVersion, gateIds,
  assistanceResponse, suggestionInput, phaseStatus, workflow, registeredEvidence,
} from './contracts.ts';
import { modelAvailability } from '../llm/catalog.ts';
import { impactTrace, traceNode } from './impact.ts';
import { deliveryResponse } from './impact-delivery.ts';
import { impactEventsResponse } from './impact-events.ts';
import { affectedResponse, changesResponse, relationshipsResponse } from './impact-graph.ts';
import { intelligenceRequest, intelligenceResponse } from './impact-intelligence.ts';
import { measurementInput, outcomeMeasurement, outcomesResponse } from './outcomes.ts';
import { stageHttpContract } from './stage-http-contracts.ts';
import { readinessResponse } from './llm-http-contracts.ts';
import { projectCatalogContract } from './project-catalog.ts';

export const apiPrefix = '/api/v1';

const revision = projectSchema.shape.revision;
const tally = z.number().int().nonnegative();
const optionalCursor = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable();
const cursorParam = z.string().regex(/^\d{1,16}$/).transform(Number).pipe(z.number().int().nonnegative());
const limit = z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional();
export const pageQuery = z.strictObject({ after: cursorParam.optional(), limit });
export const artifactQuery = z.strictObject({
  phase: phaseId.optional(), kind: artifactKind.optional(), status: z.enum(['all', 'active', 'superseded']).optional(),
  beforeRevision: cursorParam.optional(), limit,
});

export const apiError = z.strictObject({ code: z.string(), message: z.string(), missing: z.array(z.string()) });
export const healthResponse = z.strictObject({ status: z.literal('ok'), policyVersion: z.literal(workflowVersion) });
export { readinessResponse };
export type ReadinessResponse = z.infer<typeof readinessResponse>;
export const fixtureProjectInput = projectInput.extend({ mode: z.literal('fixture') });

const projectRecord = projectInput.extend({ revision });
const phaseSummary = z.strictObject({
  phase: phaseId, label: z.string(), gate: z.enum(gateIds), scope: z.enum(['poc', 'post-poc']),
  state: z.string(), status: z.enum(phaseStatuses), stale: z.boolean(), artifactCount: tally,
}).refine((record) => {
  const definition = workflow[record.phase];
  const states: readonly string[] = definition.states;
  return states.includes(record.state) && record.status === phaseStatus(record.phase, record.state) &&
    record.gate === definition.gate && record.scope === definition.scope;
}, 'Phase state and status must match the lifecycle definition');
export const projectSummary = z.strictObject({
  project: projectRecord, policyVersion: z.literal(workflowVersion), actorRole: z.enum(principalRoles),
  phases: z.array(phaseSummary).length(phases.length).refine((items) => items.every(({ phase }, index) => phase === phases[index])),
  counts: z.strictObject({
    completePhases: tally, awaitingReview: tally, stalePhases: tally,
    activeArtifacts: tally, supersededArtifacts: tally,
  }),
});

export const artifactHeader = z.strictObject(artifactSchema.shape).omit({ data: true, revisionReason: true });
const artifactRef = artifactHeader.pick({ id: true, kind: true, phase: true, revision: true, supersededBy: true });
export const lineageResponse = z.strictObject({
  revision, artifact: artifactHeader, inputs: z.array(artifactRef), dependents: z.array(artifactRef),
  unresolvedInputs: z.array(identifier),
});
export const artifactPage = z.strictObject({ revision, items: z.array(artifactHeader), nextBeforeRevision: optionalCursor });
export const revisionTarget = z.strictObject({
  revision, artifact: artifactHeader, replacement: z.unknown(),
});

export const phaseDetail = phaseSummary.safeExtend({
  revision, dependencies: z.array(phaseId),
  actions: z.array(z.strictObject({
    action: identifier, stage: z.enum(stages), roles: z.array(z.enum(actorRoles)), allowedForRole: z.boolean(),
    external: z.boolean(), artifact: artifactKind.nullable(), needs: z.array(artifactKind),
  })),
});
export const journalItem = journalEntrySchema.omit({ key: true, payloadDigest: true });
export const journalPage = z.strictObject({ items: z.array(journalItem), nextAfter: optionalCursor });
const auditItem = z.strictObject({
  projectId: identifier, actor: identifier, phase: phaseId, action: identifier,
  status: z.enum(['HOLD', 'BLOCK']), code: z.string(), at: z.iso.datetime(),
});
export const auditPage = z.strictObject({ items: z.array(auditItem), nextAfter: optionalCursor });
/** The caller's own principal, resolved from its bearer token (ADR 0004). */
export const sessionResponse = z.strictObject({
  id: identifier, role: z.enum(principalRoles), projects: z.union([z.literal('*'), z.array(identifier).min(1)]),
});
const reportFinding = artifactContracts.ux_report.shape.findings.element;
export const findingItem = reportFinding.safeExtend({
  artifactId: identifier, artifactDigest: artifactSchema.shape.digest, artifactRevision: revision,
  author: identifier, status: z.enum(['draft', 'approved', 'blocked']),
});
export const findingsResponse = z.strictObject({ revision, items: z.array(findingItem) });
export const commandResponse = z.strictObject({ summary: projectSummary, entry: journalItem, replayed: z.boolean() });

/** One trace step with the lineage of each active artifact on it (impact-1, BE-H08). */
export const impactStepResponse = z.strictObject({
  contractVersion: impactTrace.shape.contractVersion, projectId: identifier, revision,
  evaluatedAt: z.iso.datetime(), role: z.enum(principalRoles), node: traceNode,
  lineage: z.array(z.strictObject({
    artifactId: identifier, href: z.string().startsWith(apiPrefix + '/projects/'),
    inputs: z.array(artifactRef), dependents: z.array(artifactRef), unresolvedInputs: z.array(identifier),
  })),
});

export function httpContract() {
  return {
    prefix: apiPrefix,
    requests: {
      createFixture: z.toJSONSchema(fixtureProjectInput),
      command: z.toJSONSchema(eventInput),
      assistance: z.toJSONSchema(suggestionInput),
      pageQuery: z.toJSONSchema(pageQuery, { io: 'input' }),
      artifactQuery: z.toJSONSchema(artifactQuery, { io: 'input' }),
      impactIntelligence: z.toJSONSchema(intelligenceRequest),
      impactOutcome: z.toJSONSchema(measurementInput, { io: 'input' }),
    },
    responses: {
      health: z.toJSONSchema(healthResponse), readiness: z.toJSONSchema(readinessResponse), project: z.toJSONSchema(projectSummary),
      phase: z.toJSONSchema(phaseDetail), artifacts: z.toJSONSchema(artifactPage), lineage: z.toJSONSchema(lineageResponse),
      journal: z.toJSONSchema(journalPage), audit: z.toJSONSchema(auditPage), gate: z.toJSONSchema(gateResultSchema),
      command: z.toJSONSchema(commandResponse), error: z.toJSONSchema(apiError),
      assistance: z.toJSONSchema(assistanceResponse),
      revisionTarget: z.toJSONSchema(revisionTarget),
      session: z.toJSONSchema(sessionResponse), findings: z.toJSONSchema(findingsResponse),
      evidence: z.toJSONSchema(registeredEvidence),
      models: z.toJSONSchema(modelAvailability),
      impact: z.toJSONSchema(impactTrace), impactStep: z.toJSONSchema(impactStepResponse),
      impactIntelligence: z.toJSONSchema(intelligenceResponse), impactEvents: z.toJSONSchema(impactEventsResponse),
      impactRelationships: z.toJSONSchema(relationshipsResponse), impactAffected: z.toJSONSchema(affectedResponse),
      impactChanges: z.toJSONSchema(changesResponse), impactDelivery: z.toJSONSchema(deliveryResponse),
      impactOutcomes: z.toJSONSchema(outcomesResponse), impactOutcomeRecord: z.toJSONSchema(outcomeMeasurement),
    },
    stages: stageHttpContract(),
    projectCatalog: projectCatalogContract(),
  };
}
