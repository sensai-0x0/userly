// The server's live model data flow: one factory decides how Studio's catalogue calls travel
// (direct SDK or Bifrost) and attaches telemetry to every call either way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createCatalogRuntime } from '../server/llm/catalog-runtime.ts';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import type { AdapterFactory } from '../server/llm/adapters.ts';
import type { ObservedAttempt } from '../server/model-gateway.ts';
import { ResearchException } from '../src/workflow/exceptions.ts';

const request = { system: 'Return JSON.', user: 'Synthetic.', maxOutputTokens: 100, task: {} as never, sectionIds: [], includedCorrections: 0 };
const ref = { provider: 'anthropic', model: 'claude-haiku-5-5' };

test('without Bifrost, direct calls need Userly credentials and are still reported to telemetry', async () => {
  const observed: ObservedAttempt[] = [];
  const fake: AdapterFactory = () => ({ name: 'fake', source: 'model', async generate() { return { ok: true }; } });
  const failing: AdapterFactory = () => ({ name: 'fake', source: 'model', async generate() { throw new ResearchException('RATE_LIMITED'); } });
  const none = createCatalogRuntime({ catalog: readLlmCatalog(), environment: {}, transport: undefined, observe: (entry) => { observed.push(entry); }, adapters: { anthropic: fake, openai: fake } });
  assert.equal(none.isAvailable(ref), false, 'no credential, no direct provider');
  const direct = createCatalogRuntime({ catalog: readLlmCatalog(), environment: { ANTHROPIC_API_KEY: 'test' }, transport: undefined, observe: (entry) => { observed.push(entry); }, adapters: { anthropic: fake, openai: fake } });
  await direct.create(ref).generate(request, new AbortController().signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual([observed[0].route, observed[0].status], [{ provider: 'anthropic', model: 'claude-haiku-5-5', profileId: 'catalogue', transport: 'direct' }, 'succeeded']);
  const rejecting = createCatalogRuntime({ catalog: readLlmCatalog(), environment: { ANTHROPIC_API_KEY: 'test' }, transport: undefined, observe: (entry) => { observed.push(entry); }, adapters: { anthropic: failing, openai: failing } });
  await assert.rejects(rejecting.create(ref).generate(request, new AbortController().signal),
    (error: unknown) => error instanceof ResearchException && error.code === 'RATE_LIMITED');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual([observed[1].status, observed[1].failure], ['failed', 'RATE_LIMITED']);
});

test('with the Bifrost transport, catalogue calls go through Bifrost and need no Userly credentials', async () => {
  const calls: string[] = [];
  const doFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push(String(url));
    const body = JSON.parse(String(init?.body));
    return Response.json({ model: body.model, choices: [{ message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  }) as typeof fetch;
  const runtime = createCatalogRuntime({
    catalog: readLlmCatalog(), environment: {}, observe: undefined, fetch: doFetch,
    transport: { kind: 'bifrost', baseUrl: 'http://127.0.0.1:8080', allowedHosts: ['127.0.0.1'], virtualKey: null },
  });
  assert.equal(runtime.isAvailable(ref), true);
  assert.deepEqual(await runtime.create(ref).generate(request, new AbortController().signal), { ok: true });
  assert.deepEqual(calls, ['http://127.0.0.1:8080/v1/chat/completions']);
});
