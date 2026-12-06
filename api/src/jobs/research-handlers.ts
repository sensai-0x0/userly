// Handlers for evidence ingestion (Koji, tl;dv), analysis (Claude), publication (Notion),
// phase transitions, participant deletion and webhook replay.
import { z } from 'zod';
import { iso } from '../lib/clock.ts';
import { ApiError, ProviderError } from '../lib/errors.ts';
import type { TranscriptSegment } from '../providers/types.ts';
import { PhaseSchema } from '../schemas/common.ts';
import { evaluatePhaseTransition, requireApprovedFindings, requireConsent, requireCurrentConsent } from '../services/gates.ts';
import { JobRejected, recordResource, type HandlerContext, type JobHandler } from './types.ts';

const gate = <T>(run: () => T): T => {
  try {
    return run();
  } catch (error) {
    if (error instanceof ApiError) throw new JobRejected(error.code, error.message);
    throw error;
  }
};

const ImportPayload = z.object({ external_id: z.string(), consent_id: z.uuid(), participant_id: z.uuid() });

function storeSegments(
  context: HandlerContext,
  provider: 'koji' | 'tldv',
  payload: z.infer<typeof ImportPayload>,
  segments: readonly TranscriptSegment[],
): void {
  const { container, job } = context;
  const now = iso(container.clock);
  container.db.transaction(() => {
    for (const segment of segments) {
      container.repos.evidence.insertIfAbsent({
        id: container.ids(),
        project_id: job.project_id,
        source_id: segment.sourceId,
        provider,
        participant_id: payload.participant_id,
        content: segment.content,
        consent_id: payload.consent_id,
        captured_at: new Date(segment.capturedAt).toISOString(),
        job_id: job.id,
        redacted_at: null,
        created_at: now,
      });
    }
  })();
}

const importInterview: JobHandler = async (context) => {
  const payload = ImportPayload.parse(context.job.payload);
  gate(() => requireConsent(context.container.repos, context.job.project_id, payload.consent_id, ['interview', 'transcription']));
  const interview = await context.container.providers.koji.fetchInterview(payload.external_id);
  storeSegments(context, 'koji', payload, interview.segments);
  return { resultId: recordResource(context, 'koji', 'interview', interview.externalId, payload.participant_id) };
};

const importRecording: JobHandler = async (context) => {
  const payload = ImportPayload.parse(context.job.payload);
  gate(() => requireConsent(context.container.repos, context.job.project_id, payload.consent_id, ['recording', 'transcription']));
  const recording = await context.container.providers.tldv.fetchTranscript(payload.external_id);
  storeSegments(context, 'tldv', payload, recording.segments);
  return { resultId: recordResource(context, 'tldv', 'recording', recording.externalId, payload.participant_id) };
};

function loadAnalysableEvidence(context: HandlerContext, ids: readonly string[]) {
  const { repos } = context.container;
  const evidence = repos.evidence.findMany(context.job.project_id, ids).filter((item) => !item.redacted_at);
  for (const participantId of new Set(evidence.flatMap((item) => (item.participant_id ? [item.participant_id] : [])))) {
    gate(() => requireCurrentConsent(repos, context.job.project_id, participantId, ['ai_analysis']));
  }
  if (evidence.length === 0) throw new JobRejected('NO_EVIDENCE', 'No analysable evidence remains for this request.');
  return evidence;
}

const synthesize: JobHandler = async (context) => {
  const payload = z.object({ evidence_ids: z.array(z.uuid()), research_question: z.string() }).parse(context.job.payload);
  const { container, job, signal } = context;
  const evidence = loadAnalysableEvidence(context, payload.evidence_ids);
  const output = await container.providers.claude.synthesize(
    { researchQuestion: payload.research_question, evidence: evidence.map((item) => ({ id: item.id, content: item.content })) },
    signal,
  );
  const now = iso(container.clock);
  container.repos.findings.createMany(
    output.findings.map((finding) => ({
      id: container.ids(),
      project_id: job.project_id,
      claim: finding.claim,
      evidence_ids: finding.evidenceIds,
      status: 'draft' as const,
      author_id: job.actor_id,
      job_id: job.id,
      reviewed_by: null,
      review_reason: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    })),
  );
  return { resultId: recordResource(context, 'claude', 'synthesis', null) };
};

