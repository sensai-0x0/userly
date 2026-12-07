// RF-04: Bifrost as a transport behind the existing model gateway (ADR 0006, RD-03). Userly keeps
// profile, admission, budget and retry ownership; Bifrost owns provider transport and credentials.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { snapshotContext } from '../server/llm-domain.ts';
import { createBifrostModelAdapter } from '../server/llm/bifrost-adapter.ts';
import { LlmConfigError, loadLlmConfiguration } from '../server/llm-config.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { ModelGateway } from '../server/model-gateway.ts';
import type { ProviderRequest } from '../server/llm-provider-contracts.ts';

const pinned = (model: string) => ({
  revision: 1, model, capabilities: ['structured_output', 'streaming'], maxInputTokens: 100_000, maxOutputTokens: 4_000,
  pricing: { inputUsdMicrosPerMillion: 1_000_000, outputUsdMicrosPerMillion: 5_000_000 },
});
const configPath = join(mkdtempSync(join(tmpdir(), 'userly-bifrost-')), 'llm.json');
writeFileSync(configPath, JSON.stringify({ shared: { profiles: {
  fast: pinned('claude-haiku-5-5'), balanced: pinned('claude-sonnet-5-5'), reasoning: pinned('claude-opus-5-5'),
} } }));
const bifrostEnv = {
  APP_ENV: 'staging', LLM_MODE: 'anthropic', LLM_TRANSPORT: 'bifrost', BIFROST_BASE_URL: 'http://127.0.0.1:8080',
  LLM_DAILY_BUDGET_USD: '1', LLM_CONFIG_PATH: configPath,
};

function configured() {
  const config = loadLlmConfiguration(bifrostEnv);
  assert.equal(config.mode, 'anthropic');
  if (config.mode !== 'anthropic' || !config.transport) throw new Error('expected a Bifrost transport');
  return { config, transport: config.transport };
}

type Call = { url: string; init: RequestInit; body: Record<string, any> };
function fakeFetch(reply: (call: Call) => Response) {
  const calls: Call[] = [];
  const doFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {}, body: JSON.parse(String(init?.body ?? '{}')) };
    calls.push(call);
    return reply(call);
  }) as typeof fetch;
  return { calls, doFetch };
}

const completion = (content: string, model: string, finish = 'stop') => Response.json({
  id: 'cmpl-1', model, choices: [{ index: 0, finish_reason: finish, message: { role: 'assistant', content } }],
  usage: { prompt_tokens: 120, completion_tokens: 30 },
});

test('the Bifrost transport needs no provider key in Userly and only an allowlisted base URL', () => {
  const { config, transport } = configured();
  assert.equal(config.apiKey, undefined, 'provider credentials stay with Bifrost');
  assert.deepEqual(transport, { kind: 'bifrost', baseUrl: 'http://127.0.0.1:8080', allowedHosts: ['localhost', '127.0.0.1'], virtualKey: null });
  const refused = (env: Record<string, string>, field: string) => assert.throws(() => loadLlmConfiguration({ ...bifrostEnv, ...env }),
    (error: unknown) => error instanceof LlmConfigError && error.fields.includes(field));
  refused({ BIFROST_BASE_URL: 'http://evil.example.com:8080' }, 'BIFROST_BASE_URL');
  refused({ BIFROST_BASE_URL: 'file:///etc/passwd' }, 'BIFROST_BASE_URL');
  refused({ LLM_MODE: 'mock' }, 'LLM_TRANSPORT');
  refused({ LLM_TRANSPORT: 'carrier-pigeon' }, 'LLM_TRANSPORT');
  const internal = loadLlmConfiguration({ ...bifrostEnv, BIFROST_BASE_URL: 'https://bifrost.internal', BIFROST_ALLOWED_HOSTS: 'bifrost.internal', BIFROST_VIRTUAL_KEY: 'vk-test' });
  assert.equal(internal.mode === 'anthropic' && internal.transport?.virtualKey, 'vk-test');
});

test('trace export stays off unless it is explicitly approved (RD-04)', () => {
  const tracing = { LANGSMITH_TRACING: 'true', LANGSMITH_API_KEY: 'ls-test', LANGSMITH_PROJECT: 'userly-staging' };
  assert.throws(() => loadLlmConfiguration({ ...bifrostEnv, ...tracing }),
    (error: unknown) => error instanceof LlmConfigError && error.fields.includes('USERLY_TRACE_EXPORT_APPROVED'));
  const approved = loadLlmConfiguration({ ...bifrostEnv, ...tracing, USERLY_TRACE_EXPORT_APPROVED: 'true' });
  assert.deepEqual(approved.tracing, { enabled: true, apiKey: 'ls-test', project: 'userly-staging', endpoint: 'https://api.smith.langchain.com', workspaceId: null });
  assert.deepEqual(loadLlmConfiguration(bifrostEnv).tracing, { enabled: false });
});

test('an adapter refuses a base URL outside its allowlist before any request', () => {
  assert.throws(() => createBifrostModelAdapter({ kind: 'bifrost', baseUrl: 'http://evil.example.com', allowedHosts: ['localhost'], virtualKey: null }),
    /BIFROST_HOST_NOT_ALLOWED/);
});


