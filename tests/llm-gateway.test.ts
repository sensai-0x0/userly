import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { createAnthropicModelAdapter, createMockModelAdapter } from '../server/llm-adapters.ts';
import { loadLlmConfiguration } from '../server/llm-config.ts';
import { snapshotContext, type InvocationTask } from '../server/llm-domain.ts';
import { priceUsage, providerReceipt, type ModelAdapter } from '../server/llm-provider-contracts.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { ModelGateway } from '../server/model-provider.ts';

const scope = { tenantId: 'local', projectId: 'fixture' };
const mockConfig = loadLlmConfiguration({ APP_ENV: 'test', LLM_MAX_RETRIES: '2' });
if (mockConfig.mode !== 'mock') throw new Error('Mock configuration required.');
const mockProfiles = mockConfig.profiles;

function input(now: number, kind: InvocationTask['kind'] = 'generate_document') {
  const snapshot = snapshotContext({ scope, projectRevision: 1, inputRevisions: {}, evidence: [] });
  return {
    task: {
      scope, actor: { id: 'author', role: 'author' as const },
      owner: { kind: 'stage_run' as const, id: 'run_fixture01', stage: 'ideation' as const },
      taskId: randomUUID(), kind, idempotencyKey: 'first', contextDigest: snapshot.digest,
      prompt: { id: 'studio', revision: 1 }, outputSchema: { id: 'sections', revision: 1 },
      createdAt: new Date(now).toISOString(), deadline: new Date(now + 10_000).toISOString(),
    },
    snapshot, system: 'Prepare a synthetic fixture draft.', input: 'Safe fixture.',
    dataClass: 'synthetic' as const, maxOutputTokens: 100,
    output: { kind: 'json' as const, schema: { type: 'object', additionalProperties: false } },
  };
}

function liveFixture(dailyUsdMicros = 100_000) {
  const profile = (id: keyof typeof mockProfiles) => ({
    ...mockProfiles[id], provider: 'anthropic' as const, model: 'pinned-fixture-' + id,
    pricing: { inputUsdMicrosPerMillion: 1_000_000, outputUsdMicrosPerMillion: 5_000_000 },
  });
  return {
    ...mockConfig, mode: 'anthropic' as const, apiKey: 'synthetic-provider-key', transport: undefined,
    limits: { dailyUsdMicros, maxConcurrentRequests: 2 },
    profiles: { fast: profile('fast'), balanced: profile('balanced'), reasoning: profile('reasoning') },
  };
}

test('gateway routes a task to its profile and normalises only validated Anthropic response text and usage', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    const config = liveFixture();
    let sent = 0;
    const adapter = createAnthropicModelAdapter(config.apiKey, async (url, init) => {
      sent += 1;
      assert.equal(url, 'https://api.anthropic.com/v1/messages');
      assert.equal(init?.redirect, 'error');
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('authorization'), 'Bearer synthetic-provider-key');
      assert.equal(headers.get('anthropic-version'), '2026-10-21');
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'pinned-fixture-reasoning');
      assert.equal(body.output_config.format.type, 'json_schema');
      assert.equal(Object.hasOwn(body, 'fallbacks'), false);
      assert.equal(Object.hasOwn(body, 'tools'), false);
      return Response.json({
        model: 'pinned-fixture-reasoning',
        content: [{ type: 'thinking', thinking: 'PRIVATE' }, { type: 'text', text: '{"draft":"valid"}' }],
        stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 2 },
      });
    });
    const gateway = new ModelGateway(config, store, adapter, { now: () => now });
    const request = input(now);
    const result = await gateway.invoke(request, new AbortController().signal);
    assert(result.status === 'succeeded');
    assert.deepEqual(result.output, { draft: 'valid' });
    assert.deepEqual(result.usage, { status: 'reported', inputTokens: 10, outputTokens: 2, billedUsdMicros: 20 });
    assert.equal(store.listAttempts(scope, request.task.taskId)[0].status, 'succeeded');
    await assert.rejects(gateway.invoke(request, new AbortController().signal), { code: 'TASK_ALREADY_COMPLETED' });
    await assert.rejects(gateway.invoke({ ...request, input: 'Different content.' }, new AbortController().signal), { code: 'IDEMPOTENCY_CONFLICT' });
    assert.equal(sent, 1);
  } finally {
    store.close();
  }
});

