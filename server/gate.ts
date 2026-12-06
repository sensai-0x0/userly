// Shared runtime gate (`evaluate_gate`). Applies one command to a copy of the project.
// A denied command throws a WorkflowError and leaves the caller's project untouched.
import {
  artifactContracts, artifactWriter, availableActions, consentInput, findTransition, phaseCommands, phases, phaseStatus,
  reviseArtifactInput, revisionInput,
  reviewInput, stateAfterArtifact, withdrawalInput, workflow, workflowVersion,
  type Actor, type Artifact, type ArtifactData, type Command, type GateResult, type JournalEntry, type PhaseId,
  type PhaseState, type Project, type ProjectInput, type Stage,
} from '../src/workflow/contracts.ts';
import { requireHumanApprover } from './auth.ts';
import { hashPayload } from './digest.ts';
import { block, hold, parse, WorkflowError } from './errors.ts';
import { registerFixtureEvidence } from './evidence.ts';
import { consentRefs, latest, reviewed, usable, verifyData, verifyReview } from './verify.ts';

export interface Applied { project: Project; entry: JournalEntry }

const invalidPayloadReasons = new Set([
  'INSTRUMENT_INVALID', 'EVIDENCE_COUNTS_INVALID', 'DEPLOYMENT_CHECKS_INVALID', 'DEPLOYMENT_MISMATCH',
]);

export function createProject(input: ProjectInput): Project {
  const status = Object.fromEntries<PhaseState>(phases.map((phase) => [
    phase, { state: workflow[phase].initial, artifactIds: [] },
  ]));
  return { ...input, policyVersion: workflowVersion, revision: 0, phases: status as Project['phases'], artifacts: [], consents: [] };
}

/** Digest of what the caller asked for; the idempotency key is excluded so retries compare equal. */
export function commandDigest(command: Command): string {
  return hashPayload({ phase: command.phase, action: command.action, data: command.data, inputs: command.inputs });
}

/** Supersede the affected suffix of each phase and its transitive consumers. */
function invalidate(project: Project, seeds: string[], revision: number) {
  if (seeds.length === 0) return;
  const invalid = new Set(seeds);
  const affected = new Set<PhaseId>();
  const active = project.artifacts.filter((item) => item.supersededBy === undefined)
    .sort((left, right) => left.revision - right.revision);
  for (const artifact of active) {
    if (invalid.has(artifact.id) || affected.has(artifact.phase) || artifact.inputs.some((id) => invalid.has(id))) {
      invalid.add(artifact.id);
      affected.add(artifact.phase);
    }
  }
  project.artifacts = project.artifacts.map((artifact) =>
    invalid.has(artifact.id) ? { ...artifact, supersededBy: revision } : artifact);
  for (const phase of affected) {
    const artifactIds = project.phases[phase].artifactIds.filter((id) => !invalid.has(id));
    const tail = active.find((item) => item.id === artifactIds.at(-1));
    const state = tail ? stateAfterArtifact(tail.kind, tail.review !== undefined) : workflow[phase].initial;
    project.phases[phase] = { state, artifactIds, stale: true };
  }
}

function invalidateUnlinkedConsumers(project: Project, input: Artifact, revision: number) {
  const seeds = project.artifacts.filter((item) => item.supersededBy === undefined &&
    artifactWriter(item.kind).tracks?.includes(input.kind) && !item.inputs.includes(input.id));
  invalidate(project, seeds.map(({ id }) => id), revision);
}

function requireRole(actor: Actor, roles: readonly string[]) {
  if (!roles.includes(actor.role)) block('ROLE_DENIED', 'This action requires the assigned role.');
}