test('requests use the OpenAI-compatible route with a provider-qualified alias and no provider key', async () => {
  const { config, transport } = configured();
  const { calls, doFetch } = fakeFetch((call) => completion('{"ok":true}', call.body.model));
  const adapter = createBifrostModelAdapter({ ...transport, virtualKey: 'vk-1' }, doFetch);
  assert.equal(adapter.provider, 'anthropic');
  assert.equal(adapter.transport, 'bifrost');
  const store = new SqliteInvocationStore(':memory:');
  const gateway = new ModelGateway(config, store, adapter);
  const result = await gateway.invoke(gatewayInput(), new AbortController().signal);
  assert.equal(result.status, 'succeeded', JSON.stringify(result));
  const [call] = calls;
  assert.equal(call.url, 'http://127.0.0.1:8080/v1/chat/completions');
  assert.equal(call.init.redirect, 'error');
  const headers = new Headers(call.init.headers);
  assert.equal(headers.get('x-bf-vk'), 'vk-1');
  assert.equal(headers.get('authorization'), null, 'Userly sends no provider credential');
  assert.equal(call.body.model, 'anthropic/claude-opus-5-5', 'generate_document routes to the reasoning profile');
  assert.deepEqual(call.body.messages.map((message: { role: string }) => message.role), ['system', 'user']);
  assert.equal(call.body.response_format.type, 'json_schema');
  assert.equal(call.body.stream, false);
  store.close();
});

test('upstream failures map onto the gateway failure codes without retry multiplication', async () => {
  const { transport } = configured();
  const cases: Array<[Response, string, Record<string, unknown>]> = [
    [new Response('{}', { status: 429, headers: { 'retry-after': '2' } }), 'RATE_LIMITED', { retryAfterMs: 2000, upstreamStatus: 429 }],
    [new Response('{}', { status: 503 }), 'MODEL_UNAVAILABLE', { upstreamStatus: 503 }],
    [new Response('{}', { status: 401 }), 'PROVIDER_REJECTED', { upstreamProblem: 'authentication' }],
    [completion('{"ok":true}', 'anthropic/claude-haiku-5-5', 'length'), 'INVALID_MODEL_OUTPUT', { finishReason: 'length' }],
    [completion('{"ok":true}', 'anthropic/claude-haiku-5-5', 'content_filter'), 'PROVIDER_REJECTED', { finishReason: 'refusal' }],
    [completion('{"ok":true}', 'anthropic/some-other-model'), 'PROVIDER_REJECTED', {}],
    [completion('not json', 'anthropic/claude-haiku-5-5'), 'INVALID_MODEL_OUTPUT', {}],
  ];
  for (const [response, code, extra] of cases) {
    const { calls, doFetch } = fakeFetch(() => response);
    const result = await createBifrostModelAdapter(transport, doFetch).invoke(providerRequest(), profile(), new AbortController().signal);
    assert.equal(result.status, 'failed');
    assert.equal(result.status === 'failed' && result.code, code, JSON.stringify(result));
    for (const [key, value] of Object.entries(extra)) assert.equal((result as Record<string, unknown>)[key], value, key);
    assert.equal(calls.length, 1, 'the adapter never retries; the gateway owns retry');
  }
});

test('a streaming caller receives the complete validated text once (non-streaming fallback)', async () => {
  const { transport } = configured();
  const { doFetch } = fakeFetch(() => completion('{"ok":true}', 'anthropic/claude-haiku-5-5'));
  const deltas: string[] = [];
  const result = await createBifrostModelAdapter(transport, doFetch).invoke(providerRequest(), profile(), new AbortController().signal, (text) => deltas.push(text));
  assert.equal(result.status, 'succeeded');
  assert.deepEqual(deltas, ['{"ok":true}']);
});

test('the gateway reports the actual route in telemetry for every attempt', async () => {
  const { config, transport } = configured();
  const { doFetch } = fakeFetch((call) => completion('{"ok":true}', call.body.model));
  const store = new SqliteInvocationStore(':memory:');
  const observed: unknown[] = [];
  const gateway = new ModelGateway(config, store, createBifrostModelAdapter(transport, doFetch), { observe: (entry) => { observed.push(entry); } });
  await gateway.invoke(gatewayInput(), new AbortController().signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(observed.length, 1);
  assert.deepEqual((observed[0] as { route: unknown }).route, { provider: 'anthropic', model: 'claude-opus-5-5', profileId: 'reasoning', transport: 'bifrost' });
  store.close();
});

// Builders matching the gateway tests' shapes.
function profile() {
  const { config } = configured();
  if (config.mode !== 'anthropic') throw new Error('unreachable');
  return config.profiles.fast;
}

const scope = { tenantId: 'local', projectId: 'fixture' };

function gatewayInput() {
  const now = Date.now();
  const snapshot = snapshotContext({ scope, projectRevision: 1, inputRevisions: {}, evidence: [] });
  return {
    task: {
      scope, actor: { id: 'author', role: 'author' as const },
      owner: { kind: 'stage_run' as const, id: 'run_bifrost01', stage: 'ideation' as const },
      taskId: randomUUID(), kind: 'generate_document' as const, idempotencyKey: 'bifrost-' + randomUUID(), contextDigest: snapshot.digest,
      prompt: { id: 'studio', revision: 1 }, outputSchema: { id: 'sections', revision: 1 },
      createdAt: new Date(now).toISOString(), deadline: new Date(now + 10_000).toISOString(),
    },
    snapshot, system: 'Prepare a synthetic fixture draft.', input: 'Safe fixture.',
    dataClass: 'synthetic' as const, maxOutputTokens: 100,
    output: { kind: 'json' as const, schema: { type: 'object', additionalProperties: false } },
  };
}

function providerRequest(): ProviderRequest {
  const input = gatewayInput();
  return {
    version: 'llm-provider-1', attemptId: randomUUID(), traceId: randomUUID(), system: input.system, input: input.input,
    dataClass: 'synthetic', maxOutputTokens: 100, output: input.output,
    task: { ...input.task, inputDigest: 'a'.repeat(64), profile: { id: 'fast', revision: 1 } } as unknown as ProviderRequest['task'],
  };
}
