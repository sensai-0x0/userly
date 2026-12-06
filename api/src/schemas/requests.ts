// Request bodies, one per operation, matching external_openapi.yaml. Bounds (max lengths, array
// sizes) are added for safety; they tighten but never loosen the contract.
import { z } from '@hono/zod-openapi';
import { PhaseSchema, ShortText, Text, Uuid } from './common.ts';

const Key = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/, 'Use letters, digits, dot, underscore, colon or dash.');
const ExternalId = z.string().min(1).max(256);
const UuidList = (max: number) => z.array(Uuid).min(1).max(max);

export const CreateProjectBody = z.strictObject({ name: ShortText });

export const CreateSurveyBody = z.strictObject({
  title: ShortText,
  questions: z
    .array(
      z
        .strictObject({
          text: ShortText,
          kind: z.enum(['text', 'choice', 'rating']),
          options: z.array(ShortText).max(50).optional(),
        })
        .refine((question) => question.kind !== 'choice' || (question.options?.length ?? 0) >= 2, {
          message: 'Choice questions need at least two options.',
          path: ['options'],
        }),
    )
    .min(1)
    .max(100),
});

export const UpsertParticipantBody = z.strictObject({
  email: z.email().max(320),
  name: ShortText.optional(),
  consent_id: Uuid,
});

export const SendInvitationBody = z.strictObject({ participant_id: Uuid, template_id: Key, consent_id: Uuid });

export const RunAutomationBody = z.strictObject({
  workflow_key: Key,
  resource_ids: z.array(Uuid).max(100).optional(),
});

export const CreateBookingBody = z.strictObject({
  participant_id: Uuid,
  start: z.iso.datetime({ offset: true }),
  event_type_key: Key,
  timezone: z.string().min(1).max(64).refine(isTimeZone, 'Use an IANA time zone, for example Europe/London.'),
});

export const ImportBody = z.strictObject({ external_id: ExternalId, consent_id: Uuid });

export const CreateMeetingSpaceBody = z.strictObject({ participant_id: Uuid });

export const PublishFindingsBody = z.strictObject({ finding_ids: UuidList(100), destination_key: Key });

export const SynthesizeBody = z.strictObject({ evidence_ids: UuidList(200), research_question: Text });

export const ProductSurveyBody = z.strictObject({
  title: ShortText,
  questions: z.array(ShortText).min(1).max(20),
});

export const ReviewFindingBody = z.strictObject({
  decision: z.enum(['approved', 'rejected']),
  reason: Text,
});

export const TransitionPhaseBody = z.strictObject({ target_phase: PhaseSchema });

export const DeletionBody = z.strictObject({ participant_id: Uuid });

export const EvaluateBody = z.strictObject({ finding_ids: UuidList(100) });

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export type CreateSurveyInput = z.infer<typeof CreateSurveyBody>;
export type ProductSurveyInput = z.infer<typeof ProductSurveyBody>;
