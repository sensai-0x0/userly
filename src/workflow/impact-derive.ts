// Pure derivation of the Product Impact trace (impact-1) from one project. Reads saved artifacts,
// reviews, phase states and consent at the caller's clock. Never writes and never infers: a state
// without a record behind it is UNKNOWN, UNASSESSED or a blocker that names what is missing.
import type { ArtifactKind } from './artifacts.ts';
import {
  artifactWriter, producerOf, transitionsOf, workflow,
  type Artifact, type PhaseId, type PrincipalRole, type Project, type Transition,
} from './contracts.ts';
import type { ExecutionState } from './execution.ts';
import {
  impactContractVersion, stepDefinitions, stepOf, traceSteps,
  type ArtifactReference, type AvailableAction, type Blocker, type ImpactTrace, type TraceNode, type TraceStep,
} from './impact.ts';
import { assessSupport } from './impact-evidence.ts';
import {
  isActive, isApproved, kindLabel, latestActive, recordContext, reviewable, trusted, usability, type RecordContext,
} from './impact-records.ts';
import type { OutcomeMeasurement } from './outcomes.ts';
import { upstreamOf } from './propagation.ts';

export interface DeriveOptions {
  /** Evaluation time. Consent expiry is judged at this instant. */
  readonly now: string;
  readonly role: PrincipalRole;
  /** Outcome measurements (outcome-1) for this project. Absent means none are recorded. */
  readonly measurements?: readonly OutcomeMeasurement[];
}

interface Context extends RecordContext {
  readonly role: PrincipalRole;
  readonly measurements: readonly OutcomeMeasurement[];
}

/** A needed kind is met when its latest active artifact is reviewed at its digest and usable. */
function needMet(ctx: Context, kind: ArtifactKind): boolean {
  const latest = latestActive(ctx, kind);
  return latest !== undefined && trusted(ctx, latest);
}

const stateOf = (ctx: Context, kind: ArtifactKind) => ctx.project.phases[producerOf(kind)].state;

interface Placed { readonly transition: Transition; readonly phase: PhaseId }

/** The last artifact an author writes in a phase: artifact-less transitions (live capture) belong to its step. */
function lastWrittenKind(phase: PhaseId): ArtifactKind {
  return transitionsOf(phase).filter((item) => item.role === 'author' && item.artifact).at(-1)!.artifact!;
}

/** Transitions of a step that can be taken from the current phase states: writes and reviews of its kinds. */
function currentTransitions(ctx: Context, step: TraceStep): Placed[] {
  const kinds: readonly ArtifactKind[] = stepDefinitions[step].kinds;
  return [...new Set(kinds.map(producerOf))].flatMap((phase) => transitionsOf(phase)
    .filter((transition) => kinds.includes(transition.artifact ?? lastWrittenKind(phase)))
    .filter((transition) => transition.from === ctx.project.phases[phase].state)
    .map((transition) => ({ transition, phase })));
}

/**
 * Settled: reviewed at its digest (or recorded, when the workflow has no separate review for its
 * kind) and still usable — inputs current and consent valid, as the gate's `usable` requires.
 */
const isSettled = (ctx: Context, artifact: Artifact) =>
  (isApproved(artifact) || !reviewable(artifact.kind)) && usability(ctx, artifact) === 'ok';

/** A review the gate would hold because the artifact under review is no longer usable. */
function reviewTargetUnusable(ctx: Context, transition: Transition): boolean {
  if (transition.role !== 'reviewer' || !transition.artifact) return false;
  const target = latestActive(ctx, transition.artifact);
  return target === undefined || usability(ctx, target) !== 'ok';
}

function reviewOf(ctx: Context, artifact: Artifact): ArtifactReference['review'] {
  if (!reviewable(artifact.kind)) return null;
  if (isApproved(artifact)) return 'APPROVED';
  const state = ctx.project.phases[artifact.phase].state;
  const awaiting = transitionsOf(artifact.phase).some((item) => item.role === 'reviewer' && item.from === state && item.artifact === artifact.kind);
  return awaiting ? 'IN_REVIEW' : 'DRAFT';
}

function historyOf(ctx: Context, artifact: Artifact): string[] {
  const history: string[] = [];
  let previous = artifact.revises;
  while (previous && !history.includes(previous)) {
    history.push(previous);
    previous = ctx.byId.get(previous)?.revises;
  }
  return history;
}

function referenceOf(ctx: Context, artifact: Artifact): ArtifactReference {
  const { id, kind, phase, revision, digest, author, createdAt, inputs } = artifact;
  const state = usability(ctx, artifact);
  return {
    id, kind, phase, revision, digest, author, createdAt, inputs: [...inputs],
    review: reviewOf(ctx, artifact), freshness: state === 'stale' || state === 'unresolved' ? 'STALE' : 'CURRENT',
    history: historyOf(ctx, artifact),
  };
}

