// RF-04: trace export. Metadata only (route, status, timing, usage status); never prompts, inputs,
// outputs or credentials. Off unless approved (RD-04); never able to fail a model call.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTraceExporter, traceRecord } from '../server/llm/tracing.ts';
import type { ObservedAttempt } from '../server/model-gateway.ts';

const attempt = {
  taskId: '11111111-1111-4111-8111-111111111111', attemptId: '22222222-2222-4222-8222-222222222222',
  traceId: '33333333-3333-4333-8333-333333333333', status: 'succeeded', durationMs: 840, usageStatus: 'reported', failure: null,
  runId: 'run_fixture01', taskKind: 'interview_turn',
  route: { provider: 'anthropic', model: 'claude-opus-5-5', profileId: 'reasoning', transport: 'bifrost' },
} satisfies ObservedAttempt;

const enabled = { enabled: true as const, apiKey: 'ls-secret-key', project: 'userly-staging' };

function capture(reply: () => Promise<Response> = async () => new Response(null, { status: 202 })) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const doFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return reply();
  }) as typeof fetch;
  return { calls, doFetch };
}

test('a trace record keeps only allowlisted metadata, whatever else the observer receives', () => {
  const record = traceRecord({ ...attempt, prompt: 'secret prompt', output: 'secret output' } as unknown as ObservedAttempt);
  assert.deepEqual(Object.keys(record).sort(),
    ['attemptId', 'durationMs', 'failure', 'route', 'runId', 'status', 'taskId', 'taskKind', 'traceId', 'usageStatus']);
  assert.equal(JSON.stringify(record).includes('secret'), false);
});

test('export is off when tracing is not enabled', () => {
  assert.equal(createTraceExporter({ enabled: false }), null);
});

test('an approved exporter posts metadata-only runs with the route and no content', async () => {
  const { calls, doFetch } = capture();
  const exporter = createTraceExporter(enabled, { fetch: doFetch });
  assert.ok(exporter);
  await exporter({ ...attempt, prompt: 'never exported' } as unknown as ObservedAttempt);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.smith.langchain.com/runs');
  assert.equal(new Headers(calls[0].init.headers).get('x-api-key'), 'ls-secret-key');
  const body = JSON.parse(String(calls[0].init.body));
  assert.equal(body.session_name, 'userly-staging');
  assert.deepEqual(body.extra.metadata.route, attempt.route);
  assert.deepEqual([body.inputs, body.outputs], [{}, {}]);
  assert.equal(String(calls[0].init.body).includes('never exported'), false);
});

test('each attempt is its own timed root run, named by task kind, so retries never collide', async () => {
  const { calls, doFetch } = capture();
  const exporter = createTraceExporter(enabled, { fetch: doFetch });
  assert.ok(exporter);
  const before = Date.now();
  await exporter(attempt);
  await exporter({ ...attempt, attemptId: '44444444-4444-4444-8444-444444444444', status: 'failed', failure: 'RATE_LIMITED' });
  const [first, retry] = calls.map(({ init }) => JSON.parse(String(init.body)));
  assert.equal(first.id, attempt.attemptId, 'the run id is the attempt, not the task-wide trace id');
  assert.equal(first.trace_id, attempt.attemptId);
  assert.match(first.dotted_order, new RegExp('^\\d{8}T\\d{12}Z' + attempt.attemptId + '$'), 'the SDK dotted_order format');
  assert.equal(first.name, 'userly.interview_turn');
  assert.deepEqual(first.tags, ['interview_turn', 'reasoning', 'bifrost']);
  assert.equal(Date.parse(first.end_time) - Date.parse(first.start_time), attempt.durationMs);
  assert.ok(Date.parse(first.end_time) >= before);
  assert.equal(first.error, undefined);
  assert.equal(first.extra.metadata.traceId, attempt.traceId, 'the gateway trace id stays as linking metadata');
  assert.notEqual(retry.id, first.id);
  assert.equal(retry.error, 'RATE_LIMITED');
});

test('export failures are swallowed so a trace outage cannot fail a model call', async () => {
  const { doFetch } = capture(async () => { throw new Error('network down'); });
  const exporter = createTraceExporter(enabled, { fetch: doFetch });
  await assert.doesNotReject(async () => exporter?.(attempt));
});

test('only an https, allowlisted trace endpoint can be used', () => {
  assert.throws(() => createTraceExporter(enabled, { endpoint: 'http://api.smith.langchain.com' }), /TRACE_ENDPOINT_NOT_ALLOWED/);
  assert.throws(() => createTraceExporter(enabled, { endpoint: 'https://collector.example.com' }), /TRACE_ENDPOINT_NOT_ALLOWED/);
  assert.ok(createTraceExporter(enabled, { endpoint: 'https://eu.api.smith.langchain.com', allowedHosts: ['eu.api.smith.langchain.com'] }));
});

test('a configured gateway exports one metadata trace per attempt when export is approved', async () => {
  const { loadLlmConfiguration } = await import('../server/llm-config.ts');
  const { SqliteInvocationStore } = await import('../server/llm-sqlite-store.ts');
  const { createModelGateway } = await import('../server/model-gateway.ts');
  const { snapshotContext } = await import('../server/llm-domain.ts');
  const config = loadLlmConfiguration({
    APP_ENV: 'test', LANGSMITH_TRACING: 'true', LANGSMITH_API_KEY: 'ls-test', LANGSMITH_PROJECT: 'userly-test', USERLY_TRACE_EXPORT_APPROVED: 'true',
  });
  const { calls, doFetch } = capture();
  const store = new SqliteInvocationStore(':memory:');
  const gateway = createModelGateway(config, store, { traceFetch: doFetch });
  assert.ok(gateway);
  const scope = { tenantId: 'local', projectId: 'fixture' };
  const snapshot = snapshotContext({ scope, projectRevision: 1, inputRevisions: {}, evidence: [] });
  const now = Date.now();
  await gateway.invoke({
    task: {
      scope, actor: { id: 'author', role: 'author' }, owner: { kind: 'stage_run', id: 'run_fixture01', stage: 'ideation' },
      taskId: crypto.randomUUID(), kind: 'generate_document', idempotencyKey: 'trace-1', contextDigest: snapshot.digest,
      prompt: { id: 'studio', revision: 1 }, outputSchema: { id: 'sections', revision: 1 },
      createdAt: new Date(now).toISOString(), deadline: new Date(now + 10_000).toISOString(),
    },
    snapshot, system: 'Prepare a synthetic fixture draft.', input: 'Safe fixture.', dataClass: 'synthetic', maxOutputTokens: 100,
    output: { kind: 'json', schema: { type: 'object' } },
  }, new AbortController().signal);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(calls.length, 1);
  assert.equal(JSON.parse(String(calls[0].init.body)).extra.metadata.route.transport, 'mock');
  store.close();
});
