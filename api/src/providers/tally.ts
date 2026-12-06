// Tally (https://developers.tally.so). No official SDK, so this uses fetch.
// - POST /forms creates a form from blocks. Forms are created as DRAFT: publishing a screener is
//   real collection and stays a human action in Tally.
// - Webhooks: `Tally-Signature` = base64 HMAC-SHA256. Tally's documented example signs the
//   re-serialised JSON, so both the raw bytes and the canonical re-serialisation are accepted.
import { hmac, safeEqual } from '../lib/crypto.ts';
import { createHttpClient } from '../lib/http-client.ts';
import type { CreateSurveyInput } from '../schemas/requests.ts';
import { disabledError, parseBody, probe, rejected, str, type ProviderContext } from './shared.ts';
import type { TallyAdapter } from './types.ts';

type Block = Readonly<Record<string, unknown>>;

const uuid = () => crypto.randomUUID();

function questionBlocks(question: CreateSurveyInput['questions'][number]): Block[] {
  const title: Block = {
    uuid: uuid(),
    type: 'TITLE',
    groupUuid: uuid(),
    groupType: 'QUESTION',
    payload: { html: escapeHtml(question.text) },
  };
  if (question.kind === 'text') {
    return [title, { uuid: uuid(), type: 'INPUT_TEXT', groupUuid: uuid(), groupType: 'INPUT_TEXT', payload: {} }];
  }
  if (question.kind === 'rating') {
    return [title, { uuid: uuid(), type: 'RATING', groupUuid: uuid(), groupType: 'RATING', payload: { stars: 5 } }];
  }
  const groupUuid = uuid();
  const options = question.options ?? [];
  return [
    title,
    ...options.map((text, index) => ({
      uuid: uuid(),
      type: 'MULTIPLE_CHOICE_OPTION',
      groupUuid,
      groupType: 'MULTIPLE_CHOICE',
      payload: { index, isFirst: index === 0, isLast: index === options.length - 1, text },
    })),
  ];
}

export function buildTallyBlocks(input: CreateSurveyInput): readonly Block[] {
  const titleBlock: Block = {
    uuid: uuid(),
    type: 'FORM_TITLE',
    groupUuid: uuid(),
    groupType: 'TEXT',
    payload: { title: input.title },
  };
  return [titleBlock, ...input.questions.flatMap(questionBlocks)];
}

export function createTallyAdapter(context: ProviderContext): TallyAdapter {
  const { TALLY_API_KEY: apiKey, TALLY_WORKSPACE_ID: workspaceId, TALLY_WEBHOOK_SECRET: secret } = context.env;
  const http = createHttpClient({
    provider: 'tally',
    baseUrl: 'https://api.tally.so',
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    timeoutMs: context.timeoutMs,
    fetch: context.fetch,
  });

  return {
    id: 'tally',
    capabilities: ['forms.create', 'webhooks.form_response'],
    enabled: Boolean(apiKey),
    healthCheck: () => probe(async () => Boolean(await http.request<{ id?: string }>('/users/me'))),
    async createForm(input) {
      if (!apiKey) throw disabledError('tally');
      const form = await http.request<{ id: string }>('/forms', {
        method: 'POST',
        body: { status: 'DRAFT', blocks: buildTallyBlocks(input), ...(workspaceId ? { workspaceId } : {}) },
      });
      return { externalId: form.id };
    },
    verifyWebhook(webhook) {
      if (!secret) return rejected('webhook secret not configured');
      const presented = webhook.headers.get('tally-signature');
      const body = parseBody(webhook.rawBody);
      if (!presented || !body) return rejected('missing signature or body');
      const candidates = [webhook.rawBody, JSON.stringify(body)].map((payload) => hmac('sha256', secret, payload, 'base64'));
      if (!candidates.some((expected) => safeEqual(presented, expected))) return rejected('signature mismatch');
      const data = (body.data ?? {}) as Record<string, unknown>;
      return { ok: true, eventId: str(body.eventId), eventType: str(body.eventType), externalId: str(data.formId) };
    },
  };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
