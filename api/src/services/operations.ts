// Consent recording, integration health, audit log, and the webhook inbox.
import { requireRole } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import { iso } from '../lib/clock.ts';
import { sha256Hex } from '../lib/crypto.ts';
import { conflict, notFound, unprocessable } from '../lib/errors.ts';
import { decodeCursor, encodeCursor } from '../lib/pagination.ts';
import type { RawWebhook } from '../providers/types.ts';
import type { Consent, Integration, ProviderId, Resource } from '../schemas/common.ts';
import { providers } from '../schemas/common.ts';
import { audit, type ActionContext } from './context.ts';
import { enqueue } from './jobs.ts';
import { loadWritableProject } from './projects.ts';

export function recordConsent(ctx: ActionContext, projectId: string, consent: Consent): Resource {
  loadWritableProject(ctx, projectId);
  const { repos, clock, ids } = ctx.container;
  if (Date.parse(consent.recorded_at) > clock.now().getTime() + 60_000) {
    throw unprocessable('RECORDED_AT_IN_FUTURE', 'recorded_at cannot be in the future.');
  }
  const now = iso(clock);
  const record = repos.consents.create({
    id: ids(),
    project_id: projectId,
    participant_id: consent.participant_id,
    purposes: [...new Set(consent.purposes)],
    granted: consent.granted,
    recorded_at: new Date(consent.recorded_at).toISOString(),
    recorded_by: ctx.principal.id,
    created_at: now,
  });
  audit(ctx, consent.granted ? 'consent.granted' : 'consent.withdrawn', { projectId, targetId: consent.participant_id });
  return { id: record.id, project_id: projectId, created_at: now };
}

export function listIntegrations(ctx: ActionContext): Integration[] {
  requireRole(ctx.principal, 'operator');
  const cached = ctx.container.repos.ops.integrationStatuses();
  return providers.map((id) => {
    const adapter = ctx.container.providers[id];
    const status = adapter.enabled ? (cached.get(id) ?? 'unknown') : 'disconnected';
    return { provider: id, enabled: adapter.enabled, status: status as Integration['status'], capabilities: [...adapter.capabilities] };
  });
}

export async function checkIntegration(ctx: ActionContext, provider: ProviderId): Promise<Integration> {
  requireRole(ctx.principal, 'operator');
  const adapter = ctx.container.providers[provider];
  const status = adapter.enabled ? await adapter.healthCheck(AbortSignal.timeout(ctx.container.env.PROVIDER_TIMEOUT_MS)) : 'disconnected';
  ctx.container.repos.ops.setIntegrationStatus(provider, status, iso(ctx.container.clock));
  audit(ctx, `integration.checked:${provider}`);
  return { provider, enabled: adapter.enabled, status, capabilities: [...adapter.capabilities] };
}

export function listAuditEvents(ctx: ActionContext, rawCursor: string | undefined, limit: number) {
  requireRole(ctx.principal, 'operator');
  const rows = ctx.container.repos.ops.listAudit(decodeCursor(rawCursor), limit);
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items: items.map((row) => ({
      id: row.id,
      action: row.action,
      actor_id: row.actor_id,
      timestamp: row.timestamp,
      ...(row.trace_id ? { trace_id: row.trace_id } : {}),
    })),
    nextCursor: rows.length > limit && last ? encodeCursor({ t: last.timestamp, i: last.id }) : null,
  };
}

export type WebhookOutcome = 'accepted' | 'duplicate' | 'rejected';

/**
 * Inbox pattern: verify the signature on raw bytes, deduplicate, persist, and return quickly.
 * The event is matched to a project through the provider resource it references.
 */
export function receiveWebhook(container: Container, provider: ProviderId, webhook: RawWebhook, idempotencyKey: string | null): WebhookOutcome {
  const adapter = container.providers[provider];
  const verification = adapter.verifyWebhook?.(webhook) ?? { ok: false as const, reason: 'provider has no webhooks' };
  if (!verification.ok) {
    container.metrics.webhooksTotal.inc({ provider, outcome: 'rejected' });
    container.logger.warn({ provider, reason: verification.reason }, 'webhook rejected');
    return 'rejected';
  }
  const dedupeKey = verification.eventId ?? idempotencyKey ?? sha256Hex(webhook.rawBody);
  const resource = verification.externalId ? container.repos.ops.findResourceByExternal(provider, verification.externalId) : null;
  const now = iso(container.clock);
  const { inserted } = container.repos.ops.insertWebhookEvent({
    id: container.ids(),
    provider,
    dedupe_key: dedupeKey,
    event_type: verification.eventType,
    external_id: verification.externalId,
    project_id: resource?.project_id ?? null,
    payload: webhook.rawBody,
    status: resource ? 'processed' : 'unmatched',
    received_at: now,
    processed_at: resource ? now : null,
  });
  container.metrics.webhooksTotal.inc({ provider, outcome: inserted ? 'accepted' : 'duplicate' });
  return inserted ? 'accepted' : 'duplicate';
}

export function replayWebhook(ctx: ActionContext, eventId: string) {
  requireRole(ctx.principal, 'operator');
  const event = ctx.container.repos.ops.findWebhookEvent(eventId);
  if (!event) throw notFound('Webhook event');
  const resource = event.external_id ? ctx.container.repos.ops.findResourceByExternal(event.provider, event.external_id) : null;
  const projectId = event.project_id ?? resource?.project_id ?? null;
  if (!projectId) {
    throw conflict('WEBHOOK_UNMATCHED', 'The event does not reference a known project resource; it cannot be replayed yet.');
  }
  return enqueue(ctx, { projectId, kind: 'webhook.process', provider: event.provider, payload: { event_id: event.id } });
}
