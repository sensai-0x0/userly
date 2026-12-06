// Shared adapter plumbing: configuration context, webhook signature schemes, and mapping of
// vendor SDK errors onto ProviderError so the worker can apply one retry policy.
import { createHmac } from 'node:crypto';
import type { Env } from '../config/env.ts';
import { hmac, safeEqual } from '../lib/crypto.ts';
import { isRetryableStatus, ProviderError } from '../lib/errors.ts';
import type { FetchLike } from '../lib/http-client.ts';
import type { HealthStatus, RawWebhook, WebhookVerification } from './types.ts';

export interface ProviderContext {
  readonly env: Env;
  readonly fetch?: FetchLike;
  readonly timeoutMs: number;
}

export const STANDARD_WEBHOOK_TOLERANCE_SECONDS = 300;

export const rejected = (reason: string): WebhookVerification => ({ ok: false, reason });

/** Parse a JSON webhook body; null when it is not a JSON object. */
export function parseBody(rawBody: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(rawBody);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);

/**
 * Standard Webhooks (standardwebhooks.com): HMAC-SHA256 over `${id}.${timestamp}.${body}`, keyed by
 * the base64-decoded secret after the `whsec_` prefix; signature header holds space-separated
 * `v1,<base64>` entries. Used by Koji, Make event subscriptions, and PostHog destinations.
 */
export function verifyStandardWebhook(webhook: RawWebhook, secret: string, prefix = 'webhook'): WebhookVerification {
  const id = webhook.headers.get(`${prefix}-id`);
  const timestamp = webhook.headers.get(`${prefix}-timestamp`);
  const signatures = webhook.headers.get(`${prefix}-signature`);
  if (!id || !timestamp || !signatures) return rejected('missing signature headers');
  const seconds = Number(timestamp);
  if (!Number.isInteger(seconds)) return rejected('invalid timestamp');
  if (Math.abs(webhook.receivedAt.getTime() / 1000 - seconds) > STANDARD_WEBHOOK_TOLERANCE_SECONDS) {
    return rejected('timestamp outside tolerance');
  }
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${webhook.rawBody}`, 'utf8').digest('base64');
  const match = signatures
    .split(' ')
    .map((entry) => entry.split(',', 2))
    .some(([version, signature]) => version === 'v1' && typeof signature === 'string' && safeEqual(signature, expected));
  if (!match) return rejected('signature mismatch');
  const body = parseBody(webhook.rawBody);
  return { ok: true, eventId: id, eventType: str(body?.type) ?? str(body?.event), externalId: null };
}

/** HMAC-SHA256 of the raw body compared against a header value (optionally prefixed). */
export function verifyBodyHmac(
  webhook: RawWebhook,
  options: { header: string; secret: string; encoding: 'hex' | 'base64'; prefix?: string },
): boolean {
  const presented = webhook.headers.get(options.header);
  if (!presented) return false;
  const expected = (options.prefix ?? '') + hmac('sha256', options.secret, webhook.rawBody, options.encoding);
  return safeEqual(presented, expected);
}

/** Shared-secret bearer verification for providers that offer no signing (Brevo, tl;dv). */
export function verifySharedToken(webhook: RawWebhook, token: string): boolean {
  const header = webhook.headers.get('authorization');
  const presented = header?.startsWith('Bearer ') ? header.slice(7) : webhook.query.get('token');
  return typeof presented === 'string' && safeEqual(presented, token);
}

/** Map any thrown SDK/vendor error carrying an HTTP status to a classified ProviderError. */
export function toProviderError(provider: string, error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  const status = extractStatus(error);
  if (status === null) {
    return new ProviderError(provider, 'UPSTREAM_UNREACHABLE', `${provider} request failed.`, { retryable: true, cause: error });
  }
  return new ProviderError(provider, status === 429 ? 'UPSTREAM_RATE_LIMITED' : 'UPSTREAM_REJECTED', `${provider} returned HTTP ${status}.`, {
    status,
    retryable: isRetryableStatus(status),
    cause: error,
  });
}

function extractStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const candidate = error as { status?: unknown; statusCode?: unknown; code?: unknown; response?: { status?: unknown } };
  for (const value of [candidate.status, candidate.statusCode, candidate.response?.status]) {
    if (typeof value === 'number') return value;
  }
  return null;
}

/** Run a health probe and convert outcomes: auth failure -> disconnected, other failure -> degraded. */
export async function probe(run: () => Promise<boolean>): Promise<HealthStatus> {
  try {
    return (await run()) ? 'connected' : 'disconnected';
  } catch (error) {
    const status = extractStatus(error) ?? (error instanceof ProviderError ? error.status : null);
    return status === 401 || status === 403 ? 'disconnected' : 'degraded';
  }
}

export function disabledError(provider: string): ProviderError {
  return new ProviderError(provider, 'PROVIDER_DISABLED', `${provider} is not configured.`, { retryable: false });
}
