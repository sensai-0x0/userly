// Product Impact trace contract (impact-1). The trace is a read model over authoritative workflow
// records: every state is derived from saved artifacts, reviews, phase states and consent, never
// stored and never inferred. The research contract `workflow-3` is unchanged (BASELINE.md).
import { z } from 'zod';
import { artifactKind, artifactKinds, digest, identifier, type ArtifactKind } from './artifacts.ts';
import { executionState } from './execution.ts';
import { phaseId, principalRoles, stages } from './machine.ts';

export const impactContractVersion = 'impact-1';

/** The canonical Product Impact steps, in trace order. */
export const traceSteps = [
  'intent', 'assumptions', 'research_plan', 'evidence', 'decision', 'engineering_change', 'delivery', 'outcome',
] as const;
export const traceStep = z.enum(traceSteps);
export type TraceStep = z.infer<typeof traceStep>;

export interface StepDefinition {
  readonly label: string;
  readonly purpose: string;
  /** Artifact kinds recorded on this step. Every kind belongs to exactly one step. */
  readonly kinds: readonly ArtifactKind[];
  /** True when the step finishes only with recorded measurements, not with artifacts alone. */
  readonly requiresMeasurement: boolean;
}

export const stepDefinitions = {
  intent: {
    label: 'Product intent', purpose: 'The decision this research informs, its problem and journey.',
    kinds: ['research_intent'], requiresMeasurement: false,
  },
  assumptions: {
    label: 'Assumptions', purpose: 'A falsifiable hypothesis and how it will be measured.',
    kinds: ['pmf_experiment'], requiresMeasurement: false,
  },
  research_plan: {
    label: 'Research plan', purpose: 'Approved instruments and protocols. Plans are not evidence.',
    kinds: ['survey_instrument', 'usability_protocol'], requiresMeasurement: false,
  },
  evidence: {
    label: 'Evidence', purpose: 'Reviewed readouts of collected research.',
    kinds: ['survey_readout', 'pmf_readout', 'usability_readout'], requiresMeasurement: false,
  },
  decision: {
    label: 'Product decision', purpose: 'A reviewed report whose findings cite evidence.',
    kinds: ['ux_report'], requiresMeasurement: false,
  },
  engineering_change: {
    label: 'Engineering change', purpose: 'Pinned code, the design and the change handed to engineering.',
    kinds: ['snapshot', 'design_brief', 'prototype', 'development_handoff', 'followup_draft'], requiresMeasurement: false,
  },
  delivery: {
    label: 'Delivery', purpose: 'Recorded builds and deployments with commits and verification.',
    kinds: ['build_receipt', 'deployment_plan', 'deployment_receipt'], requiresMeasurement: false,
  },
  outcome: {
    label: 'Measured outcome', purpose: 'How the shipped change is measured, and what was observed.',
    kinds: ['live_plan'], requiresMeasurement: true,
  },
} as const satisfies Record<TraceStep, StepDefinition>;

const stepByKind = new Map<ArtifactKind, TraceStep>(traceSteps.flatMap((step) =>
  stepDefinitions[step].kinds.map((kind) => [kind, step] as const)));

/** The trace step an artifact kind is recorded on. */
export function stepOf(kind: ArtifactKind): TraceStep {
  const step = stepByKind.get(kind);
  if (!step) throw new Error('No trace step records ' + kind);
  return step;
}

