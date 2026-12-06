// Provider-backed research actions. Each validates gates synchronously, then enqueues a durable
// job and returns it (202 Accepted). Job payloads carry pseudonymous ids only, never contact
// details; handlers decrypt what they need at execution time.
import { z } from 'zod';
import { iso } from '../lib/clock.ts';
import { hmac } from '../lib/crypto.ts';
import { notFound, unprocessable } from '../lib/errors.ts';
import type { JobRecord } from '../repositories/jobs.ts';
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
import { enqueue, requireProvider } from './jobs.ts';
import { loadWritableProject } from './projects.ts';

type Input<T extends z.ZodType> = z.infer<T>;

function requireParticipant(ctx: ActionContext, projectId: string, participantId: string) {
  const participant = ctx.container.repos.participants.findById(projectId, participantId);
  if (!participant || participant.deleted_at) throw notFound('Participant');
  return participant;
}

export function createSurvey(ctx: ActionContext, projectId: string, body: Input<typeof CreateSurveyBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'tally');
  return enqueue(ctx, { projectId, kind: 'tally.create_form', provider: 'tally', payload: body });
}

export function upsertParticipant(ctx: ActionContext, projectId: string, body: Input<typeof UpsertParticipantBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'attio');
  const consent = requireConsent(ctx.container.repos, projectId, body.consent_id, ['contact']);
  const { cipher, env, repos, clock } = ctx.container;
  const now = iso(clock);
  const email = body.email.trim().toLowerCase();
  repos.participants.upsert({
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
  audit(ctx, 'participant.upserted', { projectId, targetId: consent.participant_id });
  return enqueue(ctx, {
    projectId,
    kind: 'attio.assert_person',
    provider: 'attio',
    payload: { participant_id: consent.participant_id },
  });
}

export function sendInvitation(ctx: ActionContext, projectId: string, body: Input<typeof SendInvitationBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'brevo');
  requireParticipant(ctx, projectId, body.participant_id);
  requireConsent(ctx.container.repos, projectId, body.consent_id, ['contact'], body.participant_id);
  const templateId = ctx.container.providers.brevo.resolveTemplate(body.template_id);
  if (templateId === null) throw unprocessable('UNKNOWN_TEMPLATE', 'template_id is not an allow-listed invitation template.');
  return enqueue(ctx, {
    projectId,
    kind: 'brevo.send_invitation',
    provider: 'brevo',
    payload: { participant_id: body.participant_id, template_id: templateId },
  });
}

export function runAutomation(ctx: ActionContext, projectId: string, body: Input<typeof RunAutomationBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'make');
  const scenarioId = ctx.container.providers.make.resolveScenario(body.workflow_key);
  if (scenarioId === null) throw unprocessable('UNKNOWN_WORKFLOW', 'workflow_key is not an allow-listed automation.');
  for (const id of body.resource_ids ?? []) {
    if (!ctx.container.repos.ops.findResource(projectId, id)) throw notFound(`Resource ${id}`);
  }
  return enqueue(ctx, {
    projectId,
    kind: 'make.run_scenario',
    provider: 'make',
    payload: { scenario_id: scenarioId, workflow_key: body.workflow_key, resource_ids: body.resource_ids ?? [] },
  });
}

export function createBooking(ctx: ActionContext, projectId: string, body: Input<typeof CreateBookingBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'cal');
  requireParticipant(ctx, projectId, body.participant_id);
  requireCurrentConsent(ctx.container.repos, projectId, body.participant_id, ['interview']);
  const eventTypeId = ctx.container.providers.cal.resolveEventType(body.event_type_key);
  if (eventTypeId === null) throw unprocessable('UNKNOWN_EVENT_TYPE', 'event_type_key is not an allow-listed event type.');
  if (Date.parse(body.start) <= ctx.container.clock.now().getTime()) {
    throw unprocessable('START_IN_PAST', 'start must be in the future.');
  }
  return enqueue(ctx, {
    projectId,
    kind: 'cal.create_booking',
    provider: 'cal',
    payload: { participant_id: body.participant_id, event_type_id: eventTypeId, start: body.start, timezone: body.timezone },
  });
}

function importEvidence(
  ctx: ActionContext,
  projectId: string,
  body: Input<typeof ImportBody>,
  provider: 'koji' | 'tldv',
  purposes: readonly ('interview' | 'recording' | 'transcription')[],
): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, provider);
  const consent = requireConsent(ctx.container.repos, projectId, body.consent_id, purposes);
  return enqueue(ctx, {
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

export function createMeetingSpace(ctx: ActionContext, projectId: string, body: Input<typeof CreateMeetingSpaceBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'google-meet');
  requireParticipant(ctx, projectId, body.participant_id);
  requireCurrentConsent(ctx.container.repos, projectId, body.participant_id, ['interview']);
  return enqueue(ctx, {
    projectId,
    kind: 'google-meet.create_space',
    provider: 'google-meet',
    payload: { participant_id: body.participant_id },
  });
}

export function createProductSurvey(ctx: ActionContext, projectId: string, body: Input<typeof ProductSurveyBody>): JobRecord {
  loadWritableProject(ctx, projectId);
  requireProvider(ctx, 'posthog');
  return enqueue(ctx, { projectId, kind: 'posthog.create_survey', provider: 'posthog', payload: body });
}
