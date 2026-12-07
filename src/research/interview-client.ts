// Typed client for the agent interview API (src/workflow/interview.ts). Every response is
// schema-validated; each user action carries its own idempotency key, so a retried send can
// never record the same answer twice.
import { apiPrefix } from '@src/workflow/http-contracts';
import { stageError } from '@src/workflow/stage-http-contracts';
import {
  interviewTurnResponse, interviewView, proposalActionResponse, transcriptionResponse, type InputMode, type InterviewIntent, type InterviewProposal,
  type InterviewTurnResponse, type InterviewView,
} from '@src/workflow/interview';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import { projectPath, type RuntimeSession } from './runtime-client';
import { newKey, requestApi, StageApiError } from './stage-client';

const interviewPath = (session: RuntimeSession) => projectPath(session) + '/interview';
/** Longer than the server's whole interviewer budget (25 s), so a slow reply is never shown as a failure. */
export const turnTimeoutMs = 40_000;

export function getInterview(session: RuntimeSession, signal?: AbortSignal): Promise<InterviewView> {
  return requestApi(interviewPath(session), interviewView, { token: session.token, signal });
}

export interface TurnRequest {
  readonly stage: LifecycleStage;
  readonly intent: InterviewIntent;
  readonly text?: string;
  readonly inputMode?: InputMode;
}

export function sendTurn(session: RuntimeSession, turn: TurnRequest, key = newKey('turn')): Promise<InterviewTurnResponse> {
  return requestApi(interviewPath(session) + '/turns', interviewTurnResponse, {
    token: session.token, timeoutMs: turnTimeoutMs,
    body: { key, stage: turn.stage, intent: turn.intent, text: turn.text ?? '', inputMode: turn.inputMode ?? 'typed' },
  });
}

export async function actOnProposal(session: RuntimeSession, proposal: InterviewProposal, action: 'accept' | 'dismiss' | 'seen') {
  const result = await requestApi(interviewPath(session) + '/proposals/' + proposal.id, proposalActionResponse, {
    token: session.token, body: { key: newKey('proposal'), action, expectedVersion: proposal.version },
  });
  return result.proposal;
}

const transcribeTimeoutMs = 30_000;

/** Upload a recording for server transcription. The words come back for review; nothing is recorded. */
export async function transcribeAudio(session: RuntimeSession, audio: Blob, language?: string): Promise<string> {
  const query = language ? '?language=' + encodeURIComponent(language) : '';
  let response: Response;
  try {
    response = await fetch(apiPrefix + interviewPath(session) + '/transcribe' + query, {
      method: 'POST', body: audio, cache: 'no-store', signal: AbortSignal.timeout(transcribeTimeoutMs),
      headers: { Authorization: 'Bearer ' + session.token, 'Content-Type': audio.type || 'audio/webm', Accept: 'application/json' },
    });
  } catch {
    throw new StageApiError('Could not reach the workflow service to transcribe. Type instead, or try again.', 'NETWORK', 0);
  }
  const json: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const parsed = stageError.safeParse(json);
    throw parsed.success
      ? new StageApiError(parsed.data.message, parsed.data.code, response.status, parsed.data.missing)
      : new StageApiError('Transcription is unavailable right now. Type instead.', 'UNAVAILABLE', response.status);
  }
  const parsed = transcriptionResponse.safeParse(json);
  if (!parsed.success) throw new StageApiError('The transcription came back in an unexpected shape.', 'INVALID_RESPONSE', response.status);
  return parsed.data.text;
}