test('Anthropic stream handling joins fragmented frames and excludes private reasoning', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    const config = liveFixture();
    const adapter = createAnthropicModelAdapter(config.apiKey, async () => {
      const frame = (data: unknown) => 'data: ' + JSON.stringify(data) + '\r\n\r\n';
      const raw = [
        frame({ type: 'message_start', message: { model: 'pinned-fixture-balanced', usage: { input_tokens: 8 } } }),
        frame({ type: 'content_block_delta', delta: { type: 'thinking_delta', text: 'PRIVATE' } }),
        frame({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'first ' } }),
        frame({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'part' } }),
        frame({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 2 } }),
        frame({ type: 'message_stop' }),
      ].join('');
      const encoded = new TextEncoder().encode(raw);
      return new Response(new ReadableStream({ start(controller) {
        for (let index = 0; index < encoded.length; index += 7) controller.enqueue(encoded.slice(index, index + 7));
        controller.close();
      } }), { headers: { 'content-type': 'text/event-stream' } });
    });
    const request = { ...input(now, 'regenerate_section'), output: { kind: 'text' as const } };
    const gateway = new ModelGateway(config, store, adapter, { now: () => now });
    const deltas: string[] = [];
    const result = await gateway.invoke(request, new AbortController().signal, (text) => deltas.push(text));
    assert(result.status === 'succeeded');
    assert.equal(result.output, 'first part');
    assert.deepEqual(deltas, ['first ', 'part']);
    assert.equal(result.usage.status === 'reported' && result.usage.billedUsdMicros, 18);
  } finally {
    store.close();
  }
});

test('the mock covers malformed output, definitive rate limits and a partially streamed failure', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    let called = 0;
    const adapter = createMockModelAdapter(() => ++called === 1
      ? { failure: 'RATE_LIMITED', usage: { status: 'not_incurred' } }
      : { deltas: ['{'], failure: 'RATE_LIMITED', usage: { status: 'unknown' } });
    const gateway = new ModelGateway(mockConfig, store, adapter, { now: () => now, random: () => 0 });
    const request = input(now);
    const deltas: string[] = [];
    const result = await gateway.invoke(request, new AbortController().signal, (text) => deltas.push(text));
    assert.equal(result.status, 'failed');
    assert.equal(called, 2);
    assert.deepEqual(deltas, ['{']);
    assert.deepEqual(store.listAttempts(scope, request.task.taskId).map((attempt) => attempt.status), ['failed', 'failed']);

    const malformed = new ModelGateway(mockConfig, store, createMockModelAdapter(() => ({ text: 'not JSON' })), { now: () => now });
    const second = input(now);
    second.task.idempotencyKey = 'malformed';
    assert.match(JSON.stringify(await malformed.invoke(second, new AbortController().signal)), /INVALID_MODEL_OUTPUT/);
  } finally {
    store.close();
  }
});

test('cancellation and deadlines bound attempts without replaying late provider output', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    const config = { ...mockConfig, profiles: { ...mockProfiles, reasoning: { ...mockProfiles.reasoning, timeoutMs: 15 } } };
    const forwarded: AbortSignal[] = [];
    const adapter: ModelAdapter = {
      provider: 'mock',
      async invoke(request, profile, signal, delta) {
        forwarded.push(signal);
        await delay(40);
        delta?.('late');
        return { ...providerReceipt(request, profile, { status: 'unknown' }), status: 'succeeded' as const, finishReason: 'stop' as const, evidence: [], output: {} };
      },
    };
    const gateway = new ModelGateway(config, store, adapter, { now: () => now });
    const request = input(now);
    const texts: string[] = [];
    const output = await gateway.invoke(request, new AbortController().signal, (text) => texts.push(text));
    assert(output.status === 'failed' && output.code === 'MODEL_TIMEOUT');
    assert.equal(forwarded[0]?.aborted, true);

    const second = input(now);
    second.task.idempotencyKey = 'cancelled';
    const signal = new AbortController();
    const pending = gateway.invoke(second, signal.signal, (text) => texts.push(text));
    signal.abort();
    const cancelled = await pending;
    assert(cancelled.status === 'failed' && cancelled.code === 'CANCELLED');
    assert.equal(store.listAttempts(scope, second.task.taskId)[0].status, 'cancelled');
    await delay(45);
    assert.deepEqual(texts, []);
  } finally {
    store.close();
  }
});

test('budget, scope, data and capability denials occur before an upstream request', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    let count = 0;
    const config = liveFixture(1);
    const adapter = createAnthropicModelAdapter(config.apiKey, async () => { count += 1; return Response.json({}); });
    const limited = new ModelGateway(config, store, adapter, { now: () => now });
    const signal = new AbortController().signal;
    const request = input(now);
    await assert.rejects(limited.invoke(request, signal), { code: 'BUDGET_EXHAUSTED' });
    await assert.rejects(limited.invoke({ ...request, dataClass: 'approved_summary' }, signal), { code: 'DATA_POLICY_DENIED' });
    await assert.rejects(limited.invoke({ ...request, maxOutputTokens: 99_999 }, signal), { code: 'UNSUPPORTED_CAPABILITY' });
    await assert.rejects(limited.invoke({ ...request, task: { ...request.task, scope: { ...scope, tenantId: 'wrong' } } }, signal),
      { code: 'DATA_POLICY_DENIED' });
    assert.equal(count, 0);
    assert.equal(priceUsage(config.profiles.reasoning, 10, 2), 20);
  } finally {
    store.close();
  }
});

