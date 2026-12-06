// Notion via the official SDK (@notionhq/client), pinned to Notion-Version 2026-12-01. Notion is
// a publishing destination only; the application remains the authoritative evidence store.
// - Destinations are allow-listed: NOTION_DESTINATIONS maps destination_key -> data_source_id.
// - Pages are created under a data source (2025-09+ model). The title property is addressed by
//   its fixed id `title`, which every data source has.
// - Limits: 100 children per request, 2000 chars per rich_text content.
// - Webhooks: `X-Notion-Signature: sha256=<hex>` HMAC of the raw body keyed by the
//   verification token. The one-time verification request is accepted unsigned only until a
//   secret is configured.
import { Client } from '@notionhq/client';
import { disabledError, parseBody, probe, rejected, str, toProviderError, verifyBodyHmac, type ProviderContext } from './shared.ts';
import type { NotionAdapter } from './types.ts';

export const NOTION_VERSION = '2026-12-01';
const MAX_CHILDREN = 100;
const MAX_TEXT = 2000;

type Block = Readonly<Record<string, unknown>>;

const richText = (text: string) =>
  Array.from({ length: Math.max(1, Math.ceil(text.length / MAX_TEXT)) }, (_, index) => ({
    type: 'text',
    text: { content: text.slice(index * MAX_TEXT, (index + 1) * MAX_TEXT) },
  })).slice(0, 100);

export function buildFindingBlocks(findings: readonly { claim: string; evidenceIds: readonly string[] }[]): readonly Block[] {
  return findings.flatMap((finding) => [
    { object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: richText(finding.claim) } },
    {
      object: 'block',
      type: 'paragraph',
      paragraph: { rich_text: richText(`Evidence: ${finding.evidenceIds.join(', ')}`) },
    },
  ]);
}

export function createNotionAdapter(context: ProviderContext, client?: Client): NotionAdapter {
  const { NOTION_TOKEN: token, NOTION_DESTINATIONS: destinations, NOTION_WEBHOOK_SECRET: secret } = context.env;
  const notion = client ?? (token ? new Client({ auth: token, notionVersion: NOTION_VERSION, timeoutMs: context.timeoutMs }) : null);

  return {
    id: 'notion',
    capabilities: ['pages.create', 'blocks.append', 'webhooks'],
    enabled: Boolean(notion),
    healthCheck: () => probe(async () => Boolean(notion && (await notion.users.me({})).id)),
    resolveDestination: (key) => destinations[key] ?? null,
    async publishPage({ dataSourceId, title, findings }) {
      if (!notion) throw disabledError('notion');
      const blocks = buildFindingBlocks(findings);
      try {
        const page = await notion.pages.create({
          parent: { type: 'data_source_id', data_source_id: dataSourceId },
          properties: { title: { title: richText(title) } },
          children: blocks.slice(0, MAX_CHILDREN),
        } as unknown as Parameters<Client['pages']['create']>[0]);
        for (let offset = MAX_CHILDREN; offset < blocks.length; offset += MAX_CHILDREN) {
          await notion.blocks.children.append({
            block_id: page.id,
            children: blocks.slice(offset, offset + MAX_CHILDREN),
          } as unknown as Parameters<Client['blocks']['children']['append']>[0]);
        }
        return { externalId: page.id, url: 'url' in page && typeof page.url === 'string' ? page.url : null };
      } catch (error) {
        throw toProviderError('notion', error);
      }
    },
    verifyWebhook(webhook) {
      const body = parseBody(webhook.rawBody);
      if (!body) return rejected('invalid body');
      if (!secret) {
        return typeof body.verification_token === 'string' && Object.keys(body).length === 1
          ? { ok: true, eventId: 'verification', eventType: 'verification', externalId: null }
          : rejected('webhook secret not configured');
      }
      if (!verifyBodyHmac(webhook, { header: 'x-notion-signature', secret, encoding: 'hex', prefix: 'sha256=' })) {
        return rejected('signature mismatch');
      }
      const entity = (body.entity ?? {}) as Record<string, unknown>;
      return { ok: true, eventId: str(body.id), eventType: str(body.type), externalId: str(entity.id) };
    },
  };
}
