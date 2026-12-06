// Provider-backed research actions. Each validates gates first (reads only), then writes its
// records and the queued job in one unit of work and returns the job (202 Accepted). Job payloads
// carry pseudonymous ids only, never contact details; handlers decrypt what they need at
// execution time and re-check consent there.
import { z } from 'zod';
import { iso } from '../lib/clock.ts';
import { hmac } from '../lib/crypto.ts';
import { notFound, unprocessable } from '../lib/errors.ts';
import type { JobRecord } from '../repositories/ports.ts';
import type {
  CreateBookingBody,
  CreateMeetingSpaceBody,
  CreateSurveyBody,
  ImportBody,
  ProductSurveyBody,
  RunAutomationBody,
  SendInvitationBody,
  UpsertParticipantBody,
} from '../schemas/requests.ts';
import { audit, type ActionContext } from './context.ts';
import { requireConsent, requireCurrentConsent } from './gates.ts';
import { enqueue, enqueueJob, requireProvider } from './jobs.ts';
import { loadWritableProject } from './projects.ts';

type Input<T extends z.ZodType> = z.infer<T>;

async function requireParticipant(ctx: ActionContext, projectId: string, participantId: string) {
  const participant = await ctx.container.store.participants.findById(projectId, participantId);
  if (!participant || participant.deleted_at) throw notFound('Participant');
  return participant;
}

export async function createSurvey(ctx: ActionContext, projectId: string, body: Input<typeof CreateSurveyBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'tally');
  return enqueueJob(ctx, { projectId, kind: 'tally.create_form', provider: 'tally', payload: body });
}

export async function upsertParticipant(ctx: ActionContext, projectId: string, body: Input<typeof UpsertParticipantBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'attio');
  const { cipher, env, clock, store } = ctx.container;
  const consent = await requireConsent(store, projectId, body.consent_id, ['contact']);
  const now = iso(clock);
  const email = body.email.trim().toLowerCase();
  return ctx.commit(async (tx) => {
    await tx.participants.upsert({
      id: consent.participant_id,
      project_id: projectId,
      email_hash: hmac('sha256', env.PII_ENCRYPTION_KEY, `${projectId}:${email}`, 'hex'),
      email_encrypted: cipher.encrypt(email),
      name_encrypted: body.name ? cipher.encrypt(body.name) : null,
      consent_id: consent.id,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
    await audit(tx, ctx, 'participant.upserted', { projectId, targetId: consent.participant_id });
    return enqueue(tx, ctx, { projectId, kind: 'attio.assert_person', provider: 'attio', payload: { participant_id: consent.participant_id } });
  });
}

export async function sendInvitation(ctx: ActionContext, projectId: string, body: Input<typeof SendInvitationBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'brevo');
  await requireParticipant(ctx, projectId, body.participant_id);
  await requireConsent(ctx.container.store, projectId, body.consent_id, ['contact'], body.participant_id);
  const templateId = ctx.container.providers.brevo.resolveTemplate(body.template_id);
  if (templateId === null) throw unprocessable('UNKNOWN_TEMPLATE', 'template_id is not an allow-listed invitation template.');
  return enqueueJob(ctx, {
    projectId,
    kind: 'brevo.send_invitation',
    provider: 'brevo',
    payload: { participant_id: body.participant_id, template_id: templateId },
  });
}

export async function runAutomation(ctx: ActionContext, projectId: string, body: Input<typeof RunAutomationBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'make');
  const scenarioId = ctx.container.providers.make.resolveScenario(body.workflow_key);
  if (scenarioId === null) throw unprocessable('UNKNOWN_WORKFLOW', 'workflow_key is not an allow-listed automation.');
  for (const id of body.resource_ids ?? []) {
    if (!(await ctx.container.store.resources.find(projectId, id))) throw notFound(`Resource ${id}`);
  }
  return enqueueJob(ctx, {
    projectId,
    kind: 'make.run_scenario',
    provider: 'make',
    payload: { scenario_id: scenarioId, workflow_key: body.workflow_key, resource_ids: body.resource_ids ?? [] },
  });
}

export async function createBooking(ctx: ActionContext, projectId: string, body: Input<typeof CreateBookingBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'cal');
  await requireParticipant(ctx, projectId, body.participant_id);
  await requireCurrentConsent(ctx.container.store, projectId, body.participant_id, ['interview']);
  const eventTypeId = ctx.container.providers.cal.resolveEventType(body.event_type_key);
  if (eventTypeId === null) throw unprocessable('UNKNOWN_EVENT_TYPE', 'event_type_key is not an allow-listed event type.');
  if (Date.parse(body.start) <= ctx.container.clock.now().getTime()) {
    throw unprocessable('START_IN_PAST', 'start must be in the future.');
  }
  return enqueueJob(ctx, {
    projectId,
    kind: 'cal.create_booking',
    provider: 'cal',
    payload: { participant_id: body.participant_id, event_type_id: eventTypeId, start: body.start, timezone: body.timezone },
  });
}

async function importEvidence(
  ctx: ActionContext,
  projectId: string,
  body: Input<typeof ImportBody>,
  provider: 'koji' | 'tldv',
  purposes: readonly ('interview' | 'recording' | 'transcription')[],
): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, provider);
  const consent = await requireConsent(ctx.container.store, projectId, body.consent_id, purposes);
  return enqueueJob(ctx, {
    projectId,
    kind: provider === 'koji' ? 'koji.import_interview' : 'tldv.import_recording',
    provider,
    payload: { external_id: body.external_id, consent_id: consent.id, participant_id: consent.participant_id },
  });
}

export const importAiInterview = (ctx: ActionContext, projectId: string, body: Input<typeof ImportBody>) =>
  importEvidence(ctx, projectId, body, 'koji', ['interview', 'transcription']);

export const importRecording = (ctx: ActionContext, projectId: string, body: Input<typeof ImportBody>) =>
  importEvidence(ctx, projectId, body, 'tldv', ['recording', 'transcription']);

export async function createMeetingSpace(ctx: ActionContext, projectId: string, body: Input<typeof CreateMeetingSpaceBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'google-meet');
  await requireParticipant(ctx, projectId, body.participant_id);
  await requireCurrentConsent(ctx.container.store, projectId, body.participant_id, ['interview']);
  return enqueueJob(ctx, {
    projectId,
    kind: 'google-meet.create_space',
    provider: 'google-meet',
    payload: { participant_id: body.participant_id },
  });
}

export async function createProductSurvey(ctx: ActionContext, projectId: string, body: Input<typeof ProductSurveyBody>): Promise<JobRecord> {
  await loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'posthog');
  return enqueueJob(ctx, { projectId, kind: 'posthog.create_survey', provider: 'posthog', payload: body });
}
