// Provider-backed actions (Tally, Attio, Brevo, Make, Cal.com, Koji, tl;dv, Google Meet, PostHog).
import type { z } from '@hono/zod-openapi';
import { accepted, idempotent } from '../http/idempotency.ts';
import { actionContext, type App } from '../http/types.ts';
import { toJob, type JobRecord } from '../repositories/jobs.ts';
import {
  CreateBookingBody,
  CreateMeetingSpaceBody,
  CreateSurveyBody,
  ImportBody,
  ProductSurveyBody,
  RunAutomationBody,
  SendInvitationBody,
  UpsertParticipantBody,
} from '../schemas/requests.ts';
import * as actions from '../services/actions.ts';
import type { ActionContext } from '../services/context.ts';
import { jobRoute, validated } from './factory.ts';

const base = '/v1/projects/{project_id}';

type Action<B extends z.ZodType> = (ctx: ActionContext, projectId: string, body: z.infer<B>) => JobRecord;

interface Definition<B extends z.ZodType> {
  readonly path: string;
  readonly operationId: string;
  readonly tag: string;
  readonly summary: string;
  readonly body: B;
  readonly run: Action<B>;
}

function register<B extends z.ZodType>(app: App, definition: Definition<B>): void {
  const route = jobRoute({ ...definition, provider: definition.tag });
  app.openapi(route, (c) => {
    const { project_id: projectId } = validated<{ project_id: string }>(c, 'param');
    const body = validated<z.infer<B>>(c, 'json');
    return idempotent(c, body, () => {
      const job = definition.run(actionContext(c), projectId, body);
      return accepted(job, toJob(job));
    });
  });
}

export function registerProviderRoutes(app: App): void {
  register(app, { path: `${base}/surveys`, operationId: 'create_survey', tag: 'tally', summary: 'Create a screener survey (draft) in Tally', body: CreateSurveyBody, run: actions.createSurvey });
  register(app, { path: `${base}/participants`, operationId: 'upsert_participant', tag: 'attio', summary: 'Upsert a consented participant into the CRM', body: UpsertParticipantBody, run: actions.upsertParticipant });
  register(app, { path: `${base}/invitations`, operationId: 'send_invitation', tag: 'brevo', summary: 'Send a templated research invitation', body: SendInvitationBody, run: actions.sendInvitation });
  register(app, { path: `${base}/automations/runs`, operationId: 'run_automation', tag: 'make', summary: 'Run an allow-listed Make scenario', body: RunAutomationBody, run: actions.runAutomation });
  register(app, { path: `${base}/bookings`, operationId: 'create_booking', tag: 'cal', summary: 'Book an interview slot', body: CreateBookingBody, run: actions.createBooking });
  register(app, { path: `${base}/interviews/imports`, operationId: 'import_ai_interview', tag: 'koji', summary: 'Import an AI-moderated interview as evidence', body: ImportBody, run: actions.importAiInterview });
  register(app, { path: `${base}/recordings/imports`, operationId: 'import_recording', tag: 'tldv', summary: 'Import a recorded interview transcript as evidence', body: ImportBody, run: actions.importRecording });
  register(app, { path: `${base}/meeting-spaces`, operationId: 'create_meeting_space', tag: 'google-meet', summary: 'Create a Google Meet space for an interview', body: CreateMeetingSpaceBody, run: actions.createMeetingSpace });
  register(app, { path: `${base}/product-surveys`, operationId: 'create_product_survey', tag: 'posthog', summary: 'Create an in-product survey (draft)', body: ProductSurveyBody, run: actions.createProductSurvey });
}
