import { apiPrefix, type ReadinessResponse } from '../src/workflow/http-contracts.ts';
import { runIdSchema } from '../src/workflow/execution.ts';
import {
  lastEventId, llmCapabilities, llmDiagnostics, llmEventVersion, llmOperationalMetrics, llmRunTrace, llmUsage, queuedInstructionResponse,
} from '../src/workflow/llm-http-contracts.ts';
import { block, notFound, parse } from './errors.ts';
import type { SqliteInvocationStore } from './llm-sqlite-store.ts';
import type { RunStreams } from './llm-stream.ts';
import type { StageRoute } from './stage-http.ts';
import type { StageService } from './stage-service.ts';

export interface LlmHttp {
  readonly tenantId: string;
  readonly store: SqliteInvocationStore;
  readonly streams: RunStreams;
}

export async function routeLlm(llm: LlmHttp, stages: StageService, route: StageRoute,
  send: (response: StageRoute['response'], status: number, body: unknown) => void,
  readJson: (request: StageRoute['request']) => Promise<unknown>,
  readiness: () => ReadinessResponse): Promise<boolean> {
  const { parts, method, principal, request, response } = route;
  const [id, resource, subject, action] = parts;
  const events = resource === 'runs' && parts.length === 4 && action === 'events' && method === 'GET';
  const trace = resource === 'runs' && parts.length === 4 && action === 'trace' && method === 'GET';
  const instruction = resource === 'runs' && parts.length === 4 && action === 'instructions' && method === 'POST';
  const info = resource === 'llm' && parts.length === 3 && method === 'GET'
    && (subject === 'capabilities' || subject === 'usage' || subject === 'diagnostics' || subject === 'metrics');
  if (!events && !trace && !instruction && !info) return false;

  if (instruction) {
    const result = await stages.queueInstruction(principal, id, subject, await readJson(request));
    send(response, result.replayed ? 200 : 202, queuedInstructionResponse.parse(result));
    return true;
  }

  const project = await stages.project(principal, id);
  const scope = { tenantId: llm.tenantId, projectId: id };
  if (subject === 'diagnostics') {
    if (principal.role !== 'operator') block('ROLE_DENIED', 'Model diagnostics require a scoped operator.');
    send(response, 200, llmDiagnostics.parse({
      schemaVersion: llmEventVersion, readiness: readiness(), statusPath: apiPrefix + '/health/ready',
    }));
    return true;
  }
  if (project.mode !== 'fixture') block('LLM_PROJECT_UNAVAILABLE', 'This endpoint is available for local fixture projects.');
  if (subject === 'capabilities') {
    const mock = stages.model !== undefined;
    send(response, 200, llmCapabilities.parse({ mode: mock ? 'mock' : 'disabled', streaming: true, queuedInstructions: mock }));
    return true;
  }
  if (subject === 'usage' || subject === 'metrics') {
    if (subject === 'metrics' && principal.role !== 'operator') block('ROLE_DENIED', 'Model metrics require a scoped operator.');
    const now = new Date();
    const utcDay = now.toISOString().slice(0, 10);
    const window = {
      windowStart: utcDay + 'T00:00:00.000Z',
      windowEnd: new Date(Date.parse(utcDay) + 86_400_000).toISOString(),
    };
    if (subject === 'metrics') send(response, 200, llmOperationalMetrics.parse({ ...window, ...llm.store.operationalMetrics(scope, utcDay) }));
    else send(response, 200, llmUsage.parse({ ...window, ...llm.store.usage(scope, utcDay) }));
    return true;
  }

  if (trace && principal.role !== 'operator') block('ROLE_DENIED', 'Run traces require a scoped operator.');
  if (events && principal.role === 'operator') block('ROLE_DENIED', 'Run events require a scoped project collaborator.');
  const runId = parse(runIdSchema, subject);
  const getRun = () => stages.store.getRun(id, runId);
  if (!await getRun()) notFound('RUN_NOT_FOUND', 'No run has this ID in the project.');
  if (trace) {
    send(response, 200, llmRunTrace.parse({ runId, attempts: llm.store.runTrace(scope, runId) }));
    return true;
  }
  const after = parse(lastEventId, request.headers['last-event-id'] ?? '0');
  await llm.streams.open(response, scope, runId, after, getRun);
  return true;
}
