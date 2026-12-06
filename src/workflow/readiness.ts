// Stage readiness (base.md §6): independent dimensions computed from authoritative records.
// A FINISHED document never implies research readiness, evidence or publication eligibility.
import type { Project } from './contracts.ts';
import type { DocumentRevision, StageReadiness } from './documents.ts';
import type { StageExecution } from './execution.ts';
import { stageDefinitions, type LifecycleStage } from './lifecycle.ts';
import { phaseStatus, type PhaseId, type PhaseStatus } from './machine.ts';

const evidenceKinds = new Set(['survey_readout', 'pmf_readout', 'usability_readout']);

function researchReadiness(statuses: PhaseStatus[], documented: boolean): StageReadiness['researchReadiness'] {
  if (statuses.length && statuses.every((status) => status === 'complete')) return 'ready';
  if (statuses.some((status) => status !== 'not_started')) return 'in_progress';
  return documented ? 'planned' : 'not_started';
}

export interface ReadinessInputs {
  readonly stage: LifecycleStage;
  readonly execution: StageExecution;
  readonly document: DocumentRevision | null;
  readonly project: Project | null;
  readonly approvedRevision: number | null;
}

export function computeReadiness({ stage, execution, document, project, approvedRevision }: ReadinessInputs): StageReadiness {
  const phases: readonly PhaseId[] = stageDefinitions[stage].phases;
  const statuses = project ? phases.map((phase) => phaseStatus(phase, project.phases[phase].state)) : [];
  const stalePhase = project ? phases.some((phase) => project.phases[phase].stale) : false;
  const evidence = project ? project.artifacts.filter((artifact) => phases.includes(artifact.phase) && evidenceKinds.has(artifact.kind)) : [];
  const activeEvidence = evidence.filter((artifact) => artifact.supersededBy === undefined);
  const reviewedEvidence = activeEvidence.filter((artifact) => artifact.review !== undefined);
  const documentFinished = execution.state === 'FINISHED' && document !== null;
  return {
    execution: execution.state,
    documentValidation: document ? document.validation.status : 'not_validated',
    evidenceCompleteness: reviewedEvidence.length === 0 ? 'none' : reviewedEvidence.length === activeEvidence.length ? 'complete' : 'partial',
    researchReadiness: researchReadiness(statuses, documentFinished),
    humanApproval: document === null ? 'not_requested' : approvedRevision === document.revision ? 'approved'
      : execution.reason === 'AWAITING_APPROVAL' ? 'pending' : 'not_requested',
    evidenceValidity: stalePhase || (evidence.length > 0 && activeEvidence.length < evidence.length) ? 'invalidated'
      : reviewedEvidence.length > 0 ? 'verified' : 'unverified',
    publicationEligibility: 'ineligible',
  };
}
