// Make via the official SDK (@makehq/sdk). Make is optional orchestration: core workflow stays
// application-owned. Scenarios are allow-listed (MAKE_SCENARIOS maps workflow_key -> id) and run
// non-responsively; the execution id is recorded as the external reference.
// Webhooks: Make event subscriptions use the Standard Webhooks scheme with `Webhook-*` headers.
import { Make } from '@makehq/sdk';
import { disabledError, probe, rejected, toProviderError, verifyStandardWebhook, type ProviderContext } from './shared.ts';
import type { MakeAdapter } from './types.ts';

export function createMakeAdapter(context: ProviderContext, client?: Make): MakeAdapter {
  const { MAKE_API_TOKEN: token, MAKE_ZONE: zone, MAKE_SCENARIOS: scenarios, MAKE_WEBHOOK_SECRET: secret } = context.env;
  const make = client ?? (token ? new Make(token, zone, { retry: { onRateLimit: false, onServerError: false } }) : null);

  return {
    id: 'make',
    capabilities: ['scenarios.run', 'webhooks.event_subscriptions'],
    enabled: Boolean(make),
    healthCheck: () =>
      probe(async () => {
        if (!make) return false;
        return Boolean(await make.users.me());
      }),
    resolveScenario(key) {
      const value = Number(scenarios[key]);
      return Number.isInteger(value) && value > 0 ? value : null;
    },
    async runScenario(scenarioId, data) {
      if (!make) throw disabledError('make');
      try {
        const result = await make.scenarios.run(scenarioId, JSON.parse(JSON.stringify(data)), { responsive: false });
        return { externalId: result.executionId };
      } catch (error) {
        throw toProviderError('make', error);
      }
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      return verifyStandardWebhook(webhook, secret, 'webhook');
    },
  };
}