/** Structural check: every artifact kind maps to exactly one step. Returns problems. */
export function traceProblems(): string[] {
  const counts = new Map<string, number>();
  for (const step of traceSteps) for (const kind of stepDefinitions[step].kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return artifactKinds.flatMap((kind) => {
    const count = counts.get(kind) ?? 0;
    return count === 1 ? [] : [kind + ': mapped to ' + count + ' steps'];
  });
}

// State dimensions (BASELINE.md, "State reconciliation"). Execution reuses ADR 0003's enum.
export const readinessStates = ['READY', 'PENDING', 'BLOCKED'] as const;
export const evidenceSupportStates = ['SUPPORTED', 'PARTIAL', 'UNSUPPORTED', 'CONTRADICTORY', 'UNASSESSED'] as const;
export const reviewStates = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED'] as const;
export const freshnessStates = ['CURRENT', 'STALE', 'UNKNOWN'] as const;
export const integrationStates = ['CONNECTED', 'DISCONNECTED', 'DEGRADED', 'NOT_REQUIRED'] as const;

/**
 * Canonical values that are part of the contract but never derived by impact-1. ERROR belongs to
 * documentation runs (a gate denial is a hold, not a failure); REJECTED waits for a reject command.
 */
export const reservedStates = { execution: ['ERROR'], review: ['REJECTED'] } as const;

export const readiness = z.enum(readinessStates);
export const evidenceSupport = z.enum(evidenceSupportStates);
export const reviewState = z.enum(reviewStates);
export const freshness = z.enum(freshnessStates);
export const integration = z.enum(integrationStates);

export const blockerCodes = [
  /** A needed upstream artifact is missing or not reviewed at its current digest. */
  'MISSING_PREREQUISITE',
  /** The phase has not reached the state this step's next action starts from. */
  'AWAITING_UPSTREAM',
  /** An input was superseded or the phase was invalidated by a change. */
  'STALE_INPUT',
  /** Evidence relies on consent that is missing, revoked or expired. */
  'CONSENT_REQUIRED',
  /** The step depends on a source that is not connected to Userly. */
  'NOT_CONNECTED',
] as const;
export const blocker = z.strictObject({
  code: z.enum(blockerCodes),
  message: z.string().min(1).max(300),
  /** The step that must change for this blocker to clear, when it is another step. */
  step: traceStep.nullable(),
  kinds: z.array(artifactKind),
});
export type Blocker = z.infer<typeof blocker>;

/** A workflow transition on this step, with why it cannot run now when it cannot. */
export const availableAction = z.strictObject({
  action: identifier,
  phase: phaseId,
  stage: z.enum(stages),
  role: z.enum(principalRoles),
  artifact: artifactKind.nullable(),
  enabled: z.boolean(),
  unavailableBecause: z.string().max(300).nullable(),
}).refine((item) => item.enabled === (item.unavailableBecause === null), 'Disabled actions must say why');
export type AvailableAction = z.infer<typeof availableAction>;

export const artifactReference = z.strictObject({
  id: identifier,
  kind: artifactKind,
  phase: phaseId,
  revision: z.number().int().min(0),
  digest,
  author: identifier,
  createdAt: z.iso.datetime(),
  /** Null when `workflow-3` defines no review for this kind (it is covered by a later review). */
  review: reviewState.nullable(),
  freshness,
  inputs: z.array(identifier),
  /** Earlier revisions this artifact replaced, newest first (the `revises` chain). */
  history: z.array(identifier),
});
export type ArtifactReference = z.infer<typeof artifactReference>;

export const traceNode = z.strictObject({
  step: traceStep,
  label: z.string(),
  purpose: z.string(),
  execution: executionState,
  readiness,
  evidenceSupport,
  review: reviewState.nullable(),
  freshness,
  integration,
  /** A plain-language reason for each derived dimension. */
  because: z.strictObject({
    execution: z.string(), readiness: z.string(), evidenceSupport: z.string(),
    review: z.string(), freshness: z.string(), integration: z.string(),
  }),
  /** Steps whose artifacts this step's writers need or track. Can be cyclic: the research loop is. */
  dependsOn: z.array(traceStep),
  artifacts: z.array(artifactReference),
  supersededCount: z.number().int().min(0),
  blockers: z.array(blocker),
  actions: z.array(availableAction),
}).refine((node) => !(reservedStates.execution as readonly string[]).includes(node.execution), 'ERROR is reserved')
  .refine((node) => node.review !== 'REJECTED', 'REJECTED is reserved')
  .refine((node) => node.readiness !== 'BLOCKED' || node.blockers.length > 0, 'A blocked step must list its blockers')
  .refine((node) => (node.review === null) === node.artifacts.every((item) => item.review === null),
    'Review is null exactly when no active artifact is reviewable');
export type TraceNode = z.infer<typeof traceNode>;

export const recommendation = z.strictObject({
  step: traceStep, action: identifier, role: z.enum(principalRoles), reason: z.string(),
});

export const impactTrace = z.strictObject({
  contractVersion: z.literal(impactContractVersion),
  projectId: identifier,
  mode: z.enum(['fixture', 'research']),
  revision: z.number().int().min(0),
  evaluatedAt: z.iso.datetime(),
  role: z.enum(principalRoles),
  nodes: z.array(traceNode).length(traceSteps.length)
    .refine((items) => items.every(({ step }, index) => step === traceSteps[index]), 'Nodes follow trace order'),
  recommended: recommendation.nullable(),
  counts: z.strictObject({
    finished: z.number().int().min(0), ready: z.number().int().min(0), pending: z.number().int().min(0),
    blocked: z.number().int().min(0), stale: z.number().int().min(0),
  }),
});
export type ImpactTrace = z.infer<typeof impactTrace>;

/** Published structural contract for /contracts and `bun run contracts`. */
export function impactContract() {
  return {
    version: impactContractVersion,
    steps: traceSteps.map((step) => ({ step, ...stepDefinitions[step] })),
    states: {
      execution: executionState.options, readiness: readinessStates, evidenceSupport: evidenceSupportStates,
      review: reviewStates, freshness: freshnessStates, integration: integrationStates,
    },
    reserved: reservedStates,
    blockerCodes,
    trace: z.toJSONSchema(impactTrace),
  } as const;
}
