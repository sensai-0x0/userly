// Idempotency-Key handling (draft-ietf-httpapi-idempotency-key-header):
// - same key + same request  -> replay the stored response (Idempotent-Replayed: true)
// - same key + different body -> 422 IDEMPOTENCY_KEY_REUSED
// - same key while in flight  -> 409 IDEMPOTENCY_IN_PROGRESS (retryable)
// Keys are scoped per principal, method and path. Failures release the key so a corrected
// request can reuse it. The action and the stored response commit in one transaction.
import type { Context } from 'hono';
import { iso } from '../lib/clock.ts';
import { canonicalJson, sha256Hex } from '../lib/crypto.ts';
import { ApiError, conflict, unprocessable } from '../lib/errors.ts';
import type { AppContext } from './types.ts';

export interface StoredResponse {
  readonly status: 202;
  readonly body: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Returns a typed JSON response. The body type is `never` because a replay returns the stored
 * bytes of the original response, which already matched the route's declared schema.
 */
export function idempotent(c: Context, request: unknown, run: () => StoredResponse) {
  const response = execute(c as AppContext, request, run);
  for (const [name, value] of Object.entries(response.headers)) c.header(name, value);
  return c.json(response.body as never, 202);
}

interface Outcome {
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
}

function execute(c: AppContext, request: unknown, run: () => StoredResponse): Outcome {
  const container = c.get('container');
  const key = c.req.header('idempotency-key');
  if (!key) throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Send an Idempotency-Key header.', { retryable: false });
  const scope = `${c.get('principal').id}:${c.req.method}:${new URL(c.req.url).pathname}`;
  const requestHash = sha256Hex(canonicalJson(request));
  const now = container.clock.now();
  const { reserved, existing } = container.repos.ops.reserveIdempotency({
    scope,
    key,
    request_hash: requestHash,
    status: null,
    response_body: null,
    response_headers: null,
    created_at: now.toISOString(),
    expires_at: new Date(now.getTime() + container.env.IDEMPOTENCY_TTL_HOURS * 3_600_000).toISOString(),
  });

  if (!reserved && existing) {
    if (existing.request_hash !== requestHash) {
      throw unprocessable('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was used with a different request.');
    }
    if (existing.status === null || existing.response_body === null) {
      throw new ApiError(409, 'IDEMPOTENCY_IN_PROGRESS', 'A request with this Idempotency-Key is still being processed.', {
        retryable: true,
        headers: { 'Retry-After': '1' },
      });
    }
    return {
      body: JSON.parse(existing.response_body),
      headers: { ...JSON.parse(existing.response_headers ?? '{}'), 'Idempotent-Replayed': 'true' },
    };
  }
  if (!reserved) throw conflict('IDEMPOTENCY_IN_PROGRESS', 'Retry the request.');

  try {
    return container.db.transaction(() => {
      const response = run();
      const headers = response.headers ?? {};
      container.repos.ops.completeIdempotency(scope, key, response.status, JSON.stringify(response.body), JSON.stringify(headers));
      return { body: response.body, headers };
    })();
  } catch (error) {
    container.repos.ops.releaseIdempotency(scope, key);
    throw error;
  }
}

/** Standard 202 Accepted for an asynchronous job, pointing clients at the job resource. */
export function accepted(job: { id: string }, body: unknown): StoredResponse {
  return { status: 202, body, headers: { Location: `/v1/jobs/${job.id}`, 'Retry-After': '2' } };
}

export const nowIso = (c: AppContext) => iso(c.get('container').clock);
