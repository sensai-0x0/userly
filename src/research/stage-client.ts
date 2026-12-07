// Typed client for the stage documentation API (src/workflow/stage-http-contracts.ts). Every
// response is schema-validated; errors surface the service's plain-language message only.
import { z } from 'zod';
import type { ContextInput } from '../workflow/context.ts';
import type { LifecycleStage } from '../workflow/lifecycle.ts';
import { apiPrefix } from '../workflow/http-contracts.ts';
import { runRecord } from '../workflow/runs.ts';
import {
  activityResponse, contextResponse, documentResponse, enhancementResponse, runResponse, stageActionResponse, stageError, stageView,
  workspaceResponse,
} from '../workflow/stage-http-contracts.ts';
import { documentRevision } from '../workflow/documents.ts';
import type { ModelSelection } from '../llm/ref.ts';
import { projectPath, type RuntimeSession } from './runtime-client.ts';

const timeoutMs = 15_000;

export type Method = 'GET' | 'POST' | 'PUT';
export interface RequestOptions { token: string; method?: Method; body?: unknown; signal?: AbortSignal; timeoutMs?: number }

/** A failed API call. `code` is the service's machine-readable code when one was returned. */
export class StageApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly missing: readonly string[];

  constructor(message: string, code: string, status: number, missing: readonly string[] = []) {
    super(message);
    this.name = 'StageApiError';
    this.code = code;
    this.status = status;
    this.missing = missing;
  }
}

