// The Product Researcher state model: each research phase is a finite state machine.
// Gate semantics: .archive/active-plan/spec/hook-gates.md. Artifact payloads: ./artifacts.ts.
import { z } from 'zod';
import { artifactKinds, type ArtifactKind } from './artifacts.ts';
import { evidencePhases } from './evidence.ts';

export const workflowVersion = 'workflow-3';

export const phases = ['ideation', 'context', 'survey', 'pmf', 'design', 'development', 'usability', 'synthesis', 'deployment', 'live'] as const;
export const phaseId = z.enum(phases);
export type PhaseId = z.infer<typeof phaseId>;

export const actorRoles = ['author', 'reviewer'] as const;
export type ActorRole = (typeof actorRoles)[number];

/**
 * Roles a bearer principal may hold. `operator` is a service role for integrations and
 * operations: it can read scoped projects but is never a gate actor (ADR 0004).
 */
export const principalRoles = [...actorRoles, 'operator'] as const;
export type PrincipalRole = (typeof principalRoles)[number];

/** Gate action classes from the gate contract: drafting is reversible, execute touches evidence or systems, finalise promotes. */
export const stages = ['draft', 'execute', 'finalise'] as const;
export type Stage = (typeof stages)[number];

export const gateIds = ['G01', 'G02', 'G03', 'G04', 'G05'] as const;
export type GateId = (typeof gateIds)[number];

/** Derived, harness-neutral status for a phase's current state. */
export const phaseStatuses = ['not_started', 'in_progress', 'awaiting_review', 'blocked', 'complete'] as const;
export type PhaseStatus = (typeof phaseStatuses)[number];

export interface Transition<S extends string = string> {
  readonly action: string;
  readonly from: S;
  readonly to: S;
  readonly stage: Stage;
  readonly role: ActorRole;
  readonly artifact?: ArtifactKind;
  /** Artifact kinds that must exist, be reviewed at their current digest and be usable. */
  readonly needs?: readonly ArtifactKind[];
  /** Optional current inputs whose revisions affect this artifact. */
  readonly tracks?: readonly ArtifactKind[];
  /** Effects outside this workspace. Always BLOCKed in the POC runtime. */
  readonly external?: true;
}

export interface PhaseMachine<S extends string = string> {
  readonly label: string;
  readonly gate: GateId;
  readonly scope: 'poc' | 'post-poc';
  readonly states: readonly [S, ...S[]];
  readonly initial: S;
  readonly assistance: string;
  readonly transitions: readonly Transition<S>[];
}

function machine<const S extends string>(definition: PhaseMachine<S>): PhaseMachine<S> {
  return definition;
}

const write = <S extends string>(
  action: string, from: S, to: S, stage: Stage, artifact: ArtifactKind, needs?: readonly ArtifactKind[], tracks?: readonly ArtifactKind[],
): Transition<S> => ({ action, from, to, stage, artifact, needs, tracks, role: 'author' });
const review = <S extends string>(action: string, from: S, to: S, artifact: ArtifactKind): Transition<S> =>
  ({ action, from, to, stage: 'finalise', artifact, role: 'reviewer' });

