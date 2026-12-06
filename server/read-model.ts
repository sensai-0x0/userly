import { z } from 'zod';
import {
  availableActions, phaseCommands, phaseDependencies, workflow, workflowVersion,
  type ArtifactData, type Artifact, type JournalEntry, type PhaseId, type PrincipalRole, type Project,
} from '../src/workflow/contracts.ts';
import type { artifactQuery, findingsResponse, journalItem } from '../src/workflow/http-contracts.ts';
import { notFound, WorkflowError } from './errors.ts';
import { usable } from './verify.ts';
import { type ProjectView } from './runner.ts';

function phaseSummary(view: ProjectView, phase: ProjectView['phases'][number]) {
  const { label, gate, scope } = workflow[phase.phase];
  return {
    phase: phase.phase, state: phase.state, status: phase.status, stale: phase.stale, label, gate, scope,
    artifactCount: view.project.phases[phase.phase].artifactIds.length,
  };
}

export function summarize(view: ProjectView, actorRole: PrincipalRole) {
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

export function inspectPhase(view: ProjectView, id: PhaseId, role: PrincipalRole) {
  const current = view.phases.find(({ phase }) => phase === id)!;
  const summary = phaseSummary(view, current);
  const transitions = availableActions(id, current.state).map((step) => ({
    action: step.action, stage: step.stage, roles: [step.role], allowedForRole: step.role === role,
    external: step.external === true, artifact: step.artifact ?? null, needs: [...(step.needs ?? [])],
  }));
  const commands = Object.entries(phaseCommands).flatMap(([action, command]) => {
    const phases: readonly PhaseId[] = command.phases;
    const roles: readonly PrincipalRole[] = command.roles;
    if (!phases.includes(id) || (['reopen', 'revise_artifact'].includes(action) && summary.artifactCount === 0)) return [];
    return [{ action, stage: command.stage, roles: [...command.roles], allowedForRole: roles.includes(role), external: false, artifact: null, needs: [] }];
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

/**
 * The status the gate would give this report: approved only when a reviewer approved it at its
 * current digest and every upstream input is still usable (not superseded, consent current).
 * A reviewed report that fails the usability check is blocked rather than approved.
 */
function findingStatus(project: Project, artifact: Artifact, now: string): 'approved' | 'draft' | 'blocked' {
  if (artifact.review?.digest !== artifact.digest) return 'draft';
  try {
    usable(project, artifact, now);
    return 'approved';
  } catch (error) {
    if (error instanceof WorkflowError) return 'blocked';
    throw error;
  }
}

/**
 * Findings of the active ux_report artifacts (ADR 0004). These are reviewed interpretations with
 * evidence references, not raw participant data, so every scoped principal may read them.
 */
export function listFindings(project: Project, now: string): z.output<typeof findingsResponse> {
  const items = project.artifacts
    .filter((artifact) => artifact.kind === 'ux_report' && artifact.supersededBy === undefined)
    .sort((a, b) => a.revision - b.revision)
    .flatMap((artifact) => {
      const status = findingStatus(project, artifact, now);
      return (artifact.data as ArtifactData<'ux_report'>).findings.map((finding) => ({
        ...finding, evidenceRefs: [...finding.evidenceRefs],
        artifactId: artifact.id, artifactDigest: artifact.digest, artifactRevision: artifact.revision,
        author: artifact.author, status,
      }));
    });
  return { revision: project.revision, items };
}
