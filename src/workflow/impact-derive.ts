// Pure derivation of the Product Impact trace (impact-1) from one project. Reads saved artifacts,
// reviews, phase states and consent at the caller's clock. Never writes and never infers: a state
// without a record behind it is UNKNOWN, UNASSESSED or a blocker that names what is missing.
import type { ArtifactData, ArtifactKind } from './artifacts.ts';
import {
  artifactWriter, producerOf, transitionsOf, workflow,
  type Artifact, type PhaseId, type PrincipalRole, type Project, type Transition,
} from './contracts.ts';
import type { ExecutionState } from './execution.ts';
import {
  impactContractVersion, stepDefinitions, stepOf, traceSteps,
  type ArtifactReference, type AvailableAction, type Blocker, type ImpactTrace, type TraceNode, type TraceStep,
} from './impact.ts';
import { upstreamOf } from './propagation.ts';

export interface DeriveOptions {
  /** Evaluation time. Consent expiry is judged at this instant. */
  readonly now: string;
  readonly role: PrincipalRole;
}

interface Context extends DeriveOptions {
  readonly project: Project;
  readonly byId: ReadonlyMap<string, Artifact>;
}

type Usability = 'ok' | 'stale' | 'unresolved' | 'consent';

const kindLabel = (kind: ArtifactKind) => kind.replaceAll('_', ' ');
const isActive = (artifact: Artifact) => artifact.supersededBy === undefined;
const isApproved = (artifact: Artifact) => artifact.review?.digest === artifact.digest;

function consentRefs(artifact: Artifact): readonly string[] {
  if (artifact.kind === 'survey_readout' || artifact.kind === 'usability_readout') {
    return (artifact.data as ArtifactData<'survey_readout' | 'usability_readout'>).consentRefs;
  }
  return [];
}

/** Mirrors the gate's `usable` check without throwing: superseded inputs, unresolved inputs, consent. */
function usability(ctx: Context, artifact: Artifact, seen = new Set<string>()): Usability {
  if (seen.has(artifact.id)) return 'ok';
  seen.add(artifact.id);
  if (!isActive(artifact)) return 'stale';
  const now = Date.parse(ctx.now);
  const consentOk = consentRefs(artifact).every((id) => {
    const record = ctx.project.consents.find((item) => item.id === id);
    return record !== undefined && !record.revoked && Date.parse(record.expiresAt) > now;
  });
  if (!consentOk) return 'consent';
  for (const id of artifact.inputs) {
    const source = ctx.byId.get(id);
    if (!source) return 'unresolved';
    const result = usability(ctx, source, seen);
    if (result !== 'ok') return result;
  }
  return 'ok';
}

const activeOf = (ctx: Context, kind: ArtifactKind) => ctx.project.artifacts.filter((item) => item.kind === kind && isActive(item));

/** A needed kind is met when its latest active artifact is reviewed at its digest and usable. */
function needMet(ctx: Context, kind: ArtifactKind): boolean {
  const latest = activeOf(ctx, kind).at(-1);
  return latest !== undefined && isApproved(latest) && usability(ctx, latest) === 'ok';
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

/** Whether `workflow-3` defines a reviewer transition for this kind. */
const reviewable = (kind: ArtifactKind) => transitionsOf(producerOf(kind)).some((item) => item.role === 'reviewer' && item.artifact === kind);

/** Settled: reviewed at its digest, or recorded when the workflow has no separate review for its kind. */
const isSettled = (artifact: Artifact) => isApproved(artifact) || !reviewable(artifact.kind);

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
  !transition.external && (transition.needs ?? []).every((kind) => needMet(ctx, kind));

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
  if (stepDefinitions[step].requiresMeasurement) {
    blockers.push({ code: 'NOT_CONNECTED', step: null, kinds: [],
      message: 'No analytics source is connected, so outcomes cannot be measured here.' });
  }
  if (step === 'evidence' && ctx.project.mode === 'research') {
    blockers.push({ code: 'NOT_CONNECTED', step: null, kinds: [],
      message: 'Real-source evidence ingestion is not connected to this service.' });
  }
  return blockers;
}

function executionOf(step: TraceStep, active: readonly Artifact[]): [ExecutionState, string] {
  if (!active.length) return ['INACTIVE', 'Nothing is recorded on this step yet.'];
  const kinds: readonly ArtifactKind[] = stepDefinitions[step].kinds;
  const complete = kinds.every((kind) => active.some((item) => item.kind === kind && isSettled(item)));
  if (complete && stepDefinitions[step].requiresMeasurement) return ['ACTIVE', 'The plan is reviewed, but no measurements are recorded.'];
  if (complete && active.every(isSettled)) return ['FINISHED', 'Every artifact on this step is recorded and every reviewable one is reviewed at its current digest.'];
  return ['ACTIVE', 'Some artifacts on this step are recorded and others are still open.'];
}

function evidenceSupportOf(ctx: Context, step: TraceStep, active: readonly Artifact[]): [TraceNode['evidenceSupport'], string] {
  if (step !== 'evidence') return ['UNASSESSED', 'Evidence support for this step is not assessed yet.'];
  if (!active.length) return ['UNSUPPORTED', 'No readouts are recorded.'];
  const usable = active.filter((item) => isApproved(item) && usability(ctx, item) === 'ok');
  const kinds: readonly ArtifactKind[] = stepDefinitions.evidence.kinds;
  if (usable.length === active.length && kinds.every((kind) => usable.some((item) => item.kind === kind))) {
    return ['SUPPORTED', 'Every readout is reviewed, current and backed by valid consent.'];
  }
  if (usable.length) return ['PARTIAL', usable.length + ' of ' + kinds.length + ' readout kinds are reviewed and usable.'];
  return ['UNSUPPORTED', 'No readout is both reviewed and usable.'];
}

function deriveNode(ctx: Context, step: TraceStep): TraceNode {
  const definition = stepDefinitions[step];
  const kinds: readonly ArtifactKind[] = definition.kinds;
  const all = ctx.project.artifacts.filter((item) => kinds.includes(item.kind));
  const active = all.filter(isActive);
  const references = active.map((item) => referenceOf(ctx, item));
  const [execution, executionBecause] = executionOf(step, active);
  const [evidenceSupport, supportBecause] = evidenceSupportOf(ctx, step, active);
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
  const integration = step === 'outcome' || (step === 'evidence' && ctx.project.mode === 'research') ? 'DISCONNECTED' : 'NOT_REQUIRED';
  return {
    step, label: definition.label, purpose: definition.purpose,
    execution, readiness, evidenceSupport, review, freshness, integration,
    because: {
      execution: executionBecause, readiness: readinessBecause, evidenceSupport: supportBecause,
      review: review === null ? (references.length ? 'These artifacts are reviewed through a later step.' : 'No artifact is recorded.') : review === 'APPROVED' ? 'Reviewed at the current digest.'
        : review === 'IN_REVIEW' ? 'An independent reviewer can review it now.' : 'Not yet ready for review.',
      freshness: freshness === 'STALE' ? 'Built on inputs that were superseded.' : freshness === 'CURRENT'
        ? 'Built on current inputs.' : 'Nothing recorded to judge.',
      integration: integration === 'DISCONNECTED'
        ? (step === 'outcome' ? 'No analytics source is connected.' : 'Real-source evidence is not connected.')
        : 'Recorded manually in Userly.',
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
  const ctx: Context = { ...options, project, byId: new Map(project.artifacts.map((item) => [item.id, item])) };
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