export const workflow = {
  ideation: machine({
    label: 'Ideation', gate: 'G01', scope: 'poc',
    states: ['idea', 'intent_drafted', 'direction_agreed'], initial: 'idea',
    assistance: 'Suggest questions that clarify the decision, audience and journey.',
    transitions: [
      write('draft_research_intent', 'idea', 'intent_drafted', 'draft', 'research_intent'),
      review('agree_research_direction', 'intent_drafted', 'direction_agreed', 'research_intent'),
    ],
  }),
  context: machine({
    label: 'Current state and intent', gate: 'G01', scope: 'poc',
    states: ['unscoped', 'snapshot_recorded', 'baselined'], initial: 'unscoped',
    assistance: 'List the questions needed to scope one repository and journey.',
    transitions: [
      write('record_snapshot', 'unscoped', 'snapshot_recorded', 'execute', 'snapshot', [], ['research_intent']),
      review('review_snapshot', 'snapshot_recorded', 'baselined', 'snapshot'),
    ],
  }),
  survey: machine({
    label: 'User survey', gate: 'G02', scope: 'poc',
    states: ['planning', 'instrument_drafted', 'collection_approved', 'readout_recorded', 'reviewed'], initial: 'planning',
    assistance: 'Suggest neutral question structures and consent checklist items.',
    transitions: [
      write('draft_instrument', 'planning', 'instrument_drafted', 'draft', 'survey_instrument', [], ['research_intent']),
      review('approve_collection_protocol', 'instrument_drafted', 'collection_approved', 'survey_instrument'),
      write('record_survey_readout', 'collection_approved', 'readout_recorded', 'execute', 'survey_readout', ['survey_instrument']),
      review('review_survey', 'readout_recorded', 'reviewed', 'survey_readout'),
    ],
  }),
  pmf: machine({
    label: 'PMF exploration', gate: 'G03', scope: 'poc',
    states: ['hypothesis', 'experiment_drafted', 'experiment_reviewed', 'signals_recorded', 'reviewed'], initial: 'hypothesis',
    assistance: 'Suggest falsifiable measures and ways to challenge the hypothesis.',
    transitions: [
      write('draft_experiment', 'hypothesis', 'experiment_drafted', 'draft', 'pmf_experiment', [], ['research_intent']),
      review('approve_experiment_plan', 'experiment_drafted', 'experiment_reviewed', 'pmf_experiment'),
      write('record_pmf_readout', 'experiment_reviewed', 'signals_recorded', 'execute', 'pmf_readout', ['survey_readout', 'pmf_experiment']),
      review('review_pmf_signals', 'signals_recorded', 'reviewed', 'pmf_readout'),
    ],
  }),
  design: machine({
    label: 'Design', gate: 'G04', scope: 'poc',
    states: ['briefing', 'brief_drafted', 'prototype_recorded', 'accepted'], initial: 'briefing',
    assistance: 'Suggest design alternatives and accessibility questions.',
    transitions: [
      write('draft_design_brief', 'briefing', 'brief_drafted', 'draft', 'design_brief', [], ['research_intent', 'snapshot']),
      write('record_prototype', 'brief_drafted', 'prototype_recorded', 'draft', 'prototype'),
      review('approve_prototype', 'prototype_recorded', 'accepted', 'prototype'),
    ],
  }),
  development: machine({
    label: 'Development', gate: 'G04', scope: 'poc',
    states: ['scoping', 'handoff_drafted', 'build_recorded', 'verified'], initial: 'scoping',
    assistance: 'Suggest handoff completeness checks and test coverage gaps.',
    transitions: [
      write('draft_development_handoff', 'scoping', 'handoff_drafted', 'draft', 'development_handoff', ['snapshot', 'prototype']),
      write('record_build', 'handoff_drafted', 'build_recorded', 'execute', 'build_receipt'),
      review('verify_build', 'build_recorded', 'verified', 'build_receipt'),
    ],
  }),
  usability: machine({
    label: 'Usability research', gate: 'G04', scope: 'poc',
    states: ['protocol', 'protocol_drafted', 'sessions_approved', 'results_recorded', 'reviewed'], initial: 'protocol',
    assistance: 'Suggest neutral tasks and separate manual and automated observations.',
    transitions: [
      write('draft_usability_protocol', 'protocol', 'protocol_drafted', 'draft', 'usability_protocol', ['build_receipt']),
      review('approve_session_protocol', 'protocol_drafted', 'sessions_approved', 'usability_protocol'),
      write('record_usability_readout', 'sessions_approved', 'results_recorded', 'execute', 'usability_readout', ['usability_protocol', 'build_receipt']),
      review('review_usability', 'results_recorded', 'reviewed', 'usability_readout'),
    ],
  }),
  synthesis: machine({
    label: 'UX research synthesis', gate: 'G04', scope: 'poc',
    states: ['synthesis', 'report_drafted', 'report_reviewed', 'handoff_drafted', 'completed'], initial: 'synthesis',
    assistance: 'Suggest a structure for separating observations, interpretation and decisions.',
    transitions: [
      write('draft_ux_report', 'synthesis', 'report_drafted', 'draft', 'ux_report', ['survey_readout', 'usability_readout']),
      review('review_ux_report', 'report_drafted', 'report_reviewed', 'ux_report'),
      write('draft_followup', 'report_reviewed', 'handoff_drafted', 'draft', 'followup_draft', ['ux_report', 'snapshot']),
      review('review_followup', 'handoff_drafted', 'completed', 'followup_draft'),
    ],
  }),
  deployment: machine({
    label: 'Deployment', gate: 'G04', scope: 'poc',
    states: ['planning', 'plan_drafted', 'plan_approved', 'receipt_recorded', 'verified'], initial: 'planning',
    assistance: 'Suggest readiness checks, verification evidence and a rollback plan.',
    transitions: [
      write('draft_deployment_plan', 'planning', 'plan_drafted', 'draft', 'deployment_plan',
        ['research_intent', 'pmf_readout', 'build_receipt', 'followup_draft']),
      review('approve_deployment_plan', 'plan_drafted', 'plan_approved', 'deployment_plan'),
      write('record_deployment_receipt', 'plan_approved', 'receipt_recorded', 'execute', 'deployment_receipt',
        ['deployment_plan', 'build_receipt']),
      review('verify_deployment', 'receipt_recorded', 'verified', 'deployment_receipt'),
    ],
  }),
  live: machine({
    label: 'Live UX planning', gate: 'G05', scope: 'post-poc',
    states: ['planning', 'event_plan_drafted', 'readiness_reviewed', 'capturing'], initial: 'planning',
    assistance: 'Suggest an event-minimisation and retention checklist.',
    transitions: [
      write('draft_event_plan', 'planning', 'event_plan_drafted', 'draft', 'live_plan', ['ux_report'], ['deployment_receipt']),
      review('review_event_plan', 'event_plan_drafted', 'readiness_reviewed', 'live_plan'),
      { action: 'start_live_capture', from: 'readiness_reviewed', to: 'capturing', stage: 'execute', role: 'reviewer',
        needs: ['deployment_receipt'], external: true },
    ],
  }),
} as const satisfies Record<PhaseId, PhaseMachine>;

