// Handlers for evidence ingestion (Koji, tl;dv), analysis (Claude), publication (Notion),
// participant deletion and webhook replay.
import { z } from 'zod';
import { iso } from '../lib/clock.ts';
import { ProviderError } from '../lib/errors.ts';
import type { TranscriptSegment } from '../providers/types.ts';
import { requireApprovedReport, requireConsent, requireCurrentConsent } from '../services/gates.ts';
import { gate, JobRejected, recordResource, type HandlerContext, type JobHandler } from './types.ts';

const ImportPayload = z.object({ external_id: z.string(), consent_id: z.uuid(), participant_id: z.uuid() });

async function storeSegments(
  context: HandlerContext,
  provider: 'koji' | 'tldv',
  payload: z.infer<typeof ImportPayload>,
  segments: readonly TranscriptSegment[],
  kind: string,
  externalId: string,
): Promise<string> {
  const { container, job } = context;
  const now = iso(container.clock);
  return container.store.transaction(async (tx) => {
    for (const segment of segments) {
      await tx.evidence.insertIfAbsent({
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
    return recordResource(context, provider, kind, externalId, payload.participant_id, tx);
  });
}

const importInterview: JobHandler = async (context) => {
  const payload = ImportPayload.parse(context.job.payload);
  const { store, providers } = context.container;
  await gate(() => requireConsent(store, context.job.project_id, payload.consent_id, ['interview', 'transcription']));
  const interview = await providers.koji.fetchInterview(payload.external_id);
  return { resultId: await storeSegments(context, 'koji', payload, interview.segments, 'interview', interview.externalId) };
};

const importRecording: JobHandler = async (context) => {
  const payload = ImportPayload.parse(context.job.payload);
  const { store, providers } = context.container;
  await gate(() => requireConsent(store, context.job.project_id, payload.consent_id, ['recording', 'transcription']));
  const recording = await providers.tldv.fetchTranscript(payload.external_id);
  return { resultId: await storeSegments(context, 'tldv', payload, recording.segments, 'recording', recording.externalId) };
};

async function loadAnalysableEvidence(context: HandlerContext, ids: readonly string[]) {
  const { store } = context.container;
  const evidence = (await store.evidence.findMany(context.job.project_id, ids)).filter((item) => !item.redacted_at);
  for (const participantId of new Set(evidence.flatMap((item) => (item.participant_id ? [item.participant_id] : [])))) {
    await gate(() => requireCurrentConsent(store, context.job.project_id, participantId, ['ai_analysis']));
  }
  if (evidence.length === 0) throw new JobRejected('NO_EVIDENCE', 'No analysable evidence remains for this request.');
  return evidence;
}

/** Stores the model output as an untrusted draft; it becomes a finding only when an author submits it to the workflow. */
const synthesize: JobHandler = async (context) => {
  const payload = z.object({ evidence_ids: z.array(z.uuid()), research_question: z.string() }).parse(context.job.payload);
  const { container, job, signal } = context;
  const evidence = await loadAnalysableEvidence(context, payload.evidence_ids);
  const output = await container.providers.claude.synthesize(
    { researchQuestion: payload.research_question, evidence: evidence.map((item) => ({ id: item.id, content: item.content })) },
    signal,
  );
  const draft = await container.store.syntheses.create({
    id: container.ids(),
    project_id: job.project_id,
    job_id: job.id,
    research_question: payload.research_question,
    findings: output.findings.map((finding) => ({ claim: finding.claim, evidence_ids: [...finding.evidenceIds] })),
    actor_id: job.actor_id,
    created_at: iso(container.clock),
  });
  return { resultId: draft.id };
};

const evaluate: JobHandler = async (context) => {
  const payload = z.object({ synthesis_id: z.uuid() }).parse(context.job.payload);
  const { container, job, signal } = context;
  const synthesis = await container.store.syntheses.findById(job.project_id, payload.synthesis_id);
  if (!synthesis) throw new JobRejected('SYNTHESIS_MISSING', 'The synthesis no longer exists.');
  const evidence = new Map(
    (await loadAnalysableEvidence(context, synthesis.findings.flatMap((finding) => finding.evidence_ids))).map((item) => [item.id, item]),
  );
  const output = await container.providers.claude.evaluate(
    {
      findings: synthesis.findings.map((finding, index) => ({
        id: `${synthesis.id}:${index}`,
        claim: finding.claim,
        evidence: finding.evidence_ids.flatMap((id) => {
          const item = evidence.get(id);
          return item ? [{ id, content: item.content }] : [];
        }),
      })),
    },
    signal,
  );
  const evaluation = await container.store.evaluations.create({
    id: container.ids(),
    project_id: job.project_id,
    synthesis_id: synthesis.id,
    job_id: job.id,
    verdicts: output.verdicts.map(({ findingId, supported, rationale }) => ({ findingId, supported, rationale })),
    created_at: iso(container.clock),
  });
  return { resultId: evaluation.id };
};

/** Re-checks approval with the service credential: the report must still be active and approved at the requested digest. */
const publish: JobHandler = async (context) => {
  const payload = z
    .object({ artifact_id: z.string(), artifact_digest: z.string().regex(/^[a-f0-9]{64}$/), data_source_id: z.string() })
    .parse(context.job.payload);
  const { container, job } = context;
  const { workflow, env } = container;
  const report = await gate(async () =>
    requireApprovedReport(await workflow.listFindings(env.WORKFLOW_SERVICE_TOKEN, job.project_id), payload.artifact_id, payload.artifact_digest),
  );
  const project = await gate(() => workflow.getProject(env.WORKFLOW_SERVICE_TOKEN, job.project_id));
  const page = await container.providers.notion.publishPage({
    dataSourceId: payload.data_source_id,
    title: `${project.name}: findings (${iso(container.clock).slice(0, 10)})`,
    findings: report.map((finding) => ({ claim: `${finding.observation} ${finding.interpretation}`, evidenceIds: [...finding.evidenceRefs] })),
  });
  return { resultId: await recordResource(context, 'notion', 'page', page.externalId) };
};

const deleteParticipant: JobHandler = async ({ container, job }) => {
  const { participant_id: participantId } = z.object({ participant_id: z.uuid() }).parse(job.payload);
  const { store, cipher, providers } = container;
  const participant = await store.participants.findById(job.project_id, participantId);
  const email = participant?.email_encrypted ? cipher.decrypt(participant.email_encrypted) : null;
  for (const resource of await store.resources.listForParticipant(job.project_id, participantId)) {
    if (resource.provider === 'attio' && resource.external_id && providers.attio.enabled) {
      await providers.attio.deletePerson(resource.external_id).catch((error: unknown) => {
        if (!(error instanceof ProviderError && error.status === 404)) throw error;
      });
    }
  }
  if (email && providers.brevo.enabled) await providers.brevo.deleteContact(email);
  const now = iso(container.clock);
  await store.transaction(async (tx) => {
    await tx.evidence.redactForParticipant(job.project_id, participantId, now);
    await tx.participants.erase(job.project_id, participantId, now);
  });
  return { resultId: null };
};

const processWebhook: JobHandler = async ({ container, job }) => {
  const { event_id: eventId } = z.object({ event_id: z.uuid() }).parse(job.payload);
  const event = await container.store.webhooks.findById(eventId);
  if (!event) throw new JobRejected('EVENT_MISSING', 'The webhook event no longer exists.');
  await container.store.webhooks.mark(event.id, 'processed', job.project_id, iso(container.clock));
  return { resultId: event.id };
};

export const researchHandlers: Readonly<Record<string, JobHandler>> = {
  'koji.import_interview': importInterview,
  'tldv.import_recording': importRecording,
  'claude.synthesize': synthesize,
  'claude.evaluate': evaluate,
  'notion.publish': publish,
  'privacy.delete_participant': deleteParticipant,
  'webhook.process': processWebhook,
};
