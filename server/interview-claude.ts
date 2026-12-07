// Claude interviewer via the official Anthropic SDK, following the `api/` Claude adapter: structured
// outputs (zod) constrain the reply, refusals fall back server-side (`fallbacks: "default"`), and
// every failure becomes a typed InterviewerError so the service can fall back to the scripted
// interviewer. The service validates the reply again against `agentReply` before using it.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { contextKeys, type ContextKeyName } from '../src/workflow/context-keys.ts';
import { clampValue, maxSuggestions, type AgentReply } from '../src/workflow/interview.ts';
import { interviewPromptVersion, interviewUserContent, stageSystemPrompt } from './interview-prompts.ts';
import type { Interviewer, InterviewerInput } from './interviewer.ts';

const fallbackBeta = 'server-side-fallback-2026-07-01';
const maxTokens = 4_000;

export const interviewEfforts = ['low', 'medium', 'high'] as const;
export type InterviewEffort = (typeof interviewEfforts)[number];

export type InterviewerErrorCode = 'MODEL_REFUSED' | 'MODEL_OUTPUT_INVALID' | 'UPSTREAM_RATE_LIMITED' | 'UPSTREAM_REJECTED' | 'UPSTREAM_FAILED';

export class InterviewerError extends Error {
  readonly code: InterviewerErrorCode;
  constructor(code: InterviewerErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'InterviewerError';
    this.code = code;
  }
}

const keyNames = Object.keys(contextKeys) as [ContextKeyName, ...ContextKeyName[]];

/** Model-facing schema: every field required (nullable instead of optional) for structured outputs. */
const ModelReply = z.object({
  text: z.string().describe('At most three short sentences reflecting the answer, then one question about `asks`.'),
  asks: z.enum(keyNames).nullable().describe('The single key the question asks about, or null when the phase has what it needs.'),
  suggestions: z.array(z.string()).describe('Two to four short tappable answers to the question. Empty when asks is null.'),
  patches: z.array(z.object({
    key: z.enum(keyNames),
    value: z.string().describe('The team’s own words, lightly tidied.'),
    classification: z.enum(['user_fact', 'generated_assumption']),
    reason: z.string().nullable().describe('Why an earlier phase’s settled answer should change, or null.'),
  })).describe('Every key the user message clearly states, or one assumption when the intent is suggest.'),
});

export interface ClaudeInterviewerOptions {
  readonly model: string;
  readonly effort: InterviewEffort;
  /** Injected for tests; otherwise built from the environment's credentials. */
  readonly client?: Anthropic;
  readonly apiKey?: string;
  readonly timeoutMs?: number;
}

function toInterviewerError(error: unknown): InterviewerError {
  if (error instanceof InterviewerError) return error;
  if (error instanceof Anthropic.RateLimitError) return new InterviewerError('UPSTREAM_RATE_LIMITED', 'Claude rate limited the request.', { cause: error });
  if (error instanceof Anthropic.APIError && error.status !== undefined && error.status < 500) {
    return new InterviewerError('UPSTREAM_REJECTED', 'Claude rejected the request (HTTP ' + error.status + ').', { cause: error });
  }
  return new InterviewerError('UPSTREAM_FAILED', 'Claude could not be reached.', { cause: error });
}

function toAgentReply(output: z.infer<typeof ModelReply>): AgentReply {
  return {
    text: output.text,
    asks: output.asks,
    // Clamp rather than reject: a sixth chip should not cost the whole reply.
    suggestions: output.suggestions.map((item) => item.trim()).filter((item) => item.length > 0 && item.length <= 200).slice(0, maxSuggestions),
    patches: output.patches.map(({ reason, value, ...patch }) => ({ ...patch, value: clampValue(value), ...(reason ? { reason: reason.slice(0, 500) } : {}) })),
  };
}

export function createClaudeInterviewer(options: ClaudeInterviewerOptions): Interviewer {
  const anthropic = options.client ?? new Anthropic({ apiKey: options.apiKey, maxRetries: 1, timeout: options.timeoutMs ?? 12_000 });
  return {
    name: 'Claude (' + (options.model.length > 70 ? options.model.slice(0, 69) + '…' : options.model) + ')',
    source: 'model',
    promptVersion: interviewPromptVersion,
    async reply(input: InterviewerInput, signal: AbortSignal): Promise<AgentReply> {
      let response;
      try {
        response = await anthropic.beta.messages.parse(
          {
            model: options.model,
            max_tokens: maxTokens,
            betas: [fallbackBeta],
            fallbacks: 'default',
            system: [{ type: 'text', text: stageSystemPrompt(input.stage), cache_control: { type: 'ephemeral' } }],
            output_config: { effort: options.effort, format: betaZodOutputFormat(ModelReply) },
            messages: [{ role: 'user', content: interviewUserContent(input) }],
          } as Parameters<typeof anthropic.beta.messages.parse>[0],
          { signal },
        );
      } catch (error) {
        throw toInterviewerError(error);
      }
      if (response.stop_reason === 'refusal') throw new InterviewerError('MODEL_REFUSED', 'The model declined this turn.');
      if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
        throw new InterviewerError('MODEL_OUTPUT_INVALID', 'The model did not return a complete structured reply.');
      }
      return toAgentReply(response.parsed_output as z.infer<typeof ModelReply>);
    },
  };
}