export async function sendStageRequest(path: string, options: RequestOptions, accept: string, lastEventId?: number): Promise<Response> {
  // A stream resumed with Last-Event-ID has no deadline; every other request has the caller's or the default one.
  const limit = AbortSignal.timeout(options.timeoutMs ?? timeoutMs);
  const signal = lastEventId !== undefined ? options.signal : options.signal ? AbortSignal.any([options.signal, limit]) : limit;
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  let response: Response;
  try {
    response = await fetch(apiPrefix + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + options.token, Accept: accept,
        ...(lastEventId ? { 'Last-Event-ID': String(lastEventId) } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new StageApiError('Could not reach the local workflow API. Check that the service is running and try again.', 'NETWORK', 0);
  }
  if (!response.ok) {
    const json: unknown = await response.json().catch(() => undefined);
    const parsed = stageError.safeParse(json);
    throw parsed.success
      ? new StageApiError(parsed.data.message, parsed.data.code, response.status, parsed.data.missing)
      : new StageApiError('The local workflow service is unavailable.', 'UNAVAILABLE', response.status);
  }
  return response;
}

export async function requestApi<T>(path: string, schema: z.ZodType<T>, options: RequestOptions): Promise<T> {
  const response = await sendStageRequest(path, options, 'application/json');
  const json: unknown = await response.json().catch(() => undefined);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new StageApiError('The workflow API returned an unexpected response.', 'INVALID_RESPONSE', response.status);
  return parsed.data;
}

/** Idempotency key: lowercase, contract-safe, unique per user action. */
export function newKey(prefix = 'ui'): string {
  return (prefix + '-' + crypto.randomUUID()).toLowerCase().slice(0, 63);
}

const stagePath = (session: RuntimeSession, stage: LifecycleStage) => projectPath(session) + '/stages/' + stage;
const command = (expectedRevision: number, key = newKey()) => ({ key, expectedRevision });

export const getWorkspace = (session: RuntimeSession, signal?: AbortSignal) =>
  requestApi(projectPath(session) + '/workspace', workspaceResponse, { token: session.token, signal });

export const getStage = (session: RuntimeSession, stage: LifecycleStage, signal?: AbortSignal) =>
  requestApi(stagePath(session, stage), stageView, { token: session.token, signal });

/** The model field follows the contract: omitted = deployment default, null = deterministic, pair = that model. */
const withModel = <T extends object>(body: T, model: ModelSelection | undefined) => (model === undefined ? body : { ...body, model });

export const startStage = (session: RuntimeSession, stage: LifecycleStage, expectedRevision: number, key?: string, model?: ModelSelection) =>
  requestApi(stagePath(session, stage) + '/start', runResponse, { token: session.token, body: withModel(command(expectedRevision, key), model) });

export const provideInput = (session: RuntimeSession, stage: LifecycleStage, expectedRevision: number, answers: ContextInput[], key?: string) =>
  requestApi(stagePath(session, stage) + '/input', stageActionResponse, {
    token: session.token, body: { ...command(expectedRevision, key), answers },
  });

export type StageCommand = 'cancel' | 'retry' | 'reset' | 'reopen' | 'complete';

export function runStageCommand(session: RuntimeSession, stage: LifecycleStage, name: StageCommand, expectedRevision: number, key?: string) {
  const path = stagePath(session, stage) + '/' + name;
  const options = { token: session.token, body: command(expectedRevision, key) };
  return name === 'retry'
    ? requestApi(path, runResponse, options)
    : requestApi(path, stageActionResponse, options);
}

export const cancelStage = (session: RuntimeSession, stage: LifecycleStage, revision: number) => runStageCommand(session, stage, 'cancel', revision);
export const retryStage = (session: RuntimeSession, stage: LifecycleStage, revision: number) => runStageCommand(session, stage, 'retry', revision);
export const resetStage = (session: RuntimeSession, stage: LifecycleStage, revision: number) => runStageCommand(session, stage, 'reset', revision);
export const reopenStage = (session: RuntimeSession, stage: LifecycleStage, revision: number) => runStageCommand(session, stage, 'reopen', revision);
/** Finish a reopened stage once its edited document validates. */
export const completeStage = (session: RuntimeSession, stage: LifecycleStage, revision: number) => runStageCommand(session, stage, 'complete', revision);

export const approveStage = (session: RuntimeSession, stage: LifecycleStage, documentRevisionNumber: number) =>
  requestApi(stagePath(session, stage) + '/approve', stageActionResponse, {
    token: session.token, body: { documentRevision: documentRevisionNumber },
  });

export const getDocument = (session: RuntimeSession, stage: LifecycleStage, signal?: AbortSignal) =>
  requestApi(stagePath(session, stage) + '/document', documentResponse, { token: session.token, signal });

export const enhanceDocument = (session: RuntimeSession, stage: LifecycleStage, documentRevision: number, signal: AbortSignal) =>
  requestApi(stagePath(session, stage) + '/enhancement', enhancementResponse, {
    token: session.token, body: { documentRevision }, signal, timeoutMs: 50_000,
  });

export const getDocumentRevision = (session: RuntimeSession, stage: LifecycleStage, revision: number) =>
  requestApi(stagePath(session, stage) + '/document/' + revision, documentResponse, { token: session.token });

export async function exportDocument(session: RuntimeSession, stage: LifecycleStage): Promise<string> {
  const response = await sendStageRequest(stagePath(session, stage) + '/export', { token: session.token }, 'text/markdown');
  return response.text();
}

export const editSection = (session: RuntimeSession, stage: LifecycleStage, section: string, expectedDocumentRevision: number, body: string) =>
  requestApi(stagePath(session, stage) + '/sections/' + encodeURIComponent(section), documentResponse, {
    token: session.token, method: 'PUT', body: { expectedDocumentRevision, body },
  });

export const regenerateSection = (
  session: RuntimeSession, stage: LifecycleStage, section: string, expectedDocumentRevision: number, model?: ModelSelection,
) => requestApi(stagePath(session, stage) + '/sections/' + encodeURIComponent(section) + '/regenerate', runResponse, {
  token: session.token, body: withModel({ key: newKey(), expectedDocumentRevision }, model),
});

export const resolveConflict = (session: RuntimeSession, stage: LifecycleStage, keepRevision: number) =>
  requestApi(stagePath(session, stage) + '/conflicts/resolve', documentResponse, { token: session.token, body: { keepRevision } });

export const getContext = (session: RuntimeSession, signal?: AbortSignal) =>
  requestApi(projectPath(session) + '/context', contextResponse, { token: session.token, signal });

export const updateContext = (session: RuntimeSession, items: ContextInput[]) =>
  requestApi(projectPath(session) + '/context', contextResponse, { token: session.token, body: { items } });

export const getRun = (session: RuntimeSession, runId: string, signal?: AbortSignal) =>
  requestApi(projectPath(session) + '/runs/' + encodeURIComponent(runId), runResponse, { token: session.token, signal });

export const getActivity = (session: RuntimeSession, signal?: AbortSignal) =>
  requestApi(projectPath(session) + '/activity', activityResponse, { token: session.token, signal });

export type Run = z.infer<typeof runRecord>;
export type DocumentRevision = z.infer<typeof documentRevision>;

export function errorMessage(error: unknown): string {
  if (error instanceof StageApiError && error.status === 401) return 'Your connection expired. Disconnect and enter a valid credential to continue.';
  if (error instanceof StageApiError && error.status === 429) return 'The service is busy. Wait briefly and try again.';
  return error instanceof Error ? error.message : 'The workflow request failed.';
}
