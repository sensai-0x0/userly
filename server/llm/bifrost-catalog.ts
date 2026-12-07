// Bifrost as the transport for the catalogue runtime: the live Studio data flow (ADR 0009). Each
// Studio run resolves its selected catalogue model; with LLM_TRANSPORT=bifrost the call goes to
// Bifrost's OpenAI-compatible endpoint as `provider/model`, so one gateway routes every provider and
// holds their credentials. The executor keeps its single retry loop and validates the document, so
// this adapter never retries. Each call is reported to telemetry (ADR 0010) as metadata only.
import { randomUUID } from 'node:crypto';
import { ResearchException, type ExceptionCode } from '../../src/workflow/exceptions.ts';
import { parseJsonReply, type GenerationProvider } from '../generation.ts';
import type { BifrostTransport } from '../llm-config.ts';
import { catalogueCallKind, type ObservedAttempt } from '../model-gateway.ts';
import type { AdapterContext, AdapterFactory } from './adapters.ts';
import { assertAllowed } from './bifrost-adapter.ts';

export interface BifrostCatalogOptions {
  readonly fetch?: typeof fetch;
  readonly observe?: (attempt: ObservedAttempt) => void | Promise<void>;
  readonly now?: () => number;
}

interface Completion {
  readonly choices?: ReadonlyArray<{ readonly message?: { readonly content?: unknown } }>;
  readonly usage?: { readonly prompt_tokens?: unknown; readonly completion_tokens?: unknown };
}

function failureFor(status: number): ExceptionCode {
  if (status === 429) return 'RATE_LIMITED';
  if (status === 408 || status === 504) return 'MODEL_TIMEOUT';
  return 'MODEL_UNAVAILABLE';
}

function bifrostProvider(endpoint: string, headers: Record<string, string>, context: AdapterContext, options: BifrostCatalogOptions): GenerationProvider {
  const { provider, model, timeoutMs } = context;
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const report = (started: number, status: ObservedAttempt['status'], failure: ExceptionCode | null, usageReported: boolean) => {
    const observe = options.observe;
    if (!observe) return;
    const attempt: ObservedAttempt = {
      taskId: randomUUID(), attemptId: randomUUID(), traceId: randomUUID(), runId: 'catalogue', taskKind: catalogueCallKind, status,
      durationMs: Math.max(0, now() - started), usageStatus: usageReported ? 'reported' : 'unknown', failure,
      route: { provider: provider.id, model: model.id, profileId: 'catalogue', transport: 'bifrost' },
    };
    void Promise.resolve().then(() => observe(attempt)).catch(() => undefined);
  };

  return {
    name: provider.label + ' · ' + model.label,
    source: 'model',
    async generate(request, signal) {
      const started = now();
      let response: Response;
      try {
        response = await doFetch(endpoint, {
          method: 'POST', headers, redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
          body: JSON.stringify({
            model: `${provider.id}/${model.id}`, max_tokens: Math.max(1, Math.min(request.maxOutputTokens, model.maxOutputTokens)),
            stream: false, messages: [{ role: 'system', content: request.system }, { role: 'user', content: request.user }],
          }),
        });
      } catch {
        const code: ExceptionCode = signal.aborted ? 'CANCELLED' : 'MODEL_UNAVAILABLE';
        report(started, code === 'CANCELLED' ? 'cancelled' : 'failed', code, false);
        throw new ResearchException(code);
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        const code = failureFor(response.status);
        report(started, 'failed', code, false);
        throw new ResearchException(code);
      }
      let parsed: Completion;
      try {
        parsed = (await response.json()) as Completion;
      } catch {
        report(started, 'failed', 'INVALID_MODEL_OUTPUT', false);
        throw new ResearchException('INVALID_MODEL_OUTPUT', 'The gateway reply was not JSON.');
      }
      const usageReported = typeof parsed.usage?.prompt_tokens === 'number' && typeof parsed.usage?.completion_tokens === 'number';
      const content = parsed.choices?.[0]?.message?.content;
      try {
        const value = parseJsonReply(typeof content === 'string' ? content : '');
        report(started, 'succeeded', null, usageReported);
        return value;
      } catch (error) {
        report(started, 'failed', 'INVALID_MODEL_OUTPUT', usageReported);
        throw error;
      }
    },
  };
}

/** Adapter factories for every catalogue adapter name, all routed through the same Bifrost. */
export function createBifrostCatalogAdapters(transport: BifrostTransport, options: BifrostCatalogOptions = {}): Readonly<Record<string, AdapterFactory>> {
  const base = assertAllowed(transport);
  const endpoint = new URL('v1/chat/completions', base.href.replace(/\/?$/, '/')).href;
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(transport.virtualKey ? { 'x-bf-vk': transport.virtualKey } : {}) };
  const factory: AdapterFactory = (context) => bifrostProvider(endpoint, headers, context, options);
  return { anthropic: factory, openai: factory };
}
