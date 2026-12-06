// Provider adapter contracts. Each upstream sits behind an application-owned adapter so that
// routes and jobs depend on these interfaces, never on vendor SDKs or URLs.
import type { CreateSurveyInput, ProductSurveyInput } from '../schemas/requests.ts';
import type { ProviderId } from '../schemas/common.ts';

export type HealthStatus = 'connected' | 'disconnected' | 'degraded' | 'unknown';

export interface RawWebhook {
  readonly headers: Headers;
  readonly query: URLSearchParams;
  readonly rawBody: string;
  readonly receivedAt: Date;
}

export type WebhookVerification =
  | { readonly ok: true; readonly eventId: string | null; readonly eventType: string | null; readonly externalId: string | null }
  | { readonly ok: false; readonly reason: string };

export interface ProviderAdapter {
  readonly id: ProviderId;
  readonly capabilities: readonly string[];
  /** True when credentials (and any feature flag) are configured. */
  readonly enabled: boolean;
  healthCheck(signal?: AbortSignal): Promise<HealthStatus>;
  /** Verify authenticity on raw bytes before any parsing. Absent = provider has no inbound webhooks. */
  verifyWebhook?(webhook: RawWebhook): WebhookVerification;
}

export interface ExternalRef {
  readonly externalId: string;
}

export interface TranscriptSegment {
  readonly sourceId: string;
  readonly content: string;
  readonly capturedAt: string;
}

export interface TallyAdapter extends ProviderAdapter {
  createForm(input: CreateSurveyInput): Promise<ExternalRef>;
}

export interface AttioAdapter extends ProviderAdapter {
  assertPerson(input: { email: string; name?: string; participantId: string }): Promise<ExternalRef>;
  deletePerson(recordId: string): Promise<void>;
}

export interface BrevoAdapter extends ProviderAdapter {
  /** Resolves an allow-listed template key to an upstream template id; null when unknown. */
  resolveTemplate(key: string): number | null;
  isContactBlocked(email: string): Promise<boolean>;
  sendTemplate(input: { templateId: number; email: string; name?: string; params: Record<string, string> }): Promise<ExternalRef>;
  deleteContact(email: string): Promise<void>;
}

export interface MakeAdapter extends ProviderAdapter {
  resolveScenario(workflowKey: string): number | null;
  runScenario(scenarioId: number, data: Record<string, unknown>): Promise<ExternalRef>;
}

export interface CalAdapter extends ProviderAdapter {
  resolveEventType(key: string): number | null;
  createBooking(input: { eventTypeId: number; start: string; timeZone: string; name: string; email: string; participantId: string }): Promise<ExternalRef>;
  cancelBooking(uid: string, reason: string): Promise<void>;
}

export interface KojiAdapter extends ProviderAdapter {
  fetchInterview(interviewId: string): Promise<{ readonly externalId: string; readonly complete: boolean; readonly segments: readonly TranscriptSegment[] }>;
}

export interface TldvAdapter extends ProviderAdapter {
  fetchTranscript(meetingId: string): Promise<{ readonly externalId: string; readonly segments: readonly TranscriptSegment[] }>;
}

export interface MeetAdapter extends ProviderAdapter {
  createSpace(): Promise<ExternalRef & { readonly meetingUri: string | null }>;
}

export interface NotionAdapter extends ProviderAdapter {
  resolveDestination(key: string): string | null;
  publishPage(input: { dataSourceId: string; title: string; findings: readonly { claim: string; evidenceIds: readonly string[] }[] }): Promise<ExternalRef & { readonly url: string | null }>;
}

export interface SynthesisInput {
  readonly researchQuestion: string;
  readonly evidence: readonly { readonly id: string; readonly content: string }[];
}

export interface SynthesisOutput {
  readonly findings: readonly { readonly claim: string; readonly evidenceIds: readonly string[] }[];
}

export interface EvaluationOutput {
  readonly verdicts: readonly { readonly findingId: string; readonly supported: boolean; readonly rationale: string }[];
}

export interface ClaudeAdapter extends ProviderAdapter {
  synthesize(input: SynthesisInput, signal?: AbortSignal): Promise<SynthesisOutput>;
  evaluate(input: { findings: readonly { id: string; claim: string; evidence: readonly { id: string; content: string }[] }[] }, signal?: AbortSignal): Promise<EvaluationOutput>;
}

export interface PostHogAdapter extends ProviderAdapter {
  createSurvey(input: ProductSurveyInput): Promise<ExternalRef>;
}

export interface ProviderRegistry {
  readonly tally: TallyAdapter;
  readonly attio: AttioAdapter;
  readonly brevo: BrevoAdapter;
  readonly make: MakeAdapter;
  readonly cal: CalAdapter;
  readonly koji: KojiAdapter;
  readonly tldv: TldvAdapter;
  readonly 'google-meet': MeetAdapter;
  readonly notion: NotionAdapter;
  readonly claude: ClaudeAdapter;
  readonly posthog: PostHogAdapter;
}
