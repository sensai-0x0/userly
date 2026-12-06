// PostHog private (management) API. posthog-node covers capture and flags only, so survey
// management uses fetch with a personal API key (scope survey:write).
// Surveys are created without a start_date, i.e. as drafts: launching in-product collection is
// a human action. Webhook destinations use the Standard Webhooks scheme when a secret is set.
import { createHttpClient } from '../lib/http-client.ts';
import { disabledError, probe, rejected, verifyStandardWebhook, type ProviderContext } from './shared.ts';
import type { PostHogAdapter } from './types.ts';

export function createPostHogAdapter(context: ProviderContext): PostHogAdapter {
  const { POSTHOG_PERSONAL_API_KEY: apiKey, POSTHOG_PROJECT_ID: projectId, POSTHOG_HOST: host, POSTHOG_WEBHOOK_SECRET: secret } =
    context.env;
  const enabled = Boolean(apiKey && projectId);
  const http = createHttpClient({
    provider: 'posthog',
    baseUrl: host,
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'posthog',
    capabilities: ['surveys.create', 'webhooks.destinations'],
    enabled,
    healthCheck: () => probe(async () => Boolean(await http.request<{ uuid?: string }>('/api/users/@me/'))),
    async createSurvey({ title, questions }) {
      if (!enabled || !projectId) throw disabledError('posthog');
      const survey = await http.request<{ id: string }>(`/api/projects/${encodeURIComponent(projectId)}/surveys/`, {
        method: 'POST',
        body: {
          name: title,
          type: 'popover',
          questions: questions.map((question) => ({ type: 'open', question })),
        },
      });
      return { externalId: String(survey.id) };
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      return verifyStandardWebhook(webhook, secret, 'webhook');
    },
  };
}
