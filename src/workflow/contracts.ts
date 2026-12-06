// Wire and storage contracts for the research workflow. Every persisted project, journal entry
// and gate result is validated against the state model in ./machine.ts.
import { z } from 'zod';
import { documentContractVersion } from './documents.ts';
import { registeredEvidence, registerEvidenceInput } from './evidence.ts';
import { executionStates, legalReasons, primaryTransitions } from './execution.ts';
import { exceptionCatalogue } from './exceptions.ts';
import { lifecycleStages, stageDefinitions } from './lifecycle.ts';
import {
  artifactContracts, artifactKind, checkpoint, digest, identifier, items, label, researchIntentInput, text,
} from './artifacts.ts';
import {
  actorRoles, describeWorkflow, gateIds, phaseCommands, phaseId, phases, phaseStatuses, stages, workflow, workflowVersion,
  type PhaseId,
} from './machine.ts';

export * from './artifacts.ts';
export * from './machine.ts';
export * from './lifecycle.ts';
export * from './execution.ts';
export * from './exceptions.ts';
export * from './evidence.ts';

const timestamp = z.iso.datetime();
const revision = z.number().int().min(0);

export const projectInput = z.strictObject({ id: identifier, name: label, mode: z.enum(['fixture', 'research']) });
export const eventInput = z.strictObject({
  key: identifier, expectedRevision: revision,
  phase: phaseId, action: identifier, data: z.unknown(),
  inputs: z.array(identifier).max(100).default([]),
});
export const consentInput = z.strictObject({
  id: identifier, protocolId: identifier, authorityRef: identifier, expiresAt: timestamp,
});
export const reviewInput = checkpoint;
export const revisionInput = z.strictObject({ rationale: text });
export const reviseArtifactInput = checkpoint.extend({ replacement: z.unknown() });
export const withdrawalInput = z.strictObject({ consentId: identifier, rationale: text });
export const suggestionInput = z.strictObject({ phase: phaseId, expectedRevision: revision });
export const suggestionOutput = z.strictObject({
  suggestions: items, openQuestions: z.array(text).max(15), decisionSummary: text,
  considerations: z.array(text).max(8),
});
const assistanceTrace = z.strictObject({
  id: z.uuid(), provider: label, source: z.enum(['deterministic', 'model']), phase: phaseId,
  revision, startedAt: timestamp, finishedAt: timestamp,
  steps: z.array(z.strictObject({
    step: z.enum(['prepare_context', 'request_suggestions', 'validate_output']),
    outcome: z.enum(['complete', 'failed']),
  })).min(1).max(3),
});
export const assistanceResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('complete'), trace: assistanceTrace, untrusted: z.literal(true), output: suggestionOutput }),
  z.strictObject({ status: z.literal('failed'), trace: assistanceTrace, code: z.enum(['PROVIDER_FAILED', 'INVALID_OUTPUT']) }),
]);

export const actorSchema = z.strictObject({
  id: identifier, role: z.enum(actorRoles), kind: z.enum(['human', 'agent']).optional(),
});

/** Per-phase state record. The state must be one the phase machine declares. */
const phaseStateSchema = (phase: PhaseId) => z.strictObject({
  state: z.enum(workflow[phase].states as unknown as [string, ...string[]]),
  artifactIds: z.array(identifier),
  stale: z.literal(true).optional(),
});

export const artifactSchema = z.strictObject({
  id: identifier, kind: artifactKind, phase: phaseId, revision, author: identifier,
  digest, inputs: z.array(identifier), data: z.unknown(), createdAt: timestamp,
  supersededBy: revision.optional(),
  revises: identifier.optional(), revisionReason: text.optional(),
  review: z.strictObject({ actor: identifier, digest, revision, at: timestamp }).optional(),
}).superRefine((artifact, context) => {
  if (!artifactContracts[artifact.kind].safeParse(artifact.data).success) {
    context.addIssue({ code: 'custom', path: ['data'], message: 'Artifact data does not match its kind' });
  }
});

export const consentSchema = consentInput.extend({ phase: phaseId, revoked: z.literal(true).optional() });

export const projectSchema = projectInput.extend({
  revision,
  policyVersion: z.literal(workflowVersion),
  phases: z.strictObject(Object.fromEntries(phases.map((phase) => [phase, phaseStateSchema(phase)])) as {
    [P in PhaseId]: ReturnType<typeof phaseStateSchema> }),
  artifacts: z.array(artifactSchema),
  consents: z.array(consentSchema),
  evidence: z.array(registeredEvidence).optional(),
});