function applyPhaseCommand(draft: Project, command: Command, actor: Actor, now: string, revision: number): Artifact | undefined {
  const { phase, action } = command;
  const definition = phaseCommands[action as keyof typeof phaseCommands];
  requireRole(actor, definition.roles);
  if (!(definition.phases as readonly PhaseId[]).includes(phase)) {
    hold('INVALID_TRANSITION', 'This command does not apply to the ' + phase + ' phase.');
  }
  if (action === 'reopen') {
    parse(revisionInput, command.data);
    if (!draft.phases[phase].artifactIds.length) hold('NO_ACTIVE_REVISION', 'Create an artifact before reopening this phase.');
    invalidate(draft, draft.phases[phase].artifactIds, revision);
    return;
  }
  if (action === 'revise_artifact') return reviseArtifact(draft, command, actor, now, revision);
  if (action === 'register_evidence') {
    const record = registerFixtureEvidence(draft, phase, command.data, actor.id, revision, now);
    draft.evidence = [...(draft.evidence ?? []), record];
    return;
  }
  if (action === 'withdraw_consent') {
    const input = parse(withdrawalInput, command.data);
    const record = draft.consents.find((item) => item.id === input.consentId && item.phase === phase);
    if (!record || record.revoked) hold('CONSENT_REQUIRED', 'Provide an active in-scope consent record.', [input.consentId]);
    draft.consents = draft.consents.map((item) => (item === record ? { ...item, revoked: true as const } : item));
    const affected = draft.artifacts.filter((item) => item.supersededBy === undefined && consentRefs(item).includes(record.id));
    invalidate(draft, affected.map(({ id }) => id), revision);
    return;
  }
  const input = parse(consentInput, command.data);
  const kind = phase === 'survey' ? 'survey_instrument' : 'usability_protocol';
  const protocol = reviewed(draft, kind, now);
  const policy = protocol.data as ArtifactData<typeof kind>;
  if (input.protocolId !== protocol.id || draft.consents.some((item) => item.id === input.id) ||
      Date.parse(input.expiresAt) <= Date.parse(now) || Date.parse(input.expiresAt) > Date.parse(policy.retentionUntil)) {
    hold('CONSENT_INVALID', 'Use a unique reference for the current protocol within its retention window.');
  }
  draft.consents = [...draft.consents, { ...input, phase }];
}

function reviseArtifact(draft: Project, command: Command, actor: Actor, now: string, revision: number): Artifact {
  const { artifactId, digest, rationale, replacement } = parse(reviseArtifactInput, command.data);
  const prior = draft.artifacts.find((item) => item.id === artifactId && item.phase === command.phase && item.supersededBy === undefined);
  if (!prior || prior.digest !== digest) hold('REVISION_TARGET_STALE', 'Revise an active artifact at its exact digest.');
  invalidate(draft, [prior.id], revision);
  const updated = applyTransition(draft, {
    ...command, action: artifactWriter(prior.kind).action, data: replacement,
    inputs: command.inputs.length ? command.inputs : prior.inputs,
  }, actor, now, revision);
  if (hashPayload({ data: prior.data, inputs: prior.inputs }) === hashPayload({ data: updated.data, inputs: updated.inputs })) {
    hold('NO_CHANGE', 'Change a field or its input references before revising the artifact.');
  }
  const revised = { ...updated, revises: prior.id, revisionReason: rationale };
  draft.artifacts[draft.artifacts.length - 1] = revised;
  return revised;
}

function applyTransition(draft: Project, command: Command, actor: Actor, now: string, revision: number): Artifact {
  const { phase, action } = command;
  const state = draft.phases[phase];
  const transition = findTransition(phase, state.state, action);
  if (!transition) {
    hold('INVALID_TRANSITION', 'This action is unavailable from the current phase state.',
      availableActions(phase, state.state).map((step) => step.action));
  }
  requireRole(actor, [transition.role]);
  if (transition.external) block('EXTERNAL_ACTION_BLOCKED', 'Live capture requires a separate authorised deployment runtime.');
  const kind = transition.artifact;
  if (!kind) return block('INVALID_TRANSITION', 'The action has no artifact contract.');

  if (transition.role === 'reviewer') {
    requireHumanApprover(actor);
    const input = parse(reviewInput, command.data);
    const artifact = latest(draft, kind);
    if (!artifact || artifact.id !== input.artifactId || artifact.digest !== input.digest || artifact.phase !== phase) {
      hold('REVIEW_STALE', 'Review must bind to the active artifact and its exact digest.');
    }
    if (artifact.author === actor.id) block('SELF_REVIEW', 'A different scoped reviewer must review this artifact.');
    const payload = artifactContracts[kind].safeParse(artifact.data);
    const { data, inputs, revision: artifactRevision } = artifact;
    const digest = hashPayload({ project: draft.id, phase, kind, data, inputs, revision: artifactRevision });
    if (!payload.success || digest !== artifact.digest) {
      block('APPROVAL_OF_INVALID', 'Approval requires a valid artifact payload and its exact digest.');
    }
    verifyReview(draft, artifact, now);
    const validatedInputs = new Set(inputs);
    try {
      verifyData(draft, kind, payload.data, validatedInputs, phase, now);
    } catch (error) {
      if (error instanceof WorkflowError && invalidPayloadReasons.has(error.code)) {
        block('APPROVAL_OF_INVALID', error.message);
      }
      throw error;
    }
    if (validatedInputs.size !== inputs.length) {
      block('APPROVAL_OF_INVALID', 'Approval requires complete artifact lineage.');
    }
    const approved = { ...artifact, review: { actor: actor.id, digest: artifact.digest, revision, at: now } };
    draft.artifacts = draft.artifacts.map((item) => (item.id === artifact.id ? approved : item));
    const status = phaseStatus(phase, transition.to);
    const stale = status !== 'complete' && status !== 'blocked' ? state.stale : undefined;
    draft.phases[phase] = { ...state, state: transition.to, stale };
    return approved;
  }

  const data = parse<unknown>(artifactContracts[kind], command.data);
  const inputs = new Set(command.inputs);
  for (const required of transition.needs ?? []) inputs.add(reviewed(draft, required, now).id);
  for (const tracked of transition.tracks ?? []) {
    const prior = latest(draft, tracked);
    if (prior) inputs.add(prior.id);
  }
  verifyData(draft, kind, data, inputs, phase, now);
  for (const id of inputs) {
    const source = draft.artifacts.find((item) => item.id === id);
    if (!source) hold('PROVENANCE_INVALID', 'A cited artifact was not found in the project.', [id]);
    usable(draft, source, now);
  }
  const lineage = [...inputs].sort();
  const artifact: Artifact = {
    id: 'artifact-' + revision, kind, phase, revision, author: actor.id, data, inputs: lineage, createdAt: now,
    digest: hashPayload({ project: draft.id, phase, kind, data, inputs: lineage, revision }),
  };
  draft.artifacts = [...draft.artifacts, artifact];
  draft.phases[phase] = { ...state, state: transition.to, artifactIds: [...state.artifactIds, artifact.id] };
  invalidateUnlinkedConsumers(draft, artifact, revision);
  return artifact;
}

