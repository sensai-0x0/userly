// tl;dv public API (alpha, https://doc.tldv.io). Isolated behind FEATURE_TLDV_ALPHA because the
// contract may change without notice.
// - Requires `x-api-key` and a custom User-Agent (default agents are rejected with 403).
// - Speaker names are replaced with stable pseudonyms (Speaker 1, 2, ...) before storage.
// - Webhooks are unsigned upstream, so a shared token is required and the payload is treated
//   as a notification only; content is always re-fetched from the API.
import { ProviderError } from '../lib/errors.ts';
import { createHttpClient } from '../lib/http-client.ts';
import { disabledError, parseBody, probe, rejected, str, verifySharedToken, type ProviderContext } from './shared.ts';
import type { TldvAdapter, TranscriptSegment } from './types.ts';

interface TldvMeeting {
  readonly id: string;
  readonly happenedAt: string;
}

interface TldvTranscript {
  readonly data: readonly { readonly speaker: string; readonly text: string; readonly startTime: number }[];
}

export function toTldvSegments(meeting: TldvMeeting, transcript: TldvTranscript): readonly TranscriptSegment[] {
  const pseudonyms = new Map<string, string>();
  const base = Date.parse(meeting.happenedAt);
  return transcript.data
    .filter((entry) => entry.text.trim())
    .map((entry, index) => {
      const alias = pseudonyms.get(entry.speaker) ?? `Speaker ${pseudonyms.size + 1}`;
      pseudonyms.set(entry.speaker, alias);
      const capturedAt = Number.isNaN(base) ? meeting.happenedAt : new Date(base + entry.startTime * 1000).toISOString();
      return { sourceId: `${meeting.id}:${index}`, content: `${alias}: ${entry.text.trim()}`, capturedAt };
    });
}

export function createTldvAdapter(context: ProviderContext): TldvAdapter {
  const { TLDV_API_KEY: apiKey, FEATURE_TLDV_ALPHA: flag, TLDV_WEBHOOK_TOKEN: token } = context.env;
  const enabled = Boolean(apiKey) && flag;
  const http = createHttpClient({
    provider: 'tldv',
    baseUrl: 'https://pasta.tldv.io/v1alpha1',
    headers: apiKey ? { 'x-api-key': apiKey } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'tldv',
    capabilities: ['meetings.read', 'transcripts.read', 'alpha'],
    enabled,
    healthCheck: () => (enabled ? probe(async () => Boolean(await http.request('/meetings', { query: { limit: 1 } }))) : Promise.resolve('disconnected')),
    async fetchTranscript(meetingId) {
      if (!enabled) throw disabledError('tldv');
      const path = `/meetings/${encodeURIComponent(meetingId)}`;
      const meeting = await http.request<TldvMeeting>(path);
      const transcript = await http.request<TldvTranscript>(`${path}/transcript`).catch((error: unknown) => {
        if (error instanceof ProviderError && error.status === 404) {
          throw new ProviderError('tldv', 'UPSTREAM_NOT_READY', 'The tl;dv transcript is not ready yet.', {
            retryable: true,
            retryAfterMs: 10 * 60_000,
          });
        }
        throw error;
      });
      return { externalId: meeting.id, segments: toTldvSegments(meeting, transcript) };
    },
    verifyWebhook(webhook) {
      if (!enabled || !token) return rejected('webhook token not configured');
      if (!verifySharedToken(webhook, token)) return rejected('token mismatch');
      const body = parseBody(webhook.rawBody);
      const data = (body?.data ?? {}) as Record<string, unknown>;
      return { ok: true, eventId: str(body?.id), eventType: str(body?.event), externalId: str(data.id) ?? str(data.meetingId) };
    },
  };
}
