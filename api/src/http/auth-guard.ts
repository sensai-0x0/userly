// Limits failed authentications per client address. Authentication needs a workflow server call,
// so without this a stream of random tokens would bypass the per-principal rate limit (which
// applies only after authentication) and turn into unbounded upstream lookups.
import type { Clock } from '../lib/clock.ts';

export const MAX_TRACKED_ADDRESSES = 10_000;

export interface AuthFailureGuard {
  /** Seconds until the address may try again, or 0 when it is not blocked. */
  retryAfter(address: string): number;
  recordFailure(address: string): void;
}

export function createAuthFailureGuard(limit: number, windowMs: number, clock: Clock): AuthFailureGuard {
  const windows = new Map<string, { readonly count: number; readonly resetAt: number }>();

  const current = (address: string, now: number) => {
    const entry = windows.get(address);
    if (entry && entry.resetAt > now) return entry;
    windows.delete(address);
    return null;
  };

  return {
    retryAfter(address) {
      const now = clock.now().getTime();
      const entry = current(address, now);
      return entry && entry.count >= limit ? Math.ceil((entry.resetAt - now) / 1000) : 0;
    },
    recordFailure(address) {
      const now = clock.now().getTime();
      const entry = current(address, now);
      if (!entry && windows.size >= MAX_TRACKED_ADDRESSES) {
        const oldest = windows.keys().next().value;
        if (oldest !== undefined) windows.delete(oldest);
      }
      windows.set(address, entry ? { ...entry, count: entry.count + 1 } : { count: 1, resetAt: now + windowMs });
    },
  };
}
