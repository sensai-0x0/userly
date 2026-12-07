// Bifrost in the live data flow: Studio runs resolve their selected model through the catalogue
// runtime, and with LLM_TRANSPORT=bifrost every catalogue provider is reached through Bifrost's
// OpenAI-compatible endpoint as `provider/model`. Bifrost holds provider credentials; each call is
// reported to telemetry with its actual route, metadata only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createBifrostCatalogAdapters } from '../server/llm/bifrost-catalog.ts';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import { createModelRuntime } from '../server/model-provider.ts';
import type { ObservedAttempt } from '../server/model-gateway.ts';
import { ResearchException } from '../src/workflow/exceptions.ts';

const transport = { kind: 'bifrost' as const, baseUrl: 'http://127.0.0.1:8080', allowedHosts: ['127.0.0.1'], virtualKey: 'vk-test' };
const request = { system: 'Return JSON.', user: 'Synthetic fixture input.', maxOutputTokens: 200, task: {} as never, sectionIds: [], includedCorrections: 0 };

function bifrost(reply: (body: Record<string, any>) => Response) {
  const calls: Array<{ url: string; init: RequestInit; body: Record<string, any> }> = [];
  const doFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    calls.push({ url: String(url), init: init ?? {}, body });
    return reply(body);
  }) as typeof fetch;
  return { calls, doFetch };
}
const completion = (content: string, model: string) => Response.json({
  model, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }], usage: { prompt_tokens: 50, completion_tokens: 9 },
});

function runtime(reply: (body: Record<string, any>) => Response, observed: ObservedAttempt[] = []) {
  const fake = bifrost(reply);
  const adapters = createBifrostCatalogAdapters(transport, { fetch: fake.doFetch, observe: (entry) => { observed.push(entry); } });
  // No vendor credentials in Userly: Bifrost holds them.
  const models = createModelRuntime(readLlmCatalog(), {}, adapters, { credentialsHeldBy: 'bifrost' });
  return { ...fake, models, observed };
}

test('with Bifrost every catalogue provider is available without vendor credentials in Userly', () => {
  const { models } = runtime(() => completion('{}', 'x'));
  assert.deepEqual(models.status.map((provider) => provider.available), models.status.map(() => true));
});

test('a Studio generation reaches Bifrost as provider/model with the virtual key and no provider credential', async () => {
  const h = runtime((body) => completion('{"sections":[]}', body.model));
  const provider = h.models.create({ provider: 'anthropic', model: 'claude-haiku-5-5' });
  assert.deepEqual(await provider.generate(request, new AbortController().signal), { sections: [] });
  const [call] = h.calls;
  assert.equal(call.url, 'http://127.0.0.1:8080/v1/chat/completions');
  assert.equal(call.body.model, 'anthropic/claude-haiku-5-5');
  assert.deepEqual(call.body.messages.map((message: { role: string }) => message.role), ['system', 'user']);
  assert.equal(call.body.max_tokens, 200);
  const headers = new Headers(call.init.headers);
  assert.equal(headers.get('x-bf-vk'), 'vk-test');
  assert.equal(headers.get('authorization'), null);
  assert.equal(call.init.redirect, 'error');
  const openai = h.models.create({ provider: 'openai', model: h.models.catalog.models.find((model) => model.provider === 'openai')!.id });
  await openai.generate(request, new AbortController().signal);
  assert.match(h.calls[1].body.model, /^openai\//, 'the same gateway routes other providers');
});

test('every call is reported with its actual route and outcome, never its content', async () => {
  const observed: ObservedAttempt[] = [];
  const h = runtime((body) => completion('{"ok":true}', body.model), observed);
  await h.models.create({ provider: 'anthropic', model: 'claude-haiku-5-5' }).generate(request, new AbortController().signal);
  assert.equal(observed.length, 1);
  assert.deepEqual(observed[0].route, { provider: 'anthropic', model: 'claude-haiku-5-5', profileId: 'catalogue', transport: 'bifrost' });
  assert.equal(observed[0].status, 'succeeded');
  assert.equal(observed[0].usageStatus, 'reported');
  assert.equal(observed[0].taskKind, 'catalogue_call');
  assert.equal(JSON.stringify(observed).includes('Synthetic fixture input'), false);
});

test('Bifrost failures map onto the exception catalogue and are reported as failed attempts', async () => {
  const cases: Array<[Response, string]> = [
    [new Response('{}', { status: 429 }), 'RATE_LIMITED'],
    [new Response('{}', { status: 401 }), 'MODEL_UNAVAILABLE'],
    [new Response('{}', { status: 503 }), 'MODEL_UNAVAILABLE'],
    [completion('no json here', 'anthropic/claude-haiku-5-5'), 'INVALID_MODEL_OUTPUT'],
  ];
  for (const [response, code] of cases) {
    const observed: ObservedAttempt[] = [];
    const h = runtime(() => response, observed);
    await assert.rejects(h.models.create({ provider: 'anthropic', model: 'claude-haiku-5-5' }).generate(request, new AbortController().signal),
      (error: unknown) => error instanceof ResearchException && error.code === code, code);
    assert.equal(observed[0]?.status, 'failed', code);
  }
});

test('a cancelled call reports CANCELLED', async () => {
  const h = runtime(() => { throw new DOMException('aborted', 'AbortError'); });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(h.models.create({ provider: 'anthropic', model: 'claude-haiku-5-5' }).generate(request, controller.signal),
    (error: unknown) => error instanceof ResearchException && error.code === 'CANCELLED');
});