const evaluate: JobHandler = async (context) => {
  const payload = z.object({ finding_ids: z.array(z.uuid()) }).parse(context.job.payload);
  const { container, job, signal } = context;
  const findings = container.repos.findings.findMany(job.project_id, payload.finding_ids);
  const evidence = new Map(loadAnalysableEvidence(context, findings.flatMap((finding) => finding.evidence_ids)).map((item) => [item.id, item]));
  const output = await container.providers.claude.evaluate(
    {
      findings: findings.map((finding) => ({
        id: finding.id,
        claim: finding.claim,
        evidence: finding.evidence_ids.flatMap((id) => {
          const item = evidence.get(id);
          return item ? [{ id, content: item.content }] : [];
        }),
      })),
    },
    signal,
  );
  const id = container.ids();
  container.db
    .query('INSERT INTO evaluations (id, project_id, job_id, verdicts, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, job.project_id, job.id, JSON.stringify(output.verdicts), iso(container.clock));
  return { resultId: id };
};

const publish: JobHandler = async (context) => {
  const payload = z.object({ finding_ids: z.array(z.uuid()), data_source_id: z.string() }).parse(context.job.payload);
  const { container, job } = context;
  const findings = gate(() => requireApprovedFindings(container.repos, job.project_id, payload.finding_ids));
  const project = container.repos.projects.findById(job.project_id);
  const page = await container.providers.notion.publishPage({
    dataSourceId: payload.data_source_id,
    title: `${project?.name ?? 'Research'}: findings (${iso(container.clock).slice(0, 10)})`,
    findings: findings.map((finding) => ({ claim: finding.claim, evidenceIds: finding.evidence_ids })),
  });
  return { resultId: recordResource(context, 'notion', 'page', page.externalId) };
};

const transitionPhase: JobHandler = async ({ container, job }) => {
  const { target_phase: target } = z.object({ target_phase: PhaseSchema }).parse(job.payload);
  const project = container.repos.projects.findById(job.project_id);
  if (!project) throw new JobRejected('PROJECT_MISSING', 'The project no longer exists.');
  const approved =
    container.db
      .query<{ count: number }, [string]>(`SELECT COUNT(*) AS count FROM findings WHERE project_id = ? AND status = 'approved'`)
      .get(job.project_id)?.count ?? 0;
  gate(() => evaluatePhaseTransition(project.phase, target, approved));
  container.repos.projects.updatePhase(job.project_id, target, project.state, iso(container.clock));
  return { resultId: job.project_id };
};

const deleteParticipant: JobHandler = async ({ container, job }) => {
  const { participant_id: participantId } = z.object({ participant_id: z.uuid() }).parse(job.payload);
  const participant = container.repos.participants.findById(job.project_id, participantId);
  const email = participant?.email_encrypted ? container.cipher.decrypt(participant.email_encrypted) : null;
  for (const resource of container.repos.ops.listParticipantResources(job.project_id, participantId)) {
    if (resource.provider === 'attio' && resource.external_id && container.providers.attio.enabled) {
      await container.providers.attio.deletePerson(resource.external_id).catch((error: unknown) => {
        if (!(error instanceof ProviderError && error.status === 404)) throw error;
      });
    }
  }
  if (email && container.providers.brevo.enabled) await container.providers.brevo.deleteContact(email);
  const now = iso(container.clock);
  container.repos.evidence.redactForParticipant(job.project_id, participantId, now);
  container.repos.participants.erase(job.project_id, participantId, now);
  return { resultId: null };
};

const processWebhook: JobHandler = async ({ container, job }) => {
  const { event_id: eventId } = z.object({ event_id: z.uuid() }).parse(job.payload);
  const event = container.repos.ops.findWebhookEvent(eventId);
  if (!event) throw new JobRejected('EVENT_MISSING', 'The webhook event no longer exists.');
  container.repos.ops.markWebhookEvent(event.id, 'processed', job.project_id, iso(container.clock));
  return { resultId: event.id };
};

export const researchHandlers: Readonly<Record<string, JobHandler>> = {
  'koji.import_interview': importInterview,
  'tldv.import_recording': importRecording,
  'claude.synthesize': synthesize,
  'claude.evaluate': evaluate,
  'notion.publish': publish,
  'research.transition_phase': transitionPhase,
  'privacy.delete_participant': deleteParticipant,
  'webhook.process': processWebhook,
};
