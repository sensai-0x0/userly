// Research record operations: evidence and findings, human review, synthesis, evaluation,
// publication, phase transitions, and participant deletion.
import { requireRole } from '../auth/principal.ts';
import { iso } from '../lib/clock.ts';
import { conflict, forbidden, notFound, unprocessable } from '../lib/errors.ts';
import type { JobRecord } from '../repositories/jobs.ts';
import { consentPurposes, type Phase } from '../schemas/common.ts';
import type { ConsentRecord } from '../repositories/consents.ts';
import { audit, type ActionContext } from './context.ts';
import { evaluatePhaseTransition, requireApprovedFindings, requireCurrentConsent } from './gates.ts';
import { enqueue, requireProvider } from './jobs.ts';
import { loadProject, loadWritableProject } from './projects.ts';

export function listEvidence(ctx: ActionContext, projectId: string, cursor: string | undefined, limit: number) {
  loadProject(ctx, projectId);
  return ctx.container.repos.evidence.list(projectId, cursor, limit);
}

export function listFindings(ctx: ActionContext, projectId: string, cursor: string | undefined, limit: number) {
  loadProject(ctx, projectId);
  return ctx.container.repos.findings.list(projectId, cursor, limit);
}

export function listJobs(ctx: ActionContext, projectId: string, cursor: string | undefined, limit: number) {
  loadProject(ctx, projectId);
  return ctx.container.repos.jobs.listByProject(projectId, cursor, limit);
}

/** Human review. Reviewers may not approve findings they authored (independent approval). */
export function reviewFinding(
  ctx: ActionContext,
  projectId: string,
  findingId: string,
  decision: 'approved' | 'rejected',
  reason: string,
) {
  requireRole(ctx.principal, 'reviewer');
  loadProject(ctx, projectId);
  const finding = ctx.container.repos.findings.findById(projectId, findingId);
  if (!finding) throw notFound('Finding');
  if (finding.author_id === ctx.principal.id) {
    throw forbidden('INDEPENDENT_REVIEW_REQUIRED', 'A finding must be reviewed by someone other than its author.');
  }
  if (finding.status !== 'draft') throw conflict('FINDING_ALREADY_REVIEWED', `This finding is already ${finding.status}.`);
  const updated = ctx.container.repos.findings.review(projectId, findingId, {
    status: decision,
    reviewed_by: ctx.principal.id,
    review_reason: reason,
    reviewed_at: iso(ctx.container.clock),
  });
  if (!updated) throw notFound('Finding');
  audit(ctx, `finding.${decision}`, { projectId, targetId: findingId });
  return updated;
}

/** Every evidence item must exist in the project and its participant must allow AI analysis. */
function requireAnalysableEvidence(ctx: ActionContext, projectId: string, evidenceIds: readonly string[]) {
  const unique = [...new Set(evidenceIds)];
  const evidence = ctx.container.repos.evidence.findMany(projectId, unique);
  if (evidence.length !== unique.length) throw notFound('One or more evidence items');
  if (evidence.some((item) => item.redacted_at)) throw conflict('EVIDENCE_REDACTED', 'Redacted evidence cannot be analysed.');
  for (const participantId of new Set(evidence.flatMap((item) => (item.participant_id ? [item.participant_id] : [])))) {
    requireCurrentConsent(ctx.container.repos, projectId, participantId, ['ai_analysis']);
  }
  return evidence;
}

export function synthesizeEvidence(ctx: ActionContext, projectId: string, evidenceIds: readonly string[], question: string): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'claude');
  const evidence = requireAnalysableEvidence(ctx, projectId, evidenceIds);
  return enqueue(ctx, {
    projectId,
    kind: 'claude.synthesize',
    provider: 'claude',
    payload: { evidence_ids: evidence.map((item) => item.id), research_question: question },
    dependsOn: evidence.flatMap((item) => (item.job_id ? [item.job_id] : [])),
  });
}

export function evaluateSynthesis(ctx: ActionContext, projectId: string, findingIds: readonly string[]): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'claude');
  const unique = [...new Set(findingIds)];
  const findings = ctx.container.repos.findings.findMany(projectId, unique);
  if (findings.length !== unique.length) throw notFound('One or more findings');
  requireAnalysableEvidence(ctx, projectId, findings.flatMap((finding) => finding.evidence_ids));
  return enqueue(ctx, {
    projectId,
    kind: 'claude.evaluate',
    provider: 'claude',
    payload: { finding_ids: unique },
    dependsOn: findings.flatMap((finding) => (finding.job_id ? [finding.job_id] : [])),
  });
}

export function publishFindings(ctx: ActionContext, projectId: string, findingIds: readonly string[], destinationKey: string): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'notion');
  const dataSourceId = ctx.container.providers.notion.resolveDestination(destinationKey);
  if (!dataSourceId) throw unprocessable('UNKNOWN_DESTINATION', 'destination_key is not an allow-listed publication target.');
  const findings = requireApprovedFindings(ctx.container.repos, projectId, findingIds);
  return enqueue(ctx, {
    projectId,
    kind: 'notion.publish',
    provider: 'notion',
    payload: { finding_ids: findings.map((finding) => finding.id), data_source_id: dataSourceId },
    dependsOn: findings.flatMap((finding) => (finding.job_id ? [finding.job_id] : [])),
  });
}

export function countApproved(ctx: ActionContext, projectId: string): number {
  return (
    ctx.container.db
      .query<{ count: number }, [string]>(`SELECT COUNT(*) AS count FROM findings WHERE project_id = ? AND status = 'approved'`)
      .get(projectId)?.count ?? 0
  );
}

export function transitionPhase(ctx: ActionContext, projectId: string, target: Phase): JobRecord {
  const project = loadWritableProject(ctx, projectId);
  evaluatePhaseTransition(project.phase, target, countApproved(ctx, projectId));
  return enqueue(ctx, { projectId, kind: 'research.transition_phase', provider: null, payload: { target_phase: target } });
}

/**
 * Participant deletion. Local effects are immediate (consent withdrawn for every purpose,
 * evidence redacted) so no further processing can start; upstream deletion and erasure of
 * contact details run in the job.
 */
export function requestDeletion(ctx: ActionContext, projectId: string, participantId: string): JobRecord {
  loadWritableProject(ctx, projectId);
  const { repos, clock, ids } = ctx.container;
  const latest = repos.consents.latestForParticipant(projectId, participantId);
  const participant = repos.participants.findById(projectId, participantId);
  if (!latest && !participant) throw notFound('Participant');
  const now = iso(clock);
  const withdrawal: ConsentRecord = {
    id: ids(),
    project_id: projectId,
    participant_id: participantId,
    purposes: [...consentPurposes],
    granted: false,
    recorded_at: now,
    recorded_by: ctx.principal.id,
    created_at: now,
  };
  repos.consents.create(withdrawal);
  const redacted = repos.evidence.redactForParticipant(projectId, participantId, now);
  audit(ctx, 'privacy.deletion_requested', { projectId, targetId: participantId });
  ctx.container.logger.info({ projectId, redacted }, 'participant deletion requested');
  return enqueue(ctx, { projectId, kind: 'privacy.delete_participant', provider: null, payload: { participant_id: participantId } });
}
