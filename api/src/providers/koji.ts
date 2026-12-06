// Koji REST Headless API (https://www.koji.so/docs). No SDK, so this uses fetch.
// - GET /interviews/{id} returns the transcript. There is no lookup by respondent external id,
//   so the facade's `external_id` is the Koji interview id.
// - Only completed/partial interviews are imported; active ones are retried later.
// - Each participant answer becomes one evidence segment, paired with the moderator question
//   that prompted it, so a finding can cite the exact exchange.
// - No credential health endpoint exists, so health reports `unknown` when configured.
// - Webhooks: Standard Webhooks scheme (`webhook-id`/`-timestamp`/`-signature`).
import { ProviderError } from '../lib/errors.ts';
import { createHttpClient } from '../lib/http-client.ts';
import { disabledError, parseBody, rejected, str, verifyStandardWebhook, type ProviderContext } from './shared.ts';
import type { KojiAdapter, TranscriptSegment } from './types.ts';

interface KojiMessage {
  readonly id: string;
  readonly role: string;
  readonly content: string;
  readonly timestamp: string;
}

interface KojiInterview {
  readonly interview_id: string;
  readonly status: 'active' | 'completed' | 'partial' | 'abandoned';
  readonly transcript?: readonly KojiMessage[];
}

export function toKojiSegments(interviewId: string, transcript: readonly KojiMessage[]): readonly TranscriptSegment[] {
  return transcript.flatMap((message, index) => {
    if (message.role !== 'user' || !message.content.trim()) return [];
    const prompt = transcript
      .slice(0, index)
      .reverse()
      .find((previous) => previous.role === 'assistant');
    const content = prompt ? `Q: ${prompt.content.trim()}\nA: ${message.content.trim()}` : message.content.trim();
    return [{ sourceId: `${interviewId}:${message.id}`, content, capturedAt: message.timestamp }];
  });
}

export function createKojiAdapter(context: ProviderContext): KojiAdapter {
  const { KOJI_API_KEY: apiKey, KOJI_BASE_URL: baseUrl, KOJI_WEBHOOK_SECRET: secret } = context.env;
  const http = createHttpClient({
    provider: 'koji',
    baseUrl,
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'koji',
    capabilities: ['interviews.read', 'webhooks.interview_completed'],
    enabled: Boolean(apiKey),
    healthCheck: async () => (apiKey ? 'unknown' : 'disconnected'),
    async fetchInterview(interviewId) {
      if (!apiKey) throw disabledError('koji');
      const interview = await http.request<KojiInterview>(`/interviews/${encodeURIComponent(interviewId)}`);
      if (interview.status === 'active') {
        throw new ProviderError('koji', 'UPSTREAM_NOT_READY', 'The Koji interview is still in progress.', {
          retryable: true,
          retryAfterMs: 5 * 60_000,
        });
      }
      return {
        externalId: interview.interview_id,
        complete: interview.status === 'completed',
        segments: toKojiSegments(interview.interview_id, interview.transcript ?? []),
      };
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      const outcome = verifyStandardWebhook(webhook, secret, 'webhook');
      if (!outcome.ok) return outcome;
      const data = (parseBody(webhook.rawBody)?.data ?? {}) as Record<string, unknown>;
      return { ...outcome, externalId: str(data.interview_id) };
    },
  };
}