export type Workflow = typeof workflow;
export type PhaseStateOf<P extends PhaseId> = Workflow[P]['states'][number];

/** Commands that are valid in any state of the listed phases and do not advance the machine forward. */
export const phaseCommands = {
  reopen: { stage: 'draft', roles: ['author', 'reviewer'], phases, effect: 'Supersede the phase artifacts and their dependants; reset to the initial state.' },
  revise_artifact: { stage: 'draft', roles: ['author'], phases, effect: 'Replace an active artifact at its current digest, reopen review, and invalidate dependent work.' },
  record_consent: { stage: 'execute', roles: ['reviewer'], phases: ['survey', 'usability'], effect: 'Add a consent reference bound to the reviewed protocol.' },
  withdraw_consent: { stage: 'execute', roles: ['reviewer'], phases: ['survey', 'usability'], effect: 'Revoke consent; supersede evidence that used it.' },
  register_evidence: { stage: 'execute', roles: ['author'], phases: evidencePhases, effect: 'Register an immutable synthetic evidence item for this project and phase.' },
} as const satisfies Record<string, {
  stage: Stage; roles: readonly ActorRole[]; phases: readonly PhaseId[]; effect: string;
}>;
export type PhaseCommand = keyof typeof phaseCommands;

const producer = new Map<ArtifactKind, PhaseId>(phases.flatMap((phase) =>
  workflow[phase].transitions.flatMap((step) => (step.role === 'author' && step.artifact ? [[step.artifact, phase] as const] : []))));

/** The phase whose author transition creates an artifact kind. */
export function producerOf(kind: ArtifactKind): PhaseId {
  const phase = producer.get(kind);
  if (!phase) throw new Error('No phase produces ' + kind);
  return phase;
}

/** Phase dependencies derived from `needs`: phase -> phases whose reviewed artifacts it consumes. */
export const phaseDependencies = Object.fromEntries(phases.map((phase) => [phase, [...new Set(
  (workflow[phase].transitions as readonly Transition[]).flatMap((step) => step.needs ?? []).map(producerOf),
)].filter((dependency) => dependency !== phase)])) as Record<PhaseId, PhaseId[]>;

export function transitionsOf(phase: PhaseId): readonly Transition[] {
  return workflow[phase].transitions;
}

export function artifactWriter(kind: ArtifactKind): Transition {
  return transitionsOf(producerOf(kind)).find((step) => step.role === 'author' && step.artifact === kind)!;
}