function unavailableReason(ctx: Context, transition: Transition): string | null {
  if (ctx.project.mode !== 'fixture') return 'Commands run only for synthetic fixture projects on this service.';
  if (transition.external) return 'This action has effects outside Userly and is blocked in this runtime.';
  if (ctx.role === 'operator') return 'Operator credentials cannot run workflow commands.';
  if (ctx.role !== transition.role) return transition.role === 'reviewer' ? 'Needs an independent human reviewer.' : 'Needs an author.';
  const missing = (transition.needs ?? []).filter((kind) => !needMet(ctx, kind));
  if (missing.length) return 'Needs a reviewed, current ' + missing.map(kindLabel).join(', ') + '.';
  if (reviewTargetUnusable(ctx, transition)) {
    return 'The artifact relies on superseded inputs or consent that is no longer current, so the gate would hold this review.';
  }
  return null;
}

function actionsOf(ctx: Context, step: TraceStep): AvailableAction[] {
  return currentTransitions(ctx, step).map(({ transition, phase }) => {
    const reason = unavailableReason(ctx, transition);
    return {
      action: transition.action, phase, stage: transition.stage, role: transition.role,
      artifact: transition.artifact ?? null, enabled: reason === null, unavailableBecause: reason,
    };
  });
}

/** Role-agnostic: could anyone with the right role move this step forward now? */
const canProceed = (ctx: Context, transition: Transition) =>
  !transition.external && (transition.needs ?? []).every((kind) => needMet(ctx, kind)) && !reviewTargetUnusable(ctx, transition);

function waitingBlockers(ctx: Context, step: TraceStep, kind: ArtifactKind): Blocker[] {
  const writer = artifactWriter(kind);
  const phase = producerOf(kind);
  const state = stateOf(ctx, kind);
  const other = (target: ArtifactKind) => (stepOf(target) === step ? null : stepOf(target));
  if (writer.from === state) {
    return (writer.needs ?? []).filter((need) => !needMet(ctx, need)).map((need) => ({
      code: 'MISSING_PREREQUISITE', step: other(need), kinds: [need],
      message: 'Needs a reviewed, current ' + kindLabel(need) + ' (' + stepDefinitions[stepOf(need)].label + ').',
    }));
  }
  const before = transitionsOf(phase).find((item) => item.to === writer.from);
  const target = before?.artifact;
  return [{
    code: 'AWAITING_UPSTREAM', step: target ? other(target) : null, kinds: target ? [target] : [],
    message: workflow[phase].label + ' must reach "' + writer.from.replaceAll('_', ' ') + '" before the ' + kindLabel(kind) + ' can be recorded.',
  }];
}

function blockersOf(ctx: Context, step: TraceStep, active: readonly Artifact[], superseded: number): Blocker[] {
  const kinds: readonly ArtifactKind[] = stepDefinitions[step].kinds;
  const written = new Set(active.map(({ kind }) => kind));
  const blockers = kinds.filter((kind) => !written.has(kind)).flatMap((kind) => waitingBlockers(ctx, step, kind));
  if (active.some((artifact) => usability(ctx, artifact) === 'consent')) {
    blockers.push({ code: 'CONSENT_REQUIRED', step: null, kinds: active.filter((item) => usability(ctx, item) === 'consent').map(({ kind }) => kind),
      message: 'Evidence relies on consent that is missing, revoked or expired.' });
  }
  if (!active.length && superseded > 0) {
    blockers.push({ code: 'STALE_INPUT', step: null, kinds: [],
      message: 'Earlier work here was superseded by an upstream change. Redo it from the current inputs.' });
  }
  if (stepDefinitions[step].requiresMeasurement && !ctx.measurements.length) {
    blockers.push({ code: 'NOT_CONNECTED', step: null, kinds: [],
      message: 'No analytics source is connected, so outcomes cannot be measured here.' });
  }
  if (step === 'evidence' && ctx.project.mode === 'research') {
    blockers.push({ code: 'NOT_CONNECTED', step: null, kinds: [],
      message: 'Real-source evidence ingestion is not connected to this service.' });
  }
  return blockers;
}

function executionOf(ctx: Context, step: TraceStep, active: readonly Artifact[]): [ExecutionState, string] {
  if (!active.length) return ['INACTIVE', 'Nothing is recorded on this step yet.'];
  const kinds: readonly ArtifactKind[] = stepDefinitions[step].kinds;
  const complete = kinds.every((kind) => active.some((item) => item.kind === kind && isSettled(ctx, item)));
  if (complete && stepDefinitions[step].requiresMeasurement && !ctx.measurements.length) {
    return ['ACTIVE', 'The plan is reviewed, but no measurements are recorded.'];
  }
  if (complete && active.every((item) => isSettled(ctx, item))) {
    return ['FINISHED', 'Every artifact on this step is recorded, reviewed where the workflow reviews it, and still usable.'];
  }
  return ['ACTIVE', 'Some artifacts on this step are recorded and others are still open.'];
}

