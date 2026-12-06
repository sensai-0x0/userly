// Cal.com API v2 (https://cal.com/docs/api-reference/v2). The npm SDK is unmaintained, so this
// uses fetch with the required `cal-api-version` header (omitting it silently falls back).
// Webhooks: `X-Cal-Signature-256` = hex HMAC-SHA256 of the raw body. The literal value
// `no-secret-provided` means the subscription has no secret and is always rejected.
import { sha256Hex } from '../lib/crypto.ts';
import { createHttpClient } from '../lib/http-client.ts';
import { disabledError, parseBody, probe, rejected, str, verifyBodyHmac, type ProviderContext } from './shared.ts';
import type { CalAdapter } from './types.ts';

export const CAL_API_VERSION = '2026-02-25';

export function createCalAdapter(context: ProviderContext): CalAdapter {
  const { CAL_API_KEY: apiKey, CAL_EVENT_TYPES: eventTypes, CAL_WEBHOOK_SECRET: secret } = context.env;
  const http = createHttpClient({
    provider: 'cal',
    baseUrl: 'https://api.cal.com/v2',
    headers: apiKey ? { Authorization: `Bearer ${apiKey}`, 'cal-api-version': CAL_API_VERSION } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'cal',
    capabilities: ['bookings.create', 'bookings.cancel', 'webhooks'],
    enabled: Boolean(apiKey),
    healthCheck: () => probe(async () => Boolean(await http.request<{ status?: string }>('/me'))),
    resolveEventType(key) {
      const value = Number(eventTypes[key]);
      return Number.isInteger(value) && value > 0 ? value : null;
    },
    async createBooking({ eventTypeId, start, timeZone, name, email, participantId }) {
      if (!apiKey) throw disabledError('cal');
      const booking = await http.request<{ data: { uid: string } }>('/bookings', {
        method: 'POST',
        body: {
          start: new Date(start).toISOString(),
          eventTypeId,
          attendee: { name, email, timeZone },
          metadata: { participant_id: participantId },
        },
      });
      return { externalId: booking.data.uid };
    },
    async cancelBooking(uid, reason) {
      if (!apiKey) throw disabledError('cal');
      await http.request(`/bookings/${encodeURIComponent(uid)}/cancel`, { method: 'POST', body: { cancellationReason: reason } });
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      if (webhook.headers.get('x-cal-signature-256') === 'no-secret-provided') return rejected('unsigned subscription');
      if (!verifyBodyHmac(webhook, { header: 'x-cal-signature-256', secret, encoding: 'hex' })) return rejected('signature mismatch');
      const body = parseBody(webhook.rawBody);
      const payload = (body?.payload ?? {}) as Record<string, unknown>;
      return {
        ok: true,
        eventId: sha256Hex(webhook.rawBody),
        eventType: str(body?.triggerEvent),
        externalId: str(payload.uid),
      };
    },
  };
}
