// Brevo via the official SDK (@getbrevo/brevo). Templates are allow-listed: clients send a
// template key that maps to a numeric Brevo template id in BREVO_TEMPLATES.
// - Before sending, the contact's blacklist/unsubscribe state is checked (consent and opt-out).
// - Brevo webhooks are unsigned; they are authenticated with a shared bearer token configured on
//   the webhook (`auth.type = bearer`).
import { BrevoClient } from '@getbrevo/brevo';
import { sha256Hex } from '../lib/crypto.ts';
import { disabledError, parseBody, probe, rejected, str, toProviderError, verifySharedToken, type ProviderContext } from './shared.ts';
import type { BrevoAdapter } from './types.ts';

export function createBrevoAdapter(context: ProviderContext, client?: BrevoClient): BrevoAdapter {
  const { BREVO_API_KEY: apiKey, BREVO_TEMPLATES: templates, BREVO_WEBHOOK_TOKEN: token } = context.env;
  const brevo =
    client ?? (apiKey ? new BrevoClient({ apiKey, timeoutInSeconds: Math.ceil(context.timeoutMs / 1000), maxRetries: 0 }) : null);

  const call = async <T>(run: (sdk: BrevoClient) => Promise<T>): Promise<T> => {
    if (!brevo) throw disabledError('brevo');
    try {
      return await run(brevo);
    } catch (error) {
      throw toProviderError('brevo', error);
    }
  };

  return {
    id: 'brevo',
    capabilities: ['transactional_email.send', 'contacts.read', 'contacts.delete', 'webhooks'],
    enabled: Boolean(brevo),
    healthCheck: () => probe(async () => Boolean(await call((sdk) => sdk.account.getAccount()))),
    resolveTemplate(key) {
      const value = Number(templates[key]);
      return Number.isInteger(value) && value > 0 ? value : null;
    },
    async isContactBlocked(email) {
      try {
        const contact = await call((sdk) => sdk.contacts.getContactInfo({ identifier: email }));
        return Boolean(contact.emailBlacklisted);
      } catch (error) {
        const failure = toProviderError('brevo', error);
        if (failure.status === 404) return false;
        throw failure;
      }
    },
    async sendTemplate({ templateId, email, name, params }) {
      const result = await call((sdk) =>
        sdk.transactionalEmails.sendTransacEmail({ templateId, to: [{ email, ...(name ? { name } : {}) }], params }),
      );
      return { externalId: String(result.messageId ?? '') };
    },
    async deleteContact(email) {
      try {
        await call((sdk) => sdk.contacts.deleteContact({ identifier: email }));
      } catch (error) {
        const failure = toProviderError('brevo', error);
        if (failure.status !== 404) throw failure;
      }
    },
    verifyWebhook(webhook) {
      if (!token) return rejected('webhook token not configured');
      if (!verifySharedToken(webhook, token)) return rejected('token mismatch');
      const body = parseBody(webhook.rawBody);
      if (!body) return rejected('invalid body');
      // Brevo sends no event id; derive a stable key from message id, event, and event time.
      const composite = [str(body['message-id']), str(body.event), String(body.ts_event ?? '')].join('|');
      return { ok: true, eventId: sha256Hex(composite), eventType: str(body.event), externalId: str(body['message-id']) };
    },
  };
}
