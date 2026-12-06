/**
 * Research activities offered by the external research API (`api/`), grouped by
 * purpose rather than provider. The workbench has no browser client for that
 * service yet, so every activity reports `connection: 'not-connected'` and the UI
 * must say so. Nothing here performs I/O. See docs/design/userly-redesign/audit.md §2.2.
 */

export type Purpose = 'understand' | 'measure' | 'observe' | 'recruit' | 'synthesise';
export type Connection = 'not-connected';

export interface ResearchActivity {
  id: string;
  purpose: Purpose;
  title: string;
  summary: string;
  /** API operations that implement the activity (`external_openapi.yaml`). */
  operations: readonly string[];
  /** Providers behind the adapters. Secondary detail, shown only on request. */
  providers: readonly string[];
  /** Participant data the activity touches, which needs consent before use. */
  consent: readonly string[];
  connection: Connection;
}

export const purposeLabels: Record<Purpose, { title: string; question: string }> = {
  understand: { title: 'Understand people', question: 'Who are they, what do they need and what do they use today?' },
  measure: { title: 'Measure demand', question: 'Would people choose this over their alternatives?' },
  observe: { title: 'Observe use', question: 'Can people complete the journey, and where do they struggle?' },
  recruit: { title: 'Recruit and consent', question: 'Who takes part, and what have they agreed to?' },
  synthesise: { title: 'Synthesise findings', question: 'What does the evidence support, and what is still unknown?' },
};

export const researchActivities: readonly ResearchActivity[] = [
  {
    id: 'survey', purpose: 'understand', title: 'Discovery survey',
    summary: 'Send neutral questions about needs and alternatives to a consented sample.',
    operations: ['create_survey'], providers: ['Tally'], consent: ['contact', 'survey responses'], connection: 'not-connected',
  },
  {
    id: 'interview', purpose: 'understand', title: 'Interviews',
    summary: 'Book and hold interviews, then import transcripts as evidence segments.',
    operations: ['create_booking', 'create_meeting_space', 'import_ai_interview', 'import_recording'],
    providers: ['Cal.com', 'Google Meet', 'Koji', 'tl;dv'], consent: ['contact', 'recording', 'transcript'], connection: 'not-connected',
  },
  {
    id: 'product-survey', purpose: 'measure', title: 'In-product survey',
    summary: 'Ask a validation question at the point of use, measured against an explicit threshold.',
    operations: ['create_product_survey'], providers: ['PostHog'], consent: ['product analytics'], connection: 'not-connected',
  },
  {
    id: 'usability', purpose: 'observe', title: 'Moderated usability session',
    summary: 'Observe participants attempting the mapped journey and record task outcomes.',
    operations: ['create_booking', 'create_meeting_space', 'import_recording'],
    providers: ['Cal.com', 'Google Meet', 'tl;dv'], consent: ['contact', 'recording'], connection: 'not-connected',
  },
  {
    id: 'participants', purpose: 'recruit', title: 'Participants and consent',
    summary: 'Hold pseudonymous participants, record consent per purpose, invite, and honour withdrawal and deletion.',
    operations: ['upsert_participant', 'record_consent', 'send_invitation', 'request_deletion'],
    providers: ['Attio', 'Brevo'], consent: ['contact'], connection: 'not-connected',
  },
  {
    id: 'synthesis', purpose: 'synthesise', title: 'Evidence synthesis',
    summary: 'Draft a synthesis from evidence segments. It stays untrusted until an author submits it for review.',
    operations: ['list_evidence', 'synthesize_evidence', 'evaluate_synthesis', 'publish_findings'],
    providers: ['Claude', 'Notion', 'Make'], consent: ['transcript'], connection: 'not-connected',
  },
];

export function activitiesByPurpose(activities: readonly ResearchActivity[] = researchActivities) {
  return (Object.keys(purposeLabels) as Purpose[]).map((purpose) => ({
    purpose, ...purposeLabels[purpose], activities: activities.filter((activity) => activity.purpose === purpose),
  })).filter((group) => group.activities.length > 0);
}

/** The activity that would run an artifact's plan, if one exists. */
const artifactActivities: Record<string, string> = { survey: 'survey', pmf: 'product-survey', usability: 'usability', live: 'product-survey' };

export function activityForArtifact(kind: string): ResearchActivity | undefined {
  const id = artifactActivities[kind];
  return id ? researchActivities.find((activity) => activity.id === id) : undefined;
}
