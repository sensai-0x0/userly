import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import type { ModelProfile } from './llm-domain.ts';
import {
  priceUsage, providerReceipt, type InvocationUsage, type ModelAdapter, type ModelDelta,
  type ProviderFailure, type ProviderRequest, type ProviderResult,
} from './llm-provider-contracts.ts';

const messageUrl = 'https://api.anthropic.com/v1/messages';
export const maxReplyChars = 512 * 1024;
export const unknown: InvocationUsage = { status: 'unknown' };
export const notIncurred: InvocationUsage = { status: 'not_incurred' };
type Outcome = Pick<ProviderFailure, 'status' | 'code' | 'finishReason'>;

const usageCounters = z.object({
  input_tokens: z.int().nonnegative().optional(),
  output_tokens: z.int().nonnegative().optional(),
  cache_creation_input_tokens: z.int().nonnegative().nullable().optional(),
  cache_read_input_tokens: z.int().nonnegative().nullable().optional(),
});
type Counters = z.infer<typeof usageCounters>;

export function usageFor(profile: ModelProfile, received: Counters): InvocationUsage {
  const { input_tokens: input, output_tokens: output } = received;
  if (input === undefined || output === undefined || received.cache_creation_input_tokens || received.cache_read_input_tokens) {
    return unknown;
  }
  return { status: 'reported', inputTokens: input, outputTokens: output, billedUsdMicros: priceUsage(profile, input, output) };
}

export function failure(code: ProviderFailure['code'], finishReason: ProviderFailure['finishReason'] = 'error'): Outcome {
  return { status: 'failed', code, finishReason };
}

export function complete(
  request: ProviderRequest, profile: ModelProfile, text: string, stop: string | null, usage: InvocationUsage,
): ProviderResult {
  const receipt = providerReceipt(request, profile, usage);
  if (stop === 'max_tokens' || stop === 'model_context_window_exceeded') {
    return { ...receipt, ...failure('INVALID_MODEL_OUTPUT', 'length') };
  }
  if (stop === 'refusal') return { ...receipt, ...failure('PROVIDER_REJECTED', 'refusal') };
  if (stop !== 'end_turn' && stop !== 'stop_sequence') return { ...receipt, ...failure('INVALID_MODEL_OUTPUT') };
  if (!text.trim() || text.length > maxReplyChars) return { ...receipt, ...failure('INVALID_MODEL_OUTPUT') };
  if (request.output.kind === 'text') return { ...receipt, status: 'succeeded', finishReason: 'stop', output: text, evidence: [] };
  try {
    const output = z.json().parse(JSON.parse(text));
    return { ...receipt, status: 'succeeded', finishReason: 'stop', output, evidence: [] };
  } catch {
    return { ...receipt, ...failure('INVALID_MODEL_OUTPUT') };
  }
}

const textBlock = z.object({ type: z.literal('text'), text: z.string() });
const message = z.object({
  model: z.string(),
  content: z.array(z.looseObject({ type: z.string() })),
  stop_reason: z.string().nullable(),
  usage: usageCounters.optional(),
});
const streamEvent = z.object({
  type: z.string(),
  message: z.object({ model: z.string(), usage: usageCounters.optional() }).optional(),
  content_block: z.unknown().optional(),
  delta: z.object({ type: z.string().optional(), text: z.string().optional(), stop_reason: z.string().nullable().optional() }).optional(),
  usage: usageCounters.optional(),
  error: z.object({ type: z.string() }).optional(),
});