test('Anthropic HTTP 429 preserves retry metadata and model mismatches fail without a retry', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    const config = liveFixture();
    let calls = 0;
    const adapter = createAnthropicModelAdapter(config.apiKey, async () => {
      if (++calls === 1) return new Response(null, { status: 429, headers: { 'retry-after': '0' } });
      return Response.json({
        model: 'different-provider-model', content: [{ type: 'text', text: '{"draft":"unstable"}' }],
        stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 2 },
      });
    });
    const gateway = new ModelGateway(config, store, adapter, { now: () => now, random: () => 0 });
    const request = input(now);
    const outcome = await gateway.invoke(request, new AbortController().signal);
    assert(outcome.status === 'failed' && outcome.code === 'PROVIDER_REJECTED');
    assert.deepEqual(store.listAttempts(scope, request.task.taskId).map((attempt) =>
      attempt.status === 'reserved' ? attempt.status : attempt.usage.status), ['not_incurred', 'unknown']);
    assert.equal(calls, 2);
  } finally {
    store.close();
  }
});

test('provider diagnostics classify billing failures without retaining upstream messages', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  try {
    const config = liveFixture();
    let attempts = 0;
    const adapter = createAnthropicModelAdapter(config.apiKey, async () => {
      attempts += 1;
      return Response.json({ error: { type: 'invalid_request_error', message: 'The credit balance is too low. SENTINEL' } }, { status: 400 });
    });
    const result = await new ModelGateway(config, store, adapter, { now: () => now }).invoke(input(now), new AbortController().signal);
    assert(result.status === 'failed');
    assert.equal(result.upstreamStatus, 400);
    assert.equal(result.upstreamProblem, 'billing');
    assert.doesNotMatch(JSON.stringify(result), /SENTINEL/);
    assert.equal(attempts, 1);
  } finally {
    store.close();
  }
});

test('gateway rejects invented, stale and repeated evidence references before returning output', async () => {
  const now = Date.now();
  const store = new SqliteInvocationStore(':memory:');
  const reviewed = { kind: 'reviewed_readout' as const, id: 'readout-1', digest: 'a'.repeat(64) };
  try {
    const missing = { ...reviewed, id: 'readout-2' };
    for (const [index, evidence] of [
      [reviewed], [missing], [{ ...reviewed, digest: 'b'.repeat(64) }], [reviewed, reviewed],
    ].entries()) {
      const snapshot = snapshotContext({ scope, projectRevision: 1, inputRevisions: {}, evidence: [reviewed] });
      const adapter: ModelAdapter = {
        provider: 'mock',
        async invoke(request, profile) {
          if (index === 1) snapshot.evidence.push(missing);
          return {
            ...providerReceipt(request, profile, { status: 'reported', inputTokens: 3, outputTokens: 2, billedUsdMicros: 0 }),
            status: 'succeeded', finishReason: 'stop', evidence, output: { draft: 'Synthetic proposal.' },
          };
        },
      };
      const request = input(now);
      const result = await new ModelGateway(mockConfig, store, adapter, { now: () => now }).invoke({
        ...request, snapshot, task: { ...request.task, contextDigest: snapshot.digest, idempotencyKey: 'evidence-' + index },
      }, new AbortController().signal);
      if (index === 0) {
        assert.equal(result.status, 'succeeded');
      } else {
        assert.ok(result.status === 'failed');
        assert.equal(result.code, 'INVALID_MODEL_OUTPUT');
        assert.equal(result.usage.status, 'reported');
      }
    }
  } finally {
    store.close();
  }
});

test('Phase 10: an unavailable trace observer leaves a consistent gateway result and a safe receipt', async () => {
  const store = new SqliteInvocationStore(':memory:');
  const observerSamples: unknown[] = [];
  const now = Date.now();
  try {
    const gateway = new ModelGateway(mockConfig, store, createMockModelAdapter(() => ({
      text: '{"draft":"fixture-output-canary"}', usage: { status: 'not_incurred' },
    })), {
      now: () => now,
      observe: async (entry) => {
        observerSamples.push(entry);
        throw new Error('fixture-observer-private-canary');
      },
    });
    const result = await gateway.invoke({ ...input(now), input: 'fixture-input-canary' }, new AbortController().signal);
    assert.equal(result.status, 'succeeded');
    await delay(0);
    assert.deepEqual(observerSamples, [{
      runId: result.runId, taskId: result.taskId, taskKind: 'generate_document', attemptId: result.attemptId, traceId: result.traceId,
      durationMs: 0, status: 'succeeded', usageStatus: 'not_incurred', failure: null,
      route: { provider: 'mock', model: result.model, profileId: 'reasoning', transport: 'mock' },
    }]);
    const [attempt] = store.listAttempts(scope, result.taskId);
    assert.equal(attempt.traceId, result.traceId);
    assert.equal(attempt.status, 'succeeded');
    assert.doesNotMatch(JSON.stringify(observerSamples), /canary/);
  } finally {
    store.close();
  }
});
