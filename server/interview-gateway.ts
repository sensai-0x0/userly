// The agent interviewer behind the single model gateway (ADR 0006). An interview turn is a registered
// task (`interview_turn`, owner `interview`) on the `balanced` profile, so admission, budgets, usage,
// Bifrost routing and metadata-only LangSmith export all apply. Only synthetic fixture projects are
// sent, and an Anthropic gateway additionally needs USERLY_INTERVIEW_TRANSFER_APPROVED (AGENTS.md keeps
// external assistance opt-in). Every failure is a typed InterviewerError; the service then falls back
// to the scripted interviewer and validates every reply again against `agentReply`.
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { contextKeys, type ContextKeyName } from '../src/workflow/context-keys.ts';
import { clampValue, maxSuggestions, type AgentReply } from '../src/workflow/interview.ts';
import { toActor } from './auth.ts';
import { WorkflowError } from './errors.ts';
import { interviewPromptVersion, interviewUserContent, stageSystemPrompt } from './interview-prompts.ts';
import type { Interviewer, InterviewerInput } from './interviewer.ts';
import type { LlmConfiguration } from './llm-config.ts';
import { snapshotContext, type ModelProfile } from './llm-domain.ts';
import type { ProviderResult } from './llm-provider-contracts.ts';
import type { ModelGateway } from './model-provider.ts';

export type InterviewerErrorCode =
  | 'DATA_POLICY_DENIED' | 'MODEL_REFUSED' | 'MODEL_OUTPUT_INVALID' | 'UPSTREAM_RATE_LIMITED' | 'UPSTREAM_REJECTED' | 'UPSTREAM_FAILED';

export class InterviewerError extends Error {
  readonly code: InterviewerErrorCode;
  constructor(code: InterviewerErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'InterviewerError';
    this.code = code;
  }
}

const keyNames = Object.keys(contextKeys) as [ContextKeyName, ...ContextKeyName[]];

/** Model-facing schema: closed objects, every field required (nullable instead of optional). */
const ModelReply = z.strictObject({
  text: z.string().describe('At most three short sentences reflecting the answer, then one question about `asks`.'),
  asks: z.enum(keyNames).nullable().describe('The single key the question asks about, or null when the phase has what it needs.'),
  suggestions: z.array(z.string()).describe('Two to four short tappable answers to the question. Empty when asks is null.'),
  patches: z.array(z.strictObject({
    key: z.enum(keyNames),
    value: z.string().describe('The team’s own words, lightly tidied.'),
    classification: z.enum(['user_fact', 'generated_assumption']),
    reason: z.string().nullable().describe('Why an earlier phase’s settled answer should change, or null.'),
  })).describe('Every key the user message clearly states, or one assumption when the intent is suggest.'),
});
const replySchema = z.record(z.string(), z.json()).parse(z.toJSONSchema(ModelReply));
const maxOutputTokens = 2_000;

function toAgentReply(output: z.infer<typeof ModelReply>): AgentReply {
  return {
    text: output.text,
    asks: output.asks,
    // Clamp rather than reject: a sixth chip should not cost the whole reply.
    suggestions: output.suggestions.map((item) => item.trim()).filter((item) => item.length > 0 && item.length <= 200).slice(0, maxSuggestions),
    patches: output.patches.map(({ reason, value, ...patch }) => ({ ...patch, value: clampValue(value), ...(reason ? { reason: reason.slice(0, 500) } : {}) })),
  };
}

function failureError(result: Extract<ProviderResult, { status: 'failed' }>): InterviewerError {
  if (result.finishReason === 'refusal') return new InterviewerError('MODEL_REFUSED', 'The model declined this turn.');
  if (result.code === 'RATE_LIMITED') return new InterviewerError('UPSTREAM_RATE_LIMITED', 'The model is rate limited.');
  if (result.code === 'INVALID_MODEL_OUTPUT') return new InterviewerError('MODEL_OUTPUT_INVALID', 'The model reply was incomplete or invalid.');
  if (result.code === 'PROVIDER_REJECTED') return new InterviewerError('UPSTREAM_REJECTED', 'The provider rejected the request.');
  return new InterviewerError('UPSTREAM_FAILED', 'The model could not answer (' + result.code + ').');
}

