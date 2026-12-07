import { z } from 'zod';
import { llmCapabilities, llmUsage, queueInstructionInput, queuedInstructionResponse } from '../workflow/llm-http-contracts.ts';
import { InvalidRunEvent } from './llm-events';
import { projectPath, type RuntimeSession } from './runtime-client';
import { requestApi, sendStageRequest, StageApiError } from './stage-client';

export type LlmCapabilities = z.infer<typeof llmCapabilities>;
export type LlmUsage = z.infer<typeof llmUsage>;
export type InstructionReceipt = z.infer<typeof queuedInstructionResponse>;

const runPath = (session: RuntimeSession, runId: string) => projectPath(session) + '/runs/' + encodeURIComponent(runId);

export async function getLlmCapabilities(session: RuntimeSession, signal: AbortSignal): Promise<LlmCapabilities | null> {
  try {
    return await requestApi(projectPath(session) + '/llm/capabilities', llmCapabilities, { token: session.token, signal });
  } catch (failure) {
    if (failure instanceof StageApiError && (failure.code === 'ROUTE_NOT_FOUND' || failure.status === 501)) return null;
    throw failure;
  }
}

export function enabledLlmMode(capabilities: LlmCapabilities | null, session: RuntimeSession): boolean {
  if (capabilities?.mode === 'mock') {
    return session.mode === 'fixture' && (import.meta.env.MODE === 'test' ||
      (import.meta.env.DEV && import.meta.env.VITE_USERLY_LLM_FIXTURES === 'true'));
  }
  return capabilities?.mode === 'live' && import.meta.env.VITE_USERLY_LLM_LIVE === 'true';
}

export const getLlmUsage = (session: RuntimeSession, signal: AbortSignal) =>
  requestApi(projectPath(session) + '/llm/usage', llmUsage, { token: session.token, signal });

export const queueInstruction = (session: RuntimeSession, runId: string, text: string, key: string) =>
  requestApi(runPath(session, runId) + '/instructions', queuedInstructionResponse, {
    token: session.token, body: queueInstructionInput.parse({ key, text }),
  });

export async function openRunStream(session: RuntimeSession, runId: string, cursor: number, signal: AbortSignal) {
  const response = await sendStageRequest(runPath(session, runId) + '/events', { token: session.token, signal }, 'text/event-stream', cursor);
  if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'text/event-stream' || !response.body) {
    throw new InvalidRunEvent('The service did not return a run event stream.');
  }
  return response.body;
}
