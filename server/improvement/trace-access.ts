// Trace access control for improvement and diagnostics (RF-09). Only operators and reviewers may
// read model-attempt traces, and they receive metadata-only records (see server/llm/tracing.ts).
import type { Principal } from '../auth.ts';
import { traceRecord, type TraceRecord } from '../llm/tracing.ts';

/** The observed-attempt shape, taken from the tracing module rather than the gateway. */
type ObservedAttempt = Parameters<typeof traceRecord>[0];

const traceReaders: ReadonlySet<Principal['role']> = new Set(['operator', 'reviewer']);

export function readTraces(principal: Principal, attempts: readonly ObservedAttempt[]): TraceRecord[] {
  if (!traceReaders.has(principal.role) || (principal.kind ?? 'human') !== 'human') {
    throw new Error('TRACE_ACCESS_DENIED: only human operators and reviewers can read traces.');
  }
  return attempts.map(traceRecord);
}