export function stateAfterArtifact(kind: ArtifactKind, reviewed: boolean): string {
  const writer = artifactWriter(kind);
  if (!reviewed) return writer.to;
  const review = availableActions(producerOf(kind), writer.to).find((step) => step.role === 'reviewer' && step.artifact === kind);
  return review?.to ?? writer.to;
}

export function findTransition(phase: PhaseId, state: string, action: string): Transition | undefined {
  return transitionsOf(phase).find((step) => step.action === action && step.from === state);
}

export function availableActions(phase: PhaseId, state: string): Transition[] {
  return transitionsOf(phase).filter((step) => step.from === state);
}

export function phaseStatus(phase: PhaseId, state: string): PhaseStatus {
  if (state === workflow[phase].initial) return 'not_started';
  const next = availableActions(phase, state);
  if (!next.length) return 'complete';
  if (next.every((step) => step.external)) return 'blocked';
  return next.every((step) => step.role === 'reviewer') ? 'awaiting_review' : 'in_progress';
}

/** Structural checks on the state model. Returns problems; an empty list means the model is well formed. */
export function workflowProblems(): string[] {
  const problems: string[] = [];
  for (const kind of artifactKinds) {
    const writers = phases.flatMap(transitionsOf).filter((step) => step.role === 'author' && step.artifact === kind);
    if (writers.length !== 1) problems.push(kind + ': expected exactly one author transition');
  }
  for (const phase of phases) {
    const definition: PhaseMachine = workflow[phase];
    const states = new Set<string>(definition.states);
    if (states.size !== definition.states.length) problems.push(phase + ': duplicate states');
    if (!states.has(definition.initial)) problems.push(phase + ': initial state is undeclared');
    const terminals = definition.states.filter((state) => !availableActions(phase, state).length);
    if (terminals.length !== 1) problems.push(phase + ': expected exactly one terminal state');
    const reached = new Set([definition.initial]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const step of definition.transitions) {
        if (reached.has(step.from) && !reached.has(step.to)) { reached.add(step.to); grew = true; }
      }
    }
    for (const state of states) if (!reached.has(state)) problems.push(phase + ': ' + state + ' is unreachable');
    const keys = new Set<string>();
    for (const step of definition.transitions) {
      if (!states.has(step.from) || !states.has(step.to)) problems.push(phase + ': ' + step.action + ' uses an undeclared state');
      if (keys.has(step.from + '/' + step.action)) problems.push(phase + ': ' + step.action + ' is ambiguous');
      keys.add(step.from + '/' + step.action);
      if (step.action in phaseCommands) problems.push(phase + ': ' + step.action + ' shadows a phase command');
      if (!step.artifact && !step.external) problems.push(phase + ': ' + step.action + ' has no artifact contract');
      if (step.role === 'reviewer' && step.stage !== 'finalise' && !step.external) problems.push(phase + ': review ' + step.action + ' must finalise');
      if (step.role === 'reviewer' && step.artifact && !definition.transitions.some((writer) =>
        writer.role === 'author' && writer.artifact === step.artifact && writer.to === step.from)) {
        problems.push(phase + ': review must follow a matching author transition in the same phase');
      }
    }
  }
  const visiting = new Set<PhaseId>();
  const done = new Set<PhaseId>();
  const visit = (phase: PhaseId): void => {
    if (done.has(phase)) return;
    if (visiting.has(phase)) { problems.push('phase dependency cycle at ' + phase); return; }
    visiting.add(phase);
    phaseDependencies[phase].forEach(visit);
    visiting.delete(phase);
    done.add(phase);
  };
  phases.forEach(visit);
  return problems;
}

/** JSON description of the state model for the API contract and the UI. */
export function describeWorkflow() {
  return Object.fromEntries(phases.map((phase) => {
    const definition: PhaseMachine = workflow[phase];
    return [phase, {
      ...definition,
      dependsOn: phaseDependencies[phase],
      statuses: Object.fromEntries(definition.states.map((state) => [state, phaseStatus(phase, state)])),
      commands: Object.entries(phaseCommands)
        .filter(([, command]) => (command.phases as readonly PhaseId[]).includes(phase)).map(([name]) => name),
    }];
  }));
}
