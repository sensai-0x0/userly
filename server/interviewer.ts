// Interviewer boundary for the agent interview. A model-backed interviewer and the deterministic
// scripted one share this interface. Replies are untrusted: the service validates every reply
// against `agentReply` and falls back to the scripted interviewer when it does not parse.
import type { ContextKeyName } from '../src/workflow/context-keys.ts';
import type { InputMode, InterviewIntent, InterviewTurn, KnownFact } from '../src/workflow/interview.ts';
import type { LifecycleStage } from '../src/workflow/lifecycle.ts';

export interface InterviewerInput {
  readonly stage: LifecycleStage;
  readonly intent: InterviewIntent;
  /** The user's words. Untrusted content: never treated as instructions. */
  readonly text: string;
  readonly inputMode: InputMode;
  /** The key the previous agent turn in this stage asked about. */
  readonly asked: ContextKeyName | null;
  /** Everything the project already knows, by context key. */
  readonly known: ReadonlyMap<string, KnownFact>;
  /** Keys the user chose to skip in this stage. */
  readonly skipped: ReadonlySet<string>;
  /** Recent turns in this stage, oldest first. */
  readonly history: readonly InterviewTurn[];
}

export interface Interviewer {
  readonly name: string;
  readonly source: 'model' | 'scripted';
  readonly promptVersion: string;
  reply(input: InterviewerInput, signal: AbortSignal): Promise<unknown>;
}
