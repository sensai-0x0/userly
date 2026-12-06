// Handlers for recruitment and scheduling providers: Tally, Attio, Brevo, Make, Cal.com,
// Google Meet and PostHog.
import { z } from 'zod';
import { ApiError } from '../lib/errors.ts';
import { CreateSurveyBody, ProductSurveyBody } from '../schemas/requests.ts';
import { requireCurrentConsent } from '../services/gates.ts';
import { contactOf, JobRejected, recordResource, type HandlerContext, type JobHandler } from './types.ts';

const ParticipantPayload = z.object({ participant_id: z.uuid() });

/** Re-evaluate consent at execution time; a withdrawal after acceptance stops the action. */
function consentStillGranted(context: HandlerContext, participantId: string, purposes: Parameters<typeof requireCurrentConsent>[3]) {
  try {
    requireCurrentConsent(context.container.repos, context.job.project_id, participantId, purposes);
  } catch (error) {
    if (error instanceof ApiError) throw new JobRejected(error.code, error.message);
    throw error;
  }
}

const createForm: JobHandler = async (context) => {
  const input = CreateSurveyBody.parse(context.job.payload);
  const form = await context.container.providers.tally.createForm(input);
  return { resultId: recordResource(context, 'tally', 'form', form.externalId) };
};

const assertPerson: JobHandler = async (context) => {
  const { participant_id: participantId } = ParticipantPayload.parse(context.job.payload);
  consentStillGranted(context, participantId, ['contact']);
  const contact = contactOf(context.container, context.job.project_id, participantId);
  const record = await context.container.providers.attio.assertPerson({ ...contact, participantId });
  return { resultId: recordResource(context, 'attio', 'person', record.externalId, participantId) };
};

const sendInvitation: JobHandler = async (context) => {
  const payload = ParticipantPayload.extend({ template_id: z.number().int().positive() }).parse(context.job.payload);
  consentStillGranted(context, payload.participant_id, ['contact']);
  const { brevo } = context.container.providers;
  const contact = contactOf(context.container, context.job.project_id, payload.participant_id);
  if (await brevo.isContactBlocked(contact.email)) {
    throw new JobRejected('CONTACT_UNSUBSCRIBED', 'The participant has unsubscribed from email; the invitation was not sent.');
  }
  const message = await brevo.sendTemplate({
    templateId: payload.template_id,
    email: contact.email,
    name: contact.name,
    params: { participant_ref: payload.participant_id },
  });
  return { resultId: recordResource(context, 'brevo', 'email', message.externalId, payload.participant_id) };
};

const runScenario: JobHandler = async (context) => {
  const payload = z
    .object({ scenario_id: z.number().int().positive(), workflow_key: z.string(), resource_ids: z.array(z.uuid()) })
    .parse(context.job.payload);
  const run = await context.container.providers.make.runScenario(payload.scenario_id, {
    project_id: context.job.project_id,
    job_id: context.job.id,
    workflow_key: payload.workflow_key,
    resource_ids: payload.resource_ids,
  });
  return { resultId: recordResource(context, 'make', 'execution', run.externalId) };
};

const createBooking: JobHandler = async (context) => {
  const payload = ParticipantPayload.extend({
    event_type_id: z.number().int().positive(),
    start: z.string(),
    timezone: z.string(),
  }).parse(context.job.payload);
  consentStillGranted(context, payload.participant_id, ['interview']);
  const contact = contactOf(context.container, context.job.project_id, payload.participant_id);
  const booking = await context.container.providers.cal.createBooking({
    eventTypeId: payload.event_type_id,
    start: payload.start,
    timeZone: payload.timezone,
    email: contact.email,
    name: contact.name ?? 'Research participant',
    participantId: payload.participant_id,
  });
  return { resultId: recordResource(context, 'cal', 'booking', booking.externalId, payload.participant_id) };
};

const createSpace: JobHandler = async (context) => {
  const { participant_id: participantId } = ParticipantPayload.parse(context.job.payload);
  consentStillGranted(context, participantId, ['interview']);
  const space = await context.container.providers['google-meet'].createSpace();
  return { resultId: recordResource(context, 'google-meet', 'space', space.externalId, participantId) };
};

const createProductSurvey: JobHandler = async (context) => {
  const survey = await context.container.providers.posthog.createSurvey(ProductSurveyBody.parse(context.job.payload));
  return { resultId: recordResource(context, 'posthog', 'survey', survey.externalId) };
};

export const outreachHandlers: Readonly<Record<string, JobHandler>> = {
  'tally.create_form': createForm,
  'attio.assert_person': assertPerson,
  'brevo.send_invitation': sendInvitation,
  'make.run_scenario': runScenario,
  'cal.create_booking': createBooking,
  'google-meet.create_space': createSpace,
  'posthog.create_survey': createProductSurvey,
};
