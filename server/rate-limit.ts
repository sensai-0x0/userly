// Sliding-window rate limiter keyed by principal. In-process only, which is enough for the local
// single-process workflow server; a shared store replaces it when the service scales out.
import { WorkflowError } from './errors.ts';

export interface RateLimiter {
  /** Records one call, or throws 429 RATE_LIMITED when the window is full. */
  take(subject: string): void;
}

export function slidingWindowLimiter(limit: number, windowMs = 60_000, now: () => number = Date.now): RateLimiter {
  if (!Number.isInteger(limit) || limit < 1) throw new Error('A rate limit must be a positive integer.');
  let calls: ReadonlyMap<string, readonly number[]> = new Map();
  return {
    take(subject: string) {
      const at = now();
      const recent = (calls.get(subject) ?? []).filter((time) => at - time < windowMs);
      if (recent.length >= limit) {
        throw new WorkflowError(429, 'RATE_LIMITED', 'Too many requests. Wait a moment and try again.');
      }
      calls = new Map([...calls, [subject, [...recent, at]]]);
    },
  };
}
