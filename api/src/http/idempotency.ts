// Idempotency-Key handling (draft-ietf-httpapi-idempotency-key-header):
// - same key + same request  -> replay the stored response (Idempotent-Replayed: true)
// - same key + different body -> 422 IDEMPOTENCY_KEY_REUSED
// Keys are scoped per principal, method and path. The key is reserved, the action's single unit
// of work runs, and the response is stored, all in one transaction: a failure or crash rolls back
// all three, so no key is ever left reserved without its response. A concurrent duplicate waits
// for the first transaction, finds the committed key and replays it.
import type { Context } from 'hono';
import { iso } from '../lib/clock.ts';
import { canonicalJson, sha256Hex } from '../lib/crypto.ts';
import { ApiError, conflict, unprocessable } from '../lib/errors.ts';
import type { IdempotencyRecord } from '../repositories/ports.ts';
import type { ActionContext, Commit } from '../services/context.ts';
import { actionContext, type AppContext } from './types.ts';

export interface StoredResponse {
  readonly status: 202;
  readonly body: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

interface Outcome {
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * Run an action under an Idempotency-Key. `run` must write through `ctx.commit` exactly once;
 * `respond` turns the committed result into the response stored with it.
 */
export async function idempotent<T>(
  c: Context,
  request: unknown,
  run: (ctx: ActionContext) => Promise<T>,
  respond: (result: T) => StoredResponse,
) {
  const outcome = await execute(c as AppContext, request, run, respond);
  for (const [name, value] of Object.entries(outcome.headers)) c.header(name, value);
  // The body type is `never` because a replay returns the stored bytes of the original response,
  // which already matched the route's declared schema.
  return c.json(outcome.body as never, 202);
}

/** Thrown inside the transaction when the key is already committed; rolls back and replays. */
class Replay extends Error {
  constructor(readonly outcome: Outcome) {
    super('Idempotent replay');
  }
}

async function execute<T>(
  c: AppContext,
  request: unknown,
  run: (ctx: ActionContext) => Promise<T>,
  respond: (result: T) => StoredResponse,
): Promise<Outcome> {
  const container = c.get('container');
  const key = c.req.header('idempotency-key');
  if (!key) throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Send an Idempotency-Key header.', { retryable: false });
  const scope = `${c.get('principal').id}:${c.req.method}:${new URL(c.req.url).pathname}`;
  const requestHash = sha256Hex(canonicalJson(request));

  const replayOf = (existing: IdempotencyRecord): Outcome => {
    if (existing.request_hash !== requestHash) {
      throw unprocessable('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was used with a different request.');
    }
    if (existing.status === null || existing.response_body === null) {
      throw conflict('IDEMPOTENCY_KEY_INCOMPLETE', 'This Idempotency-Key has no stored response; use a new key.');
    }
    return {
      body: JSON.parse(existing.response_body),
      headers: { ...JSON.parse(existing.response_headers ?? '{}'), 'Idempotent-Replayed': 'true' },
    };
  };

  // Fast path: a completed key replays without re-running validations that may have changed since.
  const prior = await container.store.idempotency.find(scope, key);
  if (prior) return replayOf(prior);

  const now = container.clock.now();
  const reservation: IdempotencyRecord = {
    scope,
    key,
    request_hash: requestHash,
    status: null,
    response_body: null,
    response_headers: null,
    created_at: now.toISOString(),
    expires_at: new Date(now.getTime() + container.env.IDEMPOTENCY_TTL_HOURS * 3_600_000).toISOString(),
  };
  let stored: Outcome | null = null;
  const commit: Commit = (work) => {
    if (stored) return Promise.reject(new Error('An idempotent action may commit only once.'));
    return container.store.transaction(async (tx) => {
      const { reserved, existing } = await tx.idempotency.reserve(reservation);
      if (!reserved) {
        if (!existing) throw conflict('IDEMPOTENCY_KEY_INCOMPLETE', 'Retry the request.');
        throw new Replay(replayOf(existing));
      }
      const result = await work(tx);
      const response = respond(result as unknown as T);
      const headers = response.headers ?? {};
      await tx.idempotency.complete(scope, key, response.status, JSON.stringify(response.body), JSON.stringify(headers));
      stored = { body: response.body, headers };
      return result;
    });
  };

  try {
    await run(actionContext(c, commit));
  } catch (error) {
    if (error instanceof Replay) return error.outcome;
    throw error;
  }
  if (!stored) throw new Error('The idempotent action finished without committing.');
  return stored;
}

/** Standard 202 Accepted for an asynchronous job, pointing clients at the job resource. */
export function accepted(job: { id: string }, body: unknown): StoredResponse {
  return { status: 202, body, headers: { Location: `/v1/jobs/${job.id}`, 'Retry-After': '2' } };
}

export const nowIso = (c: AppContext) => iso(c.get('container').clock);
