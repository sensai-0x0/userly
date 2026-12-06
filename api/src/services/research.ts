// Research record operations: evidence, findings (read from the workflow server), untrusted
// synthesis drafts, evaluation, publication and participant deletion. Review and phase changes
// are workflow commands (ADR 0004) and are not implemented here.
import { iso } from '../lib/clock.ts';
import { ApiError, badRequest, conflict, notFound, unprocessable } from '../lib/errors.ts';
import { decodeCursor, encodeCursor, type Page } from '../lib/pagination.ts';
import type { ConsentRecord, JobRecord, SynthesisRecord } from '../repositories/ports.ts';
import { consentPurposes } from '../schemas/common.ts';
import type { WorkflowFinding } from '../workflow/gateway.ts';
import { audit, type ActionContext } from './context.ts';
import { requireApprovedReport, requireCurrentConsent } from './gates.ts';
import { enqueue, enqueueJob, requireProvider } from './jobs.ts';
import { loadOperableProject, loadProject, loadWritableProject } from './projects.ts';

export async function listEvidence(ctx: ActionContext, projectId: string, cursor: string | undefined, limit: number) {
  await loadProject(ctx, projectId);
  return ctx.container.store.evidence.list(projectId, cursor, limit);
}

export async function listJobs(ctx: ActionContext, projectId: string, cursor: string | undefined, limit: number) {
  await loadProject(ctx, projectId);
  return ctx.container.store.jobs.listByProject(projectId, cursor, limit);
}

/** Findings are owned by the workflow server; the cursor is an offset into its ordered list. */
export async function listFindings(
  ctx: ActionContext,
  projectId: string,
  rawCursor: string | undefined,
  limit: number,
): Promise<Page<WorkflowFinding>> {
  const cursor = decodeCursor(rawCursor);
  const offset = cursor ? Number(cursor.i) : 0;
  if (!Number.isSafeInteger(offset) || offset < 0 || (cursor && cursor.t !== 'offset')) {
    throw badRequest('INVALID_CURSOR', 'The cursor is malformed or expired.');
  }
  const { items } = await ctx.container.workflow.listFindings(ctx.principal.token, projectId);
  const page = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? encodeCursor({ t: 'offset', i: String(offset + limit) }) : null;
  return { items: page, nextCursor: next };
}

export async function getSynthesis(ctx: ActionContext, projectId: string, synthesisId: string): Promise<SynthesisRecord> {
  await loadProject(ctx, projectId);
  const synthesis = await ctx.container.store.syntheses.findById(projectId, synthesisId);
  if (!synthesis) throw notFound('Synthesis');
  return synthesis;
}

/** Every evidence item must exist in the project and its participant must allow AI analysis. */
async function requireAnalysableEvidence(ctx: ActionContext, projectId: string, evidenceIds: readonly string[]) {
  const unique = [...new Set(evidenceIds)];
  const evidence = await ctx.container.store.evidence.findMany(projectId, unique);
  if (evidence.length !== unique.length) throw notFound('One or more evidence items');
  if (evidence.some((item) => item.redacted_at)) throw conflict('EVIDENCE_REDACTED', 'Redacted evidence cannot be analysed.');
  for (const participantId of new Set(evidence.flatMap((item) => (item.participant_id ? [item.participant_id] : [])))) {
    await requireCurrentConsent(ctx.container.store, projectId, participantId, ['ai_analysis']);
  }
  return evidence;
}

export async function synthesizeEvidence(ctx: ActionContext, projectId: string, evidenceIds: readonly string[], question: string): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'claude');
  const evidence = await requireAnalysableEvidence(ctx, projectId, evidenceIds);
  return enqueueJob(ctx, {
    projectId,
    kind: 'claude.synthesize',
    provider: 'claude',
    payload: { evidence_ids: evidence.map((item) => item.id), research_question: question },
    dependsOn: evidence.flatMap((item) => (item.job_id ? [item.job_id] : [])),
  });
}

export async function evaluateSynthesis(ctx: ActionContext, projectId: string, synthesisId: string): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'claude');
  const synthesis = await ctx.container.store.syntheses.findById(projectId, synthesisId);
  if (!synthesis) throw notFound('Synthesis');
  await requireAnalysableEvidence(ctx, projectId, synthesis.findings.flatMap((finding) => finding.evidence_ids));
  return enqueueJob(ctx, {
    projectId,
    kind: 'claude.evaluate',
    provider: 'claude',
    payload: { synthesis_id: synthesis.id },
    dependsOn: [synthesis.job_id],
  });
}

/** External write: only a ux_report an independent reviewer approved in the workflow, pinned to its digest. */
export async function publishFindings(ctx: ActionContext, projectId: string, artifactId: string, destinationKey: string): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'notion');
  const dataSourceId = ctx.container.providers.notion.resolveDestination(destinationKey);
  if (!dataSourceId) throw unprocessable('UNKNOWN_DESTINATION', 'destination_key is not an allow-listed publication target.');
  const report = requireApprovedReport(await ctx.container.workflow.listFindings(ctx.principal.token, projectId), artifactId);
  return enqueueJob(ctx, {
    projectId,
    kind: 'notion.publish',
    provider: 'notion',
    payload: { artifact_id: artifactId, artifact_digest: report[0]?.artifactDigest, data_source_id: dataSourceId },
  });
}

/**
 * Participant deletion. Local effects are immediate (consent withdrawn for every purpose,
 * evidence redacted) so no further processing can start; upstream deletion and erasure of
 * contact details run in the job.
 */
/**
 * Erasure is a privacy duty, open to authors and operators. It must stay possible for participants
 * whose project the workflow server no longer knows (for example rows kept by migration v2); only
 * an operator with full scope may erase those.
 */
async function loadProjectForErasure(ctx: ActionContext, projectId: string): Promise<void> {
  try {
    await loadOperableProject(ctx, projectId);
  } catch (error) {
    const orphan = error instanceof ApiError && error.status === 404;
    if (!orphan || ctx.principal.role !== 'operator' || ctx.principal.projects !== '*') throw error;
    ctx.container.logger.warn({ projectId }, 'erasing a participant of a project unknown to the workflow server');
  }
}

export async function requestDeletion(ctx: ActionContext, projectId: string, participantId: string): Promise<JobRecord> {
  await loadProjectForErasure(ctx, projectId);
  const { store, clock, ids, logger } = ctx.container;
  const latest = await store.consents.latestForParticipant(projectId, participantId);
  const participant = await store.participants.findById(projectId, participantId);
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
  return ctx.commit(async (tx) => {
    await tx.consents.create(withdrawal);
    const redacted = await tx.evidence.redactForParticipant(projectId, participantId, now);
    await audit(tx, ctx, 'privacy.deletion_requested', { projectId, targetId: participantId });
    logger.info({ projectId, redacted }, 'participant deletion requested');
    return enqueue(tx, ctx, { projectId, kind: 'privacy.delete_participant', provider: null, payload: { participant_id: participantId } });
  });
}
