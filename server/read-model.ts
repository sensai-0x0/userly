import { z } from 'zod';
import {
  availableActions, phaseCommands, phaseDependencies, workflow, workflowVersion,
  type ActorRole, type Artifact, type JournalEntry, type PhaseId, type Project,
} from '../src/workflow/contracts.ts';
import type { artifactQuery, journalItem } from '../src/workflow/http-contracts.ts';
import { notFound } from './errors.ts';
import { type ProjectView } from './runner.ts';

function phaseSummary(view: ProjectView, phase: ProjectView['phases'][number]) {
  const { label, gate, scope } = workflow[phase.phase];
  return {
    phase: phase.phase, state: phase.state, status: phase.status, stale: phase.stale, label, gate, scope,
    artifactCount: view.project.phases[phase.phase].artifactIds.length,
  };
}

export function summarize(view: ProjectView, actorRole: ActorRole) {
  const { id, name, mode, revision, artifacts } = view.project;
  const phases = view.phases.map((phase) => phaseSummary(view, phase));
  const activeArtifacts = artifacts.filter((artifact) => artifact.supersededBy === undefined).length;
  return {
    project: { id, name, mode, revision }, policyVersion: workflowVersion, actorRole, phases,
    counts: {
      completePhases: phases.filter(({ status }) => status === 'complete').length,
      awaitingReview: phases.filter(({ status }) => status === 'awaiting_review').length,
      stalePhases: phases.filter(({ stale }) => stale).length,
      activeArtifacts, supersededArtifacts: artifacts.length - activeArtifacts,
    },
  };
}

export function inspectPhase(view: ProjectView, id: PhaseId, role: ActorRole) {
  const current = view.phases.find(({ phase }) => phase === id)!;
  const summary = phaseSummary(view, current);
  const transitions = availableActions(id, current.state).map((step) => ({
    action: step.action, stage: step.stage, roles: [step.role], allowedForRole: step.role === role,
    external: step.external === true, artifact: step.artifact ?? null, needs: [...(step.needs ?? [])],
  }));
  const commands = Object.entries(phaseCommands).flatMap(([action, command]) => {
    const phases: readonly PhaseId[] = command.phases;
    const roles: readonly ActorRole[] = command.roles;
    if (!phases.includes(id) || (['reopen', 'revise_artifact'].includes(action) && summary.artifactCount === 0)) return [];
    return [{ action, stage: command.stage, roles: [...roles], allowedForRole: roles.includes(role), external: false, artifact: null, needs: [] }];
  });
  return { ...summary, revision: view.project.revision, dependencies: phaseDependencies[id], actions: [...transitions, ...commands] };
}

function header({ data: _data, revisionReason: _reason, ...metadata }: Artifact) {
  return metadata;
}

function reference({ id, kind, phase, revision, supersededBy }: Artifact) {
  return { id, kind, phase, revision, supersededBy };
}

export function queryArtifacts(project: Project, query: z.output<typeof artifactQuery>) {
  const { phase, kind, status = 'all', beforeRevision = Infinity, limit = 25 } = query;
  const matches = project.artifacts.filter((artifact) =>
    artifact.revision < beforeRevision && (!phase || artifact.phase === phase) && (!kind || artifact.kind === kind) &&
    (status === 'all' || (status === 'active') === (artifact.supersededBy === undefined)));
  const items = matches.sort((a, b) => b.revision - a.revision).slice(0, limit).map(header);
  return {
    revision: project.revision, items, nextBeforeRevision: matches.length > limit ? items[items.length - 1].revision : null,
  };
}

export function inspectLineage(project: Project, id: string) {
  const byId = new Map(project.artifacts.map((artifact) => [artifact.id, artifact]));
  const artifact = byId.get(id) ?? notFound('ARTIFACT_NOT_FOUND', 'No artifact has this ID in the project.');
  const inputs = artifact.inputs.flatMap((source) => {
    const item = byId.get(source);
    return item ? [reference(item)] : [];
  });
  return {
    revision: project.revision, artifact: header(artifact), inputs,
    dependents: project.artifacts.filter((item) => item.inputs.includes(id)).map(reference),
    unresolvedInputs: artifact.inputs.filter((source) => !byId.has(source)),
  };
}

export function inspectRevisionTarget(project: Project, id: string) {
  const artifact = project.artifacts.find((item) => item.id === id && item.supersededBy === undefined)
    ?? notFound('ARTIFACT_NOT_FOUND', 'No active artifact has this ID in the project.');
  return { revision: project.revision, artifact: header(artifact), replacement: artifact.data };
}

export function journalRecord({ key: _key, payloadDigest: _digest, ...entry }: JournalEntry): z.output<typeof journalItem> {
  return entry;
}