async function* frames(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    for (;;) {
      const next = await reader.read();
      pending += next.done ? decoder.decode() : decoder.decode(next.value, { stream: true });
      for (;;) {
        const separator = /\r?\n\r?\n/.exec(pending);
        if (!separator) break;
        const frame = pending.slice(0, separator.index);
        pending = pending.slice(separator.index + separator[0].length);
        if (frame.length > maxReplyChars) throw new Error('Upstream frame exceeds its size limit.');
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart());
        if (data.length) yield data.join('\n');
      }
      if (pending.length > maxReplyChars) throw new Error('Upstream frame exceeds its size limit.');
      if (next.done) return;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function streamMessage(
  response: Response, request: ProviderRequest, profile: ModelProfile, onDelta: ModelDelta,
): Promise<ProviderResult> {
  if (!response.body || !response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream')) {
    return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
  }
  let counters: Counters = {};
  let text = '';
  let reason: string | null = null;
  let modelConfirmed = false;
  for await (const frame of frames(response.body)) {
    const event = streamEvent.parse(JSON.parse(frame));
    switch (event.type) {
      case 'message_start':
        if (modelConfirmed || event.message?.model !== profile.model) {
          return { ...providerReceipt(request, profile, unknown), ...failure('PROVIDER_REJECTED') };
        }
        modelConfirmed = true;
        counters = { ...counters, ...event.message.usage };
        break;
      case 'message_delta':
        counters = { ...counters, ...event.usage };
        reason = event.delta?.stop_reason ?? reason;
        break;
      case 'content_block_delta':
      case 'content_block_start': {
        const block = textBlock.safeParse(event.content_block);
        const delta = event.delta?.type === 'text_delta' ? event.delta.text : undefined;
        const output = block.success ? block.data.text : delta;
        if (!modelConfirmed || !output) break;
        text += output;
        if (text.length > maxReplyChars) {
          return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
        }
        onDelta(output);
        break;
      }
      case 'error':
        return { ...providerReceipt(request, profile, unknown), ...failure(event.error?.type === 'rate_limit_error' ? 'RATE_LIMITED' : 'MODEL_UNAVAILABLE') };
      case 'message_stop':
        if (!modelConfirmed) return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
        return complete(request, profile, text, reason, usageFor(profile, counters));
    }
  }
  return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
}

const upstreamError = z.object({ error: z.object({ type: z.string(), message: z.string() }) });

async function classifyRejection(response: Response): Promise<ProviderFailure['upstreamProblem']> {
  if (response.status === 401 || response.status === 403) return 'authentication';
  if (response.status === 404) return 'model';
  if (response.status !== 400) return undefined;
  if (Number(response.headers.get('content-length')) > 32_768) return 'invalid_request';
  const parsed = upstreamError.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return 'invalid_request';
  const detail = parsed.data.error.message.slice(0, 4_000);
  if (/credit balance|insufficient credits|purchase credits|billing/i.test(detail)) return 'billing';
  if (/anthropic-version|unsupported api version/i.test(detail)) return 'api_version';
  if (/workspace|organization/i.test(detail)) return 'workspace';
  if (/output_config|json schema|structured outputs?/i.test(detail)) return 'schema';
  if (/model.*(?:unsupported|unavailable|not found)|unknown model/i.test(detail)) return 'model';
  return 'invalid_request';
}

export function createAnthropicModelAdapter(apiKey: string, doFetch: typeof fetch = fetch): ModelAdapter {
  return {
    provider: 'anthropic',
    async invoke(request, profile, signal, onDelta) {
      let response: Response;
      try {
        response = await doFetch(messageUrl, {
          method: 'POST',
          headers: { 'anthropic-version': '2026-10-21', authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
          redirect: 'error',
          signal,
          body: JSON.stringify({
            model: profile.model, max_tokens: request.maxOutputTokens, system: request.system,
            messages: [{ role: 'user', content: request.input }], stream: Boolean(onDelta),
            ...(request.output.kind === 'json'
              ? { output_config: { format: { type: 'json_schema', schema: request.output.schema } } }
              : {}),
          }),
        });
      } catch {
        const code = signal.aborted ? (signal.reason?.name === 'TimeoutError' ? 'MODEL_TIMEOUT' : 'CANCELLED') : 'MODEL_UNAVAILABLE';
        return { ...providerReceipt(request, profile, unknown), ...failure(code, code === 'CANCELLED' ? 'cancelled' : 'error') };
      }
      if (!response.ok) {
        const upstreamProblem = await classifyRejection(response);
        if (!response.bodyUsed) await response.body?.cancel().catch(() => undefined);
        const denied = response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status);
        const code = response.status === 429 ? 'RATE_LIMITED' : response.status >= 500 ? 'MODEL_UNAVAILABLE' : 'PROVIDER_REJECTED';
        const retry = response.headers.get('retry-after');
        const retryMs = retry === null ? NaN : /^\d{1,9}$/.test(retry) ? Number(retry) * 1_000 : Date.parse(retry) - Date.now();
        return {
          ...providerReceipt(request, profile, denied ? notIncurred : unknown), ...failure(code),
          upstreamStatus: response.status, ...(upstreamProblem ? { upstreamProblem } : {}),
          ...(code === 'RATE_LIMITED' && Number.isSafeInteger(retryMs) ? { retryAfterMs: Math.max(0, retryMs) } : {}),
        };
      }
      try {
        if (onDelta) return await streamMessage(response, request, profile, onDelta);
        const raw = await response.text();
        if (raw.length > maxReplyChars) return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
        const parsed = message.parse(JSON.parse(raw));
        if (parsed.model !== profile.model) return { ...providerReceipt(request, profile, unknown), ...failure('PROVIDER_REJECTED') };
        const text = parsed.content.filter((block) => block.type === 'text').map((block) => textBlock.parse(block).text).join('');
        return complete(request, profile, text, parsed.stop_reason, usageFor(profile, parsed.usage ?? {}));
      } catch {
        const code = signal.aborted ? (signal.reason?.name === 'TimeoutError' ? 'MODEL_TIMEOUT' : 'CANCELLED') : 'INVALID_MODEL_OUTPUT';
        return { ...providerReceipt(request, profile, unknown), ...failure(code, code === 'CANCELLED' ? 'cancelled' : 'error') };
      }
    },
  };
}

type MockScript = {
  text?: string;
  deltas?: readonly string[];
  delayMs?: number;
  stop?: string;
  usage?: InvocationUsage;
  failure?: ProviderFailure['code'];
};

export function createMockModelAdapter(script: (request: ProviderRequest) => MockScript = () => ({
  text: '{"sections":[],"assumptions":[],"unknowns":[]}', usage: { status: 'reported', inputTokens: 4, outputTokens: 4, billedUsdMicros: 0 },
})): ModelAdapter {
  return {
    provider: 'mock',
    async invoke(request, profile, signal, onDelta) {
      signal.throwIfAborted();
      const plan = script(request);
      if (plan.delayMs) await delay(plan.delayMs, undefined, { signal });
      for (const delta of plan.deltas ?? []) {
        signal.throwIfAborted();
        onDelta?.(delta);
      }
      const usage = plan.usage ?? unknown;
      if (plan.failure) return { ...providerReceipt(request, profile, usage), ...failure(plan.failure) };
      return complete(request, profile, plan.text ?? plan.deltas?.join('') ?? '', plan.stop ?? 'end_turn', usage);
    },
  };
}