function integrationOf(ctx: Context, step: TraceStep): [TraceNode['integration'], string] {
  if (step === 'outcome') {
    return ctx.measurements.length
      ? ['DEGRADED', 'Measurements are entered manually. No analytics source is connected.']
      : ['DISCONNECTED', 'No analytics source is connected.'];
  }
  if (step === 'evidence' && ctx.project.mode === 'research') return ['DISCONNECTED', 'Real-source evidence is not connected.'];
  return ['NOT_REQUIRED', 'Recorded manually in Userly.'];
}

function deriveNode(ctx: Context, step: TraceStep): TraceNode {
  const definition = stepDefinitions[step];
  const kinds: readonly ArtifactKind[] = definition.kinds;
  const all = ctx.project.artifacts.filter((item) => kinds.includes(item.kind));
  const active = all.filter(isActive);
  const references = active.map((item) => referenceOf(ctx, item));
  const [execution, executionBecause] = executionOf(ctx, step, active);
  const [evidenceSupport, supportBecause] = assessSupport(ctx, step, active, ctx.measurements);
  const blockers = blockersOf(ctx, step, active, all.length - active.length);
  const current = currentTransitions(ctx, step).map(({ transition }) => transition);
  const writable = current.some((item) => item.role === 'author' && canProceed(ctx, item));
  const reviewing = current.some((item) => item.role === 'reviewer' && canProceed(ctx, item));
  const [readiness, readinessBecause]: [TraceNode['readiness'], string] =
    execution === 'FINISHED' ? ['READY', 'Finished. Later steps can build on it.']
      : writable ? ['READY', 'An author can record the next artifact now.']
        : reviewing ? ['PENDING', 'Waiting for an independent reviewer.']
          : ['BLOCKED', blockers.map(({ message }) => message).join(' ') || 'Nothing can move this step forward yet.'];
  const reviewed = references.flatMap(({ review: state }) => (state === null ? [] : [state]));
  const review = !reviewed.length ? null : reviewed.includes('IN_REVIEW') ? 'IN_REVIEW'
    : reviewed.every((state) => state === 'APPROVED') ? 'APPROVED' : 'DRAFT';
  const freshness = references.some((item) => item.freshness === 'STALE') || (!references.length && all.length > 0) ? 'STALE'
    : references.length ? 'CURRENT' : 'UNKNOWN';
  const [integration, integrationBecause] = integrationOf(ctx, step);
  return {
    step, label: definition.label, purpose: definition.purpose,
    execution, readiness, evidenceSupport, review, freshness, integration,
    because: {
      execution: executionBecause, readiness: readinessBecause, evidenceSupport: supportBecause,
      review: review === null ? (references.length ? 'These artifacts are reviewed through a later step.' : 'No artifact is recorded.') : review === 'APPROVED' ? 'Reviewed at the current digest.'
        : review === 'IN_REVIEW' ? 'An independent reviewer can review it now.' : 'Not yet ready for review.',
      freshness: freshness === 'STALE' ? 'Built on inputs that were superseded.' : freshness === 'CURRENT'
        ? 'Built on current inputs.' : 'Nothing recorded to judge.',
      integration: integrationBecause,
    },
    dependsOn: traceSteps.filter((other) => other !== step && kinds.some((kind) => upstreamOf(kind).some((input) => stepOf(input) === other))),
    artifacts: references,
    supersededCount: all.length - active.length,
    blockers: readiness === 'BLOCKED' && !blockers.length
      ? [{ code: 'AWAITING_UPSTREAM', step: null, kinds: [], message: readinessBecause }] : blockers,
    actions: actionsOf(ctx, step),
  };
}

function recommend(ctx: Context, nodes: readonly TraceNode[]): ImpactTrace['recommended'] {
  const pick = (readiness: TraceNode['readiness'], role: 'author' | 'reviewer') => {
    for (const node of nodes) {
      if (node.execution === 'FINISHED' || node.readiness !== readiness) continue;
      const transition = currentTransitions(ctx, node.step).map((item) => item.transition)
        .find((item) => item.role === role && canProceed(ctx, item));
      if (transition) return { step: node.step, action: transition.action, role, reason: node.because.readiness };
    }
    return null;
  };
  return pick('READY', 'author') ?? pick('PENDING', 'reviewer');
}

export function deriveTrace(project: Project, options: DeriveOptions): ImpactTrace {
  const ctx: Context = { ...recordContext(project, options.now), role: options.role, measurements: options.measurements ?? [] };
  const nodes = traceSteps.map((step) => deriveNode(ctx, step));
  const count = (test: (node: TraceNode) => boolean) => nodes.filter(test).length;
  return {
    contractVersion: impactContractVersion, projectId: project.id, mode: project.mode, revision: project.revision,
    evaluatedAt: options.now, role: options.role, nodes, recommended: recommend(ctx, nodes),
    counts: {
      finished: count((node) => node.execution === 'FINISHED'),
      ready: count((node) => node.readiness === 'READY' && node.execution !== 'FINISHED'),
      pending: count((node) => node.readiness === 'PENDING'),
      blocked: count((node) => node.readiness === 'BLOCKED'),
      stale: count((node) => node.freshness === 'STALE'),
    },
  };
}
