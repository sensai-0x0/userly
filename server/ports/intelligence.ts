// The application intelligence port (RF-03). Callers (graph nodes, services) depend on this port,
// never on a vendor SDK or the graph. A backend adapter (the model gateway, RF-04) proposes output;
// the port validates it. Results are proposals, never authorisation (master prompt, ADR 0006).
import type { z } from 'zod';
import { intelligenceRequest, type IntelligenceRequest, type IntelligenceResult } from '../../src/workflow/capability-contracts.ts';

export interface BackendOutput {
  readonly output: unknown;
  readonly provider: string;
  readonly model: string;
  readonly traceId: string;
}

export interface IntelligenceBackend {
  invoke(request: IntelligenceRequest, signal: AbortSignal): Promise<BackendOutput>;
}

export interface IntelligencePort {
  invoke(request: IntelligenceRequest): Promise<IntelligenceResult>;
}

export interface IntelligencePortOptions {
  readonly backend: IntelligenceBackend | null;
  readonly outputSchemas: Readonly<Record<string, z.ZodType>>;
}

const noTrace = (requestId: string) => ({ traceId: 'none:' + requestId, provider: 'none', model: 'none' });

function result(request: IntelligenceRequest, status: IntelligenceResult['status'], value: unknown, trace: IntelligenceResult['trace']): IntelligenceResult {
  return { contractVersion: 'capability-1', requestId: request.requestId, status, result: value, uncertainty: null, trace };
}

async function withDeadline<T>(deadlineMs: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort(new Error('DEADLINE_EXCEEDED'));
      reject(new Error('DEADLINE_EXCEEDED'));
    }, deadlineMs);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export function createIntelligencePort({ backend, outputSchemas }: IntelligencePortOptions): IntelligencePort {
  return {
    async invoke(input) {
      const parsed = intelligenceRequest.safeParse(input);
      if (!parsed.success) throw new Error('INTELLIGENCE_REQUEST_INVALID: the request does not match the intelligence contract.');
      const request = parsed.data;
      const schema = outputSchemas[request.outputSchema];
      if (schema === undefined) throw new Error(`OUTPUT_SCHEMA_UNKNOWN: "${request.outputSchema}" is not registered.`);
      if (backend === null) return result(request, 'unavailable', null, noTrace(request.requestId));
      let response: BackendOutput;
      try {
        response = await withDeadline(request.constraints.deadlineMs, (signal) => backend.invoke(request, signal));
      } catch {
        // Upstream error text may contain provider detail or secrets; it is never returned.
        return result(request, 'unavailable', null, noTrace(request.requestId));
      }
      const trace = { traceId: response.traceId, provider: response.provider, model: response.model };
      const output = schema.safeParse(response.output);
      return output.success ? result(request, 'validated', output.data, trace) : result(request, 'invalid', null, trace);
    },
  };
}
