// Short-lived cache of resolved sessions, keyed by the SHA-256 of the token so the raw token is
// never held as a map key. Only positive results are cached; a revoked principal stops working
// within `ttlMs`. The cache is bounded and evicts the oldest entry first.
import { sha256Hex } from '../lib/crypto.ts';
import type { Clock } from '../lib/clock.ts';
import type { Session, WorkflowGateway } from '../workflow/gateway.ts';

export interface SessionResolver {
  resolve(token: string): Promise<Session | null>;
}

export const MAX_CACHED_SESSIONS = 1_000;

export function createSessionResolver(gateway: Pick<WorkflowGateway, 'session'>, ttlMs: number, clock: Clock): SessionResolver {
  const cache = new Map<string, { readonly session: Session; readonly expires: number }>();
  const pending = new Map<string, Promise<Session | null>>();

  const remember = (key: string, session: Session) => {
    if (cache.size >= MAX_CACHED_SESSIONS) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, { session: Object.freeze({ ...session }), expires: clock.now().getTime() + ttlMs });
  };

  return {
    resolve(token) {
      const key = sha256Hex(token);
      const hit = cache.get(key);
      if (hit && hit.expires > clock.now().getTime()) return Promise.resolve(hit.session);
      cache.delete(key);
      // Concurrent requests with the same token share one workflow call.
      const inFlight = pending.get(key);
      if (inFlight) return inFlight;
      const lookup = gateway
        .session(token)
        .then((session) => {
          if (session && ttlMs > 0) remember(key, session);
          return session;
        })
        .finally(() => pending.delete(key));
      pending.set(key, lookup);
      return lookup;
    },
  };
}