const legacyProjectSchema = projectSchema.extend({
  policyVersion: z.literal('workflow-2').optional(),
  phases: projectSchema.shape.phases.omit({ ideation: true, deployment: true }),
});

export const storedProjectSchema = z.union([projectSchema, legacyProjectSchema.transform((previous) => ({
  ...previous, policyVersion: workflowVersion,
  phases: {
    ...previous.phases,
    ideation: { state: workflow.ideation.initial, artifactIds: [] },
    deployment: { state: workflow.deployment.initial, artifactIds: [] },
  },
}))]);

export const journalEntrySchema = z.strictObject({
  revision: z.number().int().min(1), phase: phaseId, action: identifier, actor: identifier,
  key: identifier, payloadDigest: digest,
  outcome: z.strictObject({
    state: z.string(), artifactId: identifier.optional(), digest: digest.optional(), stale: z.array(phaseId),
    supersededArtifactIds: z.array(identifier).optional(),
    revisedArtifactId: identifier.optional(),
  }),
  at: timestamp,
});

export const gateStatuses = ['PASS', 'HOLD', 'BLOCK'] as const;
export const impactSchema = z.strictObject({ stalePhases: z.array(phaseId), supersededArtifactIds: z.array(identifier) });
export const gateResultSchema = z.strictObject({
  gateId: z.enum(gateIds), phase: phaseId, action: identifier, stage: z.enum(stages).nullable(),
  status: z.enum(gateStatuses), reasons: z.array(z.string()), missing: z.array(z.string()),
  next: z.array(identifier), inputDigest: digest, policyVersion: z.literal(workflowVersion),
  impact: impactSchema,
});

export type ProjectInput = z.infer<typeof projectInput>;
export type Command = z.infer<typeof eventInput>;
export type Actor = z.infer<typeof actorSchema>;
export type Artifact = z.infer<typeof artifactSchema>;
export type Consent = z.infer<typeof consentSchema>;
export type PhaseState = { state: string; artifactIds: string[]; stale?: true };
export type Project = Omit<z.infer<typeof projectSchema>, 'phases'> & { phases: Record<PhaseId, PhaseState> };
export type JournalEntry = z.infer<typeof journalEntrySchema>;
export type GateStatus = (typeof gateStatuses)[number];
export type GateResult = z.infer<typeof gateResultSchema>;
export type AssistanceResponse = z.infer<typeof assistanceResponse>;

export function lifecycleContract() {
  return {
    id: 'ux-research-lifecycle', version: workflowVersion,
    phaseOrder: phases, phaseStatuses, actionStages: stages, roles: actorRoles,
    completionPhase: 'deployment', postDeploymentPhase: 'live',
    phases: describeWorkflow(),
    documentation: documentationContract(),
    change: {
      action: 'revise_artifact', target: 'active artifact ID and digest',
      concurrency: 'expected project revision', impact: z.toJSONSchema(impactSchema),
    },
  } as const;
}

export function apiContract() {
  return {
    version: workflowVersion,
    workflow: describeWorkflow(),
    lifecycle: lifecycleContract(),
    commands: phaseCommands,
    requests: {
      project: z.toJSONSchema(projectInput), event: z.toJSONSchema(eventInput), review: z.toJSONSchema(reviewInput),
      consent: z.toJSONSchema(consentInput), withdrawal: z.toJSONSchema(withdrawalInput),
      reviseArtifact: z.toJSONSchema(reviseArtifactInput),
      revision: z.toJSONSchema(revisionInput), suggestion: z.toJSONSchema(suggestionInput),
      researchIntent: z.toJSONSchema(researchIntentInput),
      registerEvidence: z.toJSONSchema(registerEvidenceInput),
    },
    responses: {
      gate: z.toJSONSchema(gateResultSchema), journal: z.toJSONSchema(journalEntrySchema),
      assistance: z.toJSONSchema(assistanceResponse),
    },
    artifacts: Object.fromEntries(Object.entries(artifactContracts).map(([kind, schema]) => [kind, z.toJSONSchema(schema)])),
  };
}

/** The user-facing documentation lifecycle layered over the research phases (ADR 0003). */
export function documentationContract() {
  return {
    version: documentContractVersion,
    stageOrder: lifecycleStages,
    stages: stageDefinitions,
    executionStates,
    legalReasons,
    primaryTransitions,
    exceptions: exceptionCatalogue,
  } as const;
}
