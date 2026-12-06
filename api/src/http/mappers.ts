// Map internal records and workflow responses onto the external contract's schemas.
import type { ErrorBody } from '../lib/errors.ts';
import type { EvidenceRecord, JobRecord, SynthesisRecord } from '../repositories/ports.ts';
import type { Evidence, Finding, Job, Project, Synthesis } from '../schemas/common.ts';
import type { CommandResult, WorkflowFinding, WorkflowProject } from '../workflow/gateway.ts';

export const toProject = ({ id, name, mode, revision, phases }: WorkflowProject): Project => ({
  id,
  name,
  mode,
  revision,
  phases: phases.map(({ phase, label, state, status, stale }) => ({ phase, label, state, status, stale })),
});

export const toCommandResult = ({ project, entry, replayed }: CommandResult) => ({
  project: toProject(project),
  entry: { revision: entry.revision, phase: entry.phase, action: entry.action, actor: entry.actor, at: entry.at },
  replayed,
});

export const toFinding = (finding: WorkflowFinding): Finding => ({
  id: finding.id,
  artifact_id: finding.artifactId,
  artifact_digest: finding.artifactDigest,
  observation: finding.observation,
  interpretation: finding.interpretation,
  confidence: finding.confidence,
  evidence_ids: [...finding.evidenceRefs],
  status: finding.status,
});

export const toSynthesis = (record: SynthesisRecord): Synthesis => ({
  id: record.id,
  project_id: record.project_id,
  research_question: record.research_question,
  findings: record.findings.map(({ claim, evidence_ids }) => ({ claim, evidence_ids: [...evidence_ids] })),
  created_at: record.created_at,
});

export const toEvidence = (record: EvidenceRecord): Evidence => ({
  id: record.id,
  project_id: record.project_id,
  source_id: record.source_id,
  provider: record.provider,
  ...(record.participant_id ? { participant_id: record.participant_id } : {}),
  content: record.content,
  consent_id: record.consent_id,
  captured_at: record.captured_at,
});

const toErrorBody = ({ code, message, retryable, trace_id: traceId, missing }: ErrorBody) => ({
  code,
  message,
  retryable,
  ...(traceId ? { trace_id: traceId } : {}),
  ...(missing ? { missing: [...missing] } : {}),
});

export function toJob(record: JobRecord): Job {
  return {
    id: record.id,
    state: record.state,
    project_id: record.project_id,
    created_at: record.created_at,
    ...(record.error ? { error: toErrorBody(record.error) } : {}),
    ...(record.result_id ? { result_id: record.result_id } : {}),
  };
}