export interface GatewayInterviewerOptions {
  readonly gateway: ModelGateway;
  readonly tenantId: string;
  /** The profile `interview_turn` routes to (`balanced`), for its name and output limit. */
  readonly profile: ModelProfile;
  /** The task deadline the gateway enforces; under the service's own budget. */
  readonly timeoutMs?: number;
}

export function createGatewayInterviewer(options: GatewayInterviewerOptions): Interviewer {
  const { gateway, tenantId, profile } = options;
  const timeoutMs = options.timeoutMs ?? 22_000;
  const model = profile.model.length > 70 ? profile.model.slice(0, 69) + '…' : profile.model;
  return {
    name: 'Claude (' + model + ')',
    source: 'model',
    promptVersion: interviewPromptVersion,
    async reply(input: InterviewerInput, signal: AbortSignal): Promise<AgentReply> {
      const invocation = input.invocation;
      if (!invocation || invocation.project.mode !== 'fixture') {
        throw new InterviewerError('DATA_POLICY_DENIED', 'Only synthetic fixture projects may use the model interviewer.');
      }
      const { project, principal } = invocation;
      const scope = { tenantId, projectId: project.id };
      const snapshot = snapshotContext({ scope, projectRevision: project.revision, inputRevisions: {}, evidence: [] });
      const now = Date.now();
      let result: ProviderResult;
      try {
        result = await gateway.invoke({
          task: {
            scope, actor: toActor(principal), owner: { kind: 'interview', id: randomUUID(), stage: input.stage },
            taskId: randomUUID(), kind: 'interview_turn', idempotencyKey: 'interview-' + randomUUID(), contextDigest: snapshot.digest,
            prompt: { id: 'interview_' + input.stage, revision: 1 }, outputSchema: { id: 'interview_reply', revision: 1 },
            createdAt: new Date(now).toISOString(), deadline: new Date(now + timeoutMs).toISOString(),
          },
          snapshot, dataClass: 'synthetic', system: stageSystemPrompt(input.stage), input: interviewUserContent(input),
          output: { kind: 'json', schema: replySchema }, maxOutputTokens: Math.min(maxOutputTokens, profile.maxOutputTokens),
        }, signal);
      } catch (error) {
        if (error instanceof WorkflowError && error.code === 'DATA_POLICY_DENIED') {
          throw new InterviewerError('DATA_POLICY_DENIED', 'The gateway refused this scope.', { cause: error });
        }
        throw new InterviewerError('UPSTREAM_FAILED', 'The model gateway could not run the turn.', { cause: error });
      }
      if (result.status === 'failed') throw failureError(result);
      const parsed = ModelReply.safeParse(result.output);
      if (!parsed.success) throw new InterviewerError('MODEL_OUTPUT_INVALID', 'The model reply did not match the interview schema.');
      return toAgentReply(parsed.data);
    },
  };
}

export interface InterviewEnvironment {
  readonly USERLY_INTERVIEW_TRANSFER_APPROVED?: string;
}

/**
 * Which interviewer startup uses, and why, in one line for the log. Claude needs an Anthropic gateway
 * (LLM_MODE=anthropic) and the separate transfer approval. Disabled or mock modes use the scripted
 * interviewer: the local fixture model adds nothing an interview could use.
 */
export function interviewerFromGateway(configuration: LlmConfiguration, gateway: ModelGateway | null, environment: InterviewEnvironment):
  { interviewer: Interviewer | null; reason: string } {
  if (configuration.mode !== 'anthropic' || !gateway) {
    return { interviewer: null, reason: 'scripted (model gateway is ' + configuration.mode + ')' };
  }
  if (environment.USERLY_INTERVIEW_TRANSFER_APPROVED?.trim() !== 'true') {
    return { interviewer: null, reason: 'scripted (set USERLY_INTERVIEW_TRANSFER_APPROVED=true to send fixture interview turns to Anthropic)' };
  }
  const interviewer = createGatewayInterviewer({ gateway, tenantId: configuration.tenantId, profile: configuration.profiles.balanced });
  return { interviewer, reason: interviewer.name + ' via the model gateway, fixture projects only' };
}
