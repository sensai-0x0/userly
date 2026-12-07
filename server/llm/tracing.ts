// Model-attempt trace export (RF-04). Records are metadata only: identifiers, the actual route,
// status, timing and usage status. Prompts, inputs, outputs and credentials are never exported.
// Export is created only when tracing is enabled, which requires explicit approval (RD-04).
import type { LlmConfiguration } from '../llm-config.ts';
import type { ObservedAttempt } from '../model-gateway.ts';

const defaultEndpoint = 'https://api.smith.langchain.com';
const defaultAllowedHosts = ['api.smith.langchain.com'];
const exportTimeoutMs = 5_000;

export type TraceRecord = Pick<ObservedAttempt,
  'traceId' | 'runId' | 'taskId' | 'attemptId' | 'status' | 'durationMs' | 'usageStatus' | 'failure' | 'route'>;

/** Copy only the allowlisted fields, so anything else an observer receives can never leave. */
export function traceRecord(attempt: ObservedAttempt): TraceRecord {
  const { provider, model, profileId, transport } = attempt.route;
  return {
    traceId: attempt.traceId, runId: attempt.runId, taskId: attempt.taskId, attemptId: attempt.attemptId,
    status: attempt.status, durationMs: attempt.durationMs, usageStatus: attempt.usageStatus, failure: attempt.failure,
    route: { provider, model, profileId, transport },
  };
}

export interface TraceExporterOptions {
  readonly fetch?: typeof fetch;
  readonly endpoint?: string;
  readonly allowedHosts?: readonly string[];
}

function exportUrl(endpoint: string, allowedHosts: readonly string[]): string {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname) || url.username || url.password) {
    throw new Error('TRACE_ENDPOINT_NOT_ALLOWED: trace export needs an https endpoint on the allowlist.');
  }
  return url.origin + url.pathname.replace(/\/+$/, '') + '/runs';
}

export type TraceExporter = (attempt: ObservedAttempt) => Promise<void>;

export function createTraceExporter(tracing: LlmConfiguration['tracing'], options: TraceExporterOptions = {}): TraceExporter | null {
  if (!tracing.enabled) return null;
  const url = exportUrl(options.endpoint ?? defaultEndpoint, options.allowedHosts ?? defaultAllowedHosts);
  const doFetch = options.fetch ?? fetch;
  return async (attempt) => {
    const record = traceRecord(attempt);
    try {
      await doFetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(exportTimeoutMs),
        headers: { 'content-type': 'application/json', 'x-api-key': tracing.apiKey },
        body: JSON.stringify({
          id: record.traceId ?? record.attemptId, name: 'userly.model_attempt', run_type: 'llm', session_name: tracing.project,
          inputs: {}, outputs: {}, extra: { metadata: record },
        }),
      });
    } catch {
      // A trace outage must never fail or slow a model call; the gateway also isolates observers.
    }
  };
}
