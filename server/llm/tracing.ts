// Model-attempt trace export (RF-04). Records are metadata only: identifiers, the task kind, the
// actual route, status, timing and usage status. Prompts, inputs, outputs and credentials are never
// exported. Export is created only when tracing is enabled, which requires explicit approval (RD-04).
// Each attempt is posted as its own finished root run in the shape the LangSmith SDK sends: id,
// trace_id and dotted_order from the attempt, start and end times, an error code when it failed.
import { langSmithHosts } from '../llm-config.ts';
import type { ObservedAttempt } from '../model-gateway.ts';

const defaultEndpoint = 'https://api.smith.langchain.com';
const defaultAllowedHosts: readonly string[] = langSmithHosts;
const exportTimeoutMs = 5_000;

export type TraceRecord = Pick<ObservedAttempt,
  'traceId' | 'runId' | 'taskId' | 'taskKind' | 'attemptId' | 'status' | 'durationMs' | 'usageStatus' | 'failure' | 'route'>;

/** Copy only the allowlisted fields, so anything else an observer receives can never leave. */
export function traceRecord(attempt: ObservedAttempt): TraceRecord {
  const { provider, model, profileId, transport } = attempt.route;
  return {
    traceId: attempt.traceId, runId: attempt.runId, taskId: attempt.taskId, taskKind: attempt.taskKind, attemptId: attempt.attemptId,
    status: attempt.status, durationMs: attempt.durationMs, usageStatus: attempt.usageStatus, failure: attempt.failure,
    route: { provider, model, profileId, transport },
  };
}

export interface TraceExporterOptions {
  readonly fetch?: typeof fetch;
  readonly endpoint?: string;
  readonly allowedHosts?: readonly string[];
  readonly now?: () => number;
}

/** Tracing settings: a key with trace-submit permission (a LangSmith tracing or service key), a project and an optional region and workspace. */
export type TraceSettings = { readonly enabled: false } | {
  readonly enabled: true; readonly apiKey: string; readonly project: string; readonly endpoint?: string; readonly workspaceId?: string | null;
};

function exportUrl(endpoint: string, allowedHosts: readonly string[]): string {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname) || url.username || url.password) {
    throw new Error('TRACE_ENDPOINT_NOT_ALLOWED: trace export needs an https endpoint on the allowlist.');
  }
  return url.origin + url.pathname.replace(/\/+$/, '') + '/runs';
}

/** The LangSmith SDK's root-run ordering key: microsecond timestamp without separators, then the run id. */
export function dottedOrder(startMs: number, runId: string): string {
  const stamp = new Date(startMs).toISOString().slice(0, -1) + '001Z';
  return stamp.replace(/[-:.]/g, '') + runId;
}

/** The run body: a finished root run per attempt, with no inputs or outputs. */
export function traceRun(record: TraceRecord, project: string, endMs: number) {
  const startMs = endMs - (record.durationMs ?? 0);
  const failed = record.status === 'failed' || record.status === 'cancelled';
  return {
    id: record.attemptId, trace_id: record.attemptId, dotted_order: dottedOrder(startMs, record.attemptId),
    name: 'userly.' + record.taskKind, run_type: 'llm', session_name: project,
    start_time: new Date(startMs).toISOString(), end_time: new Date(endMs).toISOString(),
    ...(failed ? { error: record.failure ?? record.status.toUpperCase() } : {}),
    tags: [record.taskKind, record.route.profileId, record.route.transport],
    inputs: {}, outputs: {}, extra: { metadata: record },
  };
}

export type TraceExporter = (attempt: ObservedAttempt) => Promise<void>;

export function createTraceExporter(tracing: TraceSettings, options: TraceExporterOptions = {}): TraceExporter | null {
  if (!tracing.enabled) return null;
  const url = exportUrl(options.endpoint ?? tracing.endpoint ?? defaultEndpoint, options.allowedHosts ?? defaultAllowedHosts);
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const headers: Record<string, string> = {
    'content-type': 'application/json', 'x-api-key': tracing.apiKey,
    ...(tracing.workspaceId ? { 'x-tenant-id': tracing.workspaceId } : {}),
  };
  return async (attempt) => {
    // The observer runs as the attempt settles, so now is its end time.
    const run = traceRun(traceRecord(attempt), tracing.project, now());
    try {
      await doFetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(exportTimeoutMs),
        headers,
        body: JSON.stringify(run),
      });
    } catch {
      // A trace outage must never fail or slow a model call; the gateway also isolates observers.
    }
  };
}
