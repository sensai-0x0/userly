// Attio REST v2 (https://docs.attio.com). The official "App SDK" targets in-product apps, not
// server REST access, so this uses fetch.
// - Upsert: PUT /v2/objects/people/records?matching_attribute=email_addresses (assert).
// - Health: GET /v2/self returns 200 with { active: false } for bad tokens, so check `active`.
// - Webhooks: `Attio-Signature` = hex HMAC-SHA256 of the raw body; dedupe on `Idempotency-Key`.
import { createHttpClient } from '../lib/http-client.ts';
import { disabledError, parseBody, probe, rejected, verifyBodyHmac, type ProviderContext } from './shared.ts';
import type { AttioAdapter } from './types.ts';

interface AssertResponse {
  readonly data: { readonly id: { readonly record_id: string } };
}

export function createAttioAdapter(context: ProviderContext): AttioAdapter {
  const { ATTIO_API_KEY: apiKey, ATTIO_PARTICIPANT_LIST: list, ATTIO_WEBHOOK_SECRET: secret } = context.env;
  const http = createHttpClient({
    provider: 'attio',
    baseUrl: 'https://api.attio.com/v2',
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'attio',
    capabilities: ['people.assert', 'lists.add_entry', 'records.delete', 'webhooks'],
    enabled: Boolean(apiKey),
    healthCheck: () => probe(async () => (await http.request<{ active?: boolean }>('/self')).active === true),
    async assertPerson({ email, name }) {
      if (!apiKey) throw disabledError('attio');
      const values: Record<string, unknown> = { email_addresses: [{ email_address: email }] };
      const record = await http.request<AssertResponse>('/objects/people/records', {
        method: 'PUT',
        query: { matching_attribute: 'email_addresses' },
        body: { data: { values: name ? { ...values, name: [{ full_name: name }] } : values } },
      });
      const recordId = record.data.id.record_id;
      if (list) {
        await http.request(`/lists/${encodeURIComponent(list)}/entries`, {
          method: 'POST',
          body: { data: { parent_record_id: recordId, parent_object: 'people', entry_values: {} } },
        });
      }
      return { externalId: recordId };
    },
    async deletePerson(recordId) {
      if (!apiKey) throw disabledError('attio');
      await http.request(`/objects/people/records/${encodeURIComponent(recordId)}`, { method: 'DELETE' });
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      const valid =
        verifyBodyHmac(webhook, { header: 'attio-signature', secret, encoding: 'hex' }) ||
        verifyBodyHmac(webhook, { header: 'x-attio-signature', secret, encoding: 'hex' });
      if (!valid) return rejected('signature mismatch');
      const body = parseBody(webhook.rawBody);
      const events = Array.isArray(body?.events) ? (body.events as Record<string, unknown>[]) : [];
      return {
        ok: true,
        eventId: webhook.headers.get('idempotency-key'),
        eventType: typeof events[0]?.event_type === 'string' ? events[0].event_type : null,
        externalId: null,
      };
    },
  };
}