/** Apply one command. Returns a new project and its journal entry; never mutates `project`. */
export function evaluateGate(project: Project, command: Command, actor: Actor, now: string): Applied {
  const draft = structuredClone(project);
  const revision = project.revision + 1;
  const artifact = Object.hasOwn(phaseCommands, command.action)
    ? applyPhaseCommand(draft, command, actor, now, revision)
    : applyTransition(draft, command, actor, now, revision);
  const superseded = draft.artifacts.filter((item) => item.supersededBy === revision);
  const affected = new Set(superseded.map(({ phase }) => phase));
  const stale = phases.filter((phase) => affected.has(phase));
  const next = { ...draft, revision };
  const entry: JournalEntry = {
    revision, phase: command.phase, action: command.action, actor: actor.id, key: command.key,
    payloadDigest: commandDigest(command), at: now,
    outcome: {
      state: next.phases[command.phase].state, artifactId: artifact?.id, digest: artifact?.digest, stale,
      supersededArtifactIds: superseded.length ? superseded.map(({ id }) => id) : undefined,
      revisedArtifactId: artifact?.revises && command.action === 'revise_artifact' ? artifact.revises : undefined,
    },
  };
  return { project: next, entry };
}

export function stageOf(phase: PhaseId, state: string, action: string): Stage | null {
  if (Object.hasOwn(phaseCommands, action)) return phaseCommands[action as keyof typeof phaseCommands].stage;
  return findTransition(phase, state, action)?.stage ?? null;
}

/** Dry-run gate: PASS, HOLD or BLOCK for one command without committing anything. */
export function assessGate(project: Project, command: Command, actor: Actor, now: string): GateResult {
  const { phase, action } = command;
  const current = project.phases[phase].state;
  const base = {
    gateId: workflow[phase].gate, phase, action, stage: stageOf(phase, current, action), policyVersion: workflowVersion,
    inputDigest: hashPayload({ project: project.id, revision: project.revision, actor, command: commandDigest(command) }),
  } as const;
  try {
    const { project: next, entry } = evaluateGate(project, command, actor, now);
    const state = next.phases[phase].state;
    return {
      ...base, status: 'PASS', reasons: [], missing: [], next: availableActions(phase, state).map((step) => step.action),
      impact: { stalePhases: entry.outcome.stale, supersededArtifactIds: entry.outcome.supersededArtifactIds ?? [] },
    };
  } catch (error) {
    if (!(error instanceof WorkflowError)) throw error;
    return {
      ...base, status: error.gate, reasons: [error.code], missing: [...error.missing],
      next: availableActions(phase, current).map((step) => step.action),
      impact: { stalePhases: [], supersededArtifactIds: [] },
    };
  }
}
