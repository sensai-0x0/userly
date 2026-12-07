// Bifrost transport for the existing model gateway (RF-04, ADR 0006, RD-03). It implements the same
// single-attempt ModelAdapter contract as the direct Anthropic adapter: the gateway keeps profile,
// admission, budget, timing and the only retry loop. Bifrost owns provider transport and provider
// credentials, so Userly sends at most a Bifrost virtual key. The base URL must be allowlisted.
import type { BifrostTransport } from '../llm-config.ts';
import { complete, failure, maxReplyChars, notIncurred, unknown, usageFor } from '../llm-adapters.ts';
import { providerReceipt, type ModelAdapter, type ProviderFailure, type ProviderRequest } from '../llm-provider-contracts.ts';
import type { ModelProfile } from '../llm-domain.ts';

interface Completion {
  readonly model?: unknown;
  readonly choices?: ReadonlyArray<{ readonly finish_reason?: unknown; readonly message?: { readonly content?: unknown } }>;
  readonly usage?: { readonly prompt_tokens?: unknown; readonly completion_tokens?: unknown };
}

const finishReasons: Record<string, string> = { stop: 'end_turn', length: 'max_tokens', content_filter: 'refusal' };

const alias = (profile: ModelProfile) => `${profile.provider}/${profile.model}`;

export function assertAllowed(transport: BifrostTransport): URL {
  const url = new URL(transport.baseUrl);
  if (!transport.allowedHosts.includes(url.hostname) || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('BIFROST_HOST_NOT_ALLOWED: the Bifrost base URL is not on the allowlist.');
  }
  return url;
}

function body(request: ProviderRequest, profile: ModelProfile) {
  return {
    model: alias(profile),
    max_tokens: request.maxOutputTokens,
    stream: false,
    messages: [{ role: 'system', content: request.system }, { role: 'user', content: request.input }],
    ...(request.output.kind === 'json'
      ? { response_format: { type: 'json_schema', json_schema: { name: 'output', strict: true, schema: request.output.schema } } }
      : {}),
  };
}

function rejection(request: ProviderRequest, profile: ModelProfile, response: Response) {
  const denied = response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status);
  const code = response.status === 429 ? 'RATE_LIMITED' : response.status >= 500 ? 'MODEL_UNAVAILABLE' : 'PROVIDER_REJECTED';
  const retry = response.headers.get('retry-after');
  const retryMs = retry !== null && /^\d{1,9}$/.test(retry) ? Number(retry) * 1_000 : NaN;
  const upstreamProblem: ProviderFailure['upstreamProblem'] = response.status === 401 || response.status === 403 ? 'authentication'
    : response.status === 404 ? 'model' : response.status === 400 ? 'invalid_request' : undefined;
  return {
    ...providerReceipt(request, profile, denied ? notIncurred : unknown), ...failure(code as 'RATE_LIMITED'),
    upstreamStatus: response.status, ...(upstreamProblem ? { upstreamProblem } : {}),
    ...(code === 'RATE_LIMITED' && Number.isSafeInteger(retryMs) ? { retryAfterMs: retryMs } : {}),
  } as const;
}

function readCompletion(request: ProviderRequest, profile: ModelProfile, parsed: Completion) {
  if (parsed.model !== alias(profile) && parsed.model !== profile.model) {
    return { ...providerReceipt(request, profile, unknown), ...failure('PROVIDER_REJECTED') };
  }
  const choice = parsed.choices?.[0];
  const text = typeof choice?.message?.content === 'string' ? choice.message.content : '';
  const stop = typeof choice?.finish_reason === 'string' ? finishReasons[choice.finish_reason] ?? null : null;
  const counters = {
    input_tokens: typeof parsed.usage?.prompt_tokens === 'number' ? parsed.usage.prompt_tokens : undefined,
    output_tokens: typeof parsed.usage?.completion_tokens === 'number' ? parsed.usage.completion_tokens : undefined,
  };
  return complete(request, profile, text, stop, usageFor(profile, counters));
}

export function createBifrostModelAdapter(transport: BifrostTransport, doFetch: typeof fetch = fetch): ModelAdapter {
  const endpoint = new URL('v1/chat/completions', assertAllowed(transport).href.replace(/\/?$/, '/')).href;
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(transport.virtualKey ? { 'x-bf-vk': transport.virtualKey } : {}) };
  return {
    provider: 'anthropic',
    transport: 'bifrost',
    async invoke(request, profile, signal, onDelta) {
      let response: Response;
      try {
        response = await doFetch(endpoint, { method: 'POST', headers, redirect: 'error', signal, body: JSON.stringify(body(request, profile)) });
      } catch {
        const code = signal.aborted ? (signal.reason?.name === 'TimeoutError' ? 'MODEL_TIMEOUT' : 'CANCELLED') : 'MODEL_UNAVAILABLE';
        return { ...providerReceipt(request, profile, unknown), ...failure(code, code === 'CANCELLED' ? 'cancelled' : 'error') };
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        return rejection(request, profile, response);
      }
      try {
        const raw = await response.text();
        if (raw.length > maxReplyChars) return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
        const result = readCompletion(request, profile, JSON.parse(raw) as Completion);
        // Non-streaming transport: a streaming caller receives the complete validated text once.
        if (onDelta && result.status === 'succeeded') onDelta(typeof result.output === 'string' ? result.output : JSON.stringify(result.output));
        return result;
      } catch {
        return { ...providerReceipt(request, profile, unknown), ...failure('INVALID_MODEL_OUTPUT') };
      }
    },
  };
}
