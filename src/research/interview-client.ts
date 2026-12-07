// Typed client for the agent interview API (src/workflow/interview.ts). Every response is
// schema-validated; each user action carries its own idempotency key, so a retried send can
// never record the same answer twice.
import {
  interviewTurnResponse, interviewView, proposalActionResponse, type InputMode, type InterviewIntent, type InterviewProposal,
  type InterviewTurnResponse, type InterviewView,
} from '@src/workflow/interview';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import { projectPath, type RuntimeSession } from './runtime-client';
import { newKey, requestApi } from './stage-client';

const interviewPath = (session: RuntimeSession) => projectPath(session) + '/interview';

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
    token: session.token, body: { key, stage: turn.stage, intent: turn.intent, text: turn.text ?? '', inputMode: turn.inputMode ?? 'typed' },
  });
}

export async function actOnProposal(session: RuntimeSession, proposal: InterviewProposal, action: 'accept' | 'dismiss' | 'seen') {
  const result = await requestApi(interviewPath(session) + '/proposals/' + proposal.id, proposalActionResponse, {
    token: session.token, body: { key: newKey('proposal'), action, expectedVersion: proposal.version },
  });
  return result.proposal;
}
