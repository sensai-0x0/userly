import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { decodeEvents, runFixtureJourney } from '../scripts/llm-fixture-journey.ts';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { loadLlmConfiguration, modelReadiness } from '../server/llm-config.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { RunStreams } from '../server/llm-stream.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageModel } from '../server/stage-model.ts';
import { StageService } from '../server/stage-service.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { llmCapabilities, llmDiagnostics, llmOperationalMetrics, llmRunTrace, llmUsage, queuedInstructionResponse } from '../src/workflow/llm-http-contracts.ts';
import { runResponse } from '../src/workflow/stage-http-contracts.ts';

function credential(id: string, role: Principal['role'], projects: string[]) {
  const token = 'llm-synthetic-token-' + id;
  const principal: Principal = { id, role, projects, tokenSha256: tokenDigest(token) };
  return { principal, token };
}

const author = credential('author', 'author', ['fixture', 'other', 'whole-journey']);
const reviewer = credential('reviewer', 'reviewer', ['fixture']);
const operator = credential('operator', 'operator', ['fixture']);
const outsider = credential('outsider', 'author', ['other']);
type Credential = ReturnType<typeof credential>;

async function harness(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'userly-llm-http-'));
  const path = join(directory, 'workflow.sqlite');
  const projects = new SqliteStore(path);
  const invocations = new SqliteInvocationStore(path);
  const config = loadLlmConfiguration({ APP_ENV: 'test' });
  assert.equal(config.mode, 'mock');
  const streams = new RunStreams(invocations);
  const store = new SqliteStageStore(path, config.tenantId);
  const model = new StageModel(config, invocations, undefined, streams);
  const stages = new StageService({ store, projects, provider: null, model });
  const server = createWorkflowServer(new WorkflowRunner(projects), [author, reviewer, operator, outsider].map(({ principal }) => principal),
    model.assistance(), stages, () => modelReadiness(config, true), { tenantId: config.tenantId, store: invocations, streams });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await stages.executor.idle();
    invocations.close();
    await store.close();
    await projects.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = 'http://127.0.0.1:' + address.port;
  const request = (path: string, credential: Credential | null, options: { body?: unknown; cursor?: string; signal?: AbortSignal } = {}) =>
    fetch(origin + '/api/v1/projects' + path, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: {
        ...(credential ? { Authorization: 'Bearer ' + credential.token } : {}),
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.cursor ? { 'Last-Event-ID': options.cursor } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal ?? AbortSignal.timeout(5_000),
    });
  return { request, origin, stages, path, tenantId: config.tenantId };
}

const answers = ['problem', 'audience', 'objectives'].map((key) => ({ key, value: 'Synthetic ' + key }));

test('Phase 08: scoped clients receive ordered live and durable events, and reconnect from a durable cursor', async (t) => {
  const h = await harness(t);
  for (const id of ['fixture', 'other']) {
    const created = await h.request('', author, { body: { id, name: 'Synthetic stream fixture', mode: 'fixture' } });
    assert.equal(created.status, 201);
    await created.body?.cancel();
  }
  const start = await h.request('/fixture/stages/ideation/start', author, { body: { key: 'start', expectedRevision: 0 } });
  const { run } = runResponse.parse(await start.json());
  await h.stages.executor.idle();
  const runPath = '/fixture/runs/' + run.runId;
  const path = runPath + '/events';
  const denied = [
    [path, null, 401], [path, outsider, 403], [path, operator, 403], ['/other/runs/' + run.runId + '/events', outsider, 404],
  ] as const;
  for (const [url, principal, status] of denied) {
    const response = await h.request(url, principal);
    assert.equal(response.status, status);
    await response.body?.cancel();
  }
  for (const cursor of ['01', '99']) {
    const response = await h.request(path, author, { cursor });
    assert.equal(response.status, 400);
    await response.body?.cancel();
  }
  const instruction = { key: 'refine', text: 'Keep the fixture short.' };
  const refused = await h.request(runPath + '/instructions', reviewer, { body: instruction });
  assert.equal(refused.status, 403);
  await refused.body?.cancel();
  const queued = await h.request(runPath + '/instructions', author, { body: instruction });
  assert.equal(queued.status, 202);
  const first = queuedInstructionResponse.parse(await queued.json());
  assert.equal(first.status, 'queued');

  const connection = new AbortController();
  const initial = await h.request(path, author, { signal: connection.signal });
  assert.match(initial.headers.get('content-type') ?? '', /^text\/event-stream/);
  assert.match(initial.headers.get('cache-control') ?? '', /no-store/);
  const reader = initial.body!.getReader();
  let received = '';
  while (!received.includes('event: run.started')) {
    const chunk = await reader.read();
    assert.equal(chunk.done, false);
    received += new TextDecoder().decode(chunk.value);
  }
  assert.equal(decodeEvents(received)[0].type, 'run.started');
  connection.abort();
  const live = await h.request(path, reviewer, { cursor: '1' });
  const waiting = runResponse.parse(await (await h.request(runPath, author)).json());
  assert.equal(waiting.run.status, 'waiting');
  const resumed = await h.request('/fixture/stages/ideation/input', author, {
    body: { key: 'answers', expectedRevision: waiting.stage.execution.revision, answers },
  });
  assert.equal(resumed.status, 200);
  await resumed.body?.cancel();

  const liveText = await live.text();
  const events = decodeEvents(liveText);
  assert.ok(events.some(({ type }) => type === 'text.delta'));
  assert.doesNotMatch(liveText, /id: \d+\nevent: text\.delta/);
  assert.deepEqual(events.map(({ sequence }) => sequence), [...new Set(events.map(({ sequence }) => sequence))].sort((a, b) => a - b));
  assert.equal(events.at(-1)?.type, 'run.completed');
  const replay = decodeEvents(await (await h.request(path, author, { cursor: '1' })).text());
  assert.deepEqual(replay, events.filter(({ durability }) => durability === 'durable'));
  assert.equal(runResponse.parse(await (await h.request(runPath, author)).json()).run.status, 'succeeded');

  const repeated = await h.request(runPath + '/instructions', author, { body: instruction });
  assert.equal(repeated.status, 200);
  assert.deepEqual(queuedInstructionResponse.parse(await repeated.json()), { ...first, replayed: true, status: 'applied' });
  const capabilities = await h.request('/fixture/llm/capabilities', author);
  assert.deepEqual(llmCapabilities.parse(await capabilities.json()), { mode: 'mock', streaming: true, queuedInstructions: true });
  const usage = await h.request('/fixture/llm/usage', author);
  assert.equal(llmUsage.parse(await usage.json()).billedUsdMicros, 0);
  const unavailable = await h.request('/fixture/llm/diagnostics', author);
  assert.equal(unavailable.status, 403);
  await unavailable.body?.cancel();
  const diagnostics = await h.request('/fixture/llm/diagnostics', operator);
  assert.deepEqual(llmDiagnostics.parse(await diagnostics.json()), {
    schemaVersion: 'llm-event-1', readiness: { status: 'ready', model: 'available' }, statusPath: '/api/v1/health/ready',
  });
  const cancel = await h.request('/fixture/stages/discovery/start', author, { body: { key: 'start-discovery', expectedRevision: 0 } });
  const discovery = runResponse.parse(await cancel.json());
  await h.stages.executor.idle();
  const discoveryRun = '/fixture/runs/' + discovery.run.runId;
  const discoveryStatus = runResponse.parse(await (await h.request(discoveryRun, author)).json());
  const cancelled = await h.request('/fixture/stages/discovery/cancel', author, {
    body: { key: 'cancel-discovery', expectedRevision: discoveryStatus.stage.execution.revision },
  });
  assert.equal(cancelled.status, 200);
  await cancelled.body?.cancel();
  const cancelledEvents = decodeEvents(await (await h.request(discoveryRun + '/events', author)).text());
  assert.equal(cancelledEvents.at(-1)?.type, 'run.cancelled');
});

test('Phase 08: an independent HTTP client completes the six-stage synthetic documentation journey', async (t) => {
  const h = await harness(t);
  const results = await runFixtureJourney(h.origin, 'whole-journey', author.token);
  assert.deepEqual(results.map(({ stage }) => stage), ['ideation', 'discovery', 'pmf', 'poc', 'usability', 'deployment']);
  assert.ok(results.every(({ revision, finalSequence }) => revision === 1 && finalSequence > 1));
});

test('Phase 08: a disabled process replays committed events after reopening the database', async (t) => {
  const h = await harness(t);
  const [ideation] = await runFixtureJourney(h.origin, 'whole-journey', author.token);
  const history = await h.stages.store.listRuns('whole-journey', 20);
  const run = history.find(({ stage }) => stage === 'ideation');
  assert.ok(run);
  const projects = new SqliteStore(h.path);
  const store = new SqliteStageStore(h.path, h.tenantId);
  const events = new SqliteInvocationStore(h.path);
  const stage = new StageService({ store, projects, provider: null });
  const rotated = credential('author-rotated', 'author', ['whole-journey']);
  const server = createWorkflowServer(new WorkflowRunner(projects), [rotated.principal], null, stage, undefined,
    { tenantId: h.tenantId, store: events, streams: new RunStreams(events) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const endpoint = 'http://127.0.0.1:' + address.port + '/api/v1/projects/whole-journey/runs/' + run.runId + '/events';
    const revoked = await fetch(endpoint, { headers: { Authorization: 'Bearer ' + author.token }, signal: AbortSignal.timeout(5_000) });
    assert.equal(revoked.status, 401);
    await revoked.body?.cancel();
    const response = await fetch(endpoint, {
      headers: { Authorization: 'Bearer ' + rotated.token, 'Last-Event-ID': String(ideation.finalSequence - 1) },
      signal: AbortSignal.timeout(5_000),
    });
    assert.equal(response.status, 200);
    const replay = decodeEvents(await response.text());
    assert.deepEqual(replay.map(({ type, sequence }) => ({ type, sequence })), [{ type: 'run.completed', sequence: ideation.finalSequence }]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    events.close();
    await store.close();
    await projects.close();
  }
});

test('Phase 09: project scoping protects fixture context and artifacts, and durable traces contain metadata only', async (t) => {
  const h = await harness(t);
  const canary = 'fixture-context-security-canary';
  for (const id of ['fixture', 'other']) {
    const created = await h.request('', author, { body: { id, name: 'Synthetic fixture', mode: 'fixture' } });
    assert.equal(created.status, 201);
    await created.body?.cancel();
  }
  const facts = [...answers.map(({ key, value }) => ({ key, value: key === 'problem' ? canary : value }))];
  const updated = await h.request('/fixture/context', author, { body: { items: facts } });
  assert.equal(updated.status, 200);
  await updated.body?.cancel();
  const start = await h.request('/fixture/stages/ideation/start', author, { body: { key: 'security-run', expectedRevision: 0 } });
  const { run } = runResponse.parse(await start.json());
  await h.stages.executor.idle();
  const trace = await h.request('/fixture/runs/' + run.runId + '/events', reviewer);
  const replay = await trace.text();
  assert.equal(decodeEvents(replay).at(-1)?.type, 'run.completed');
  assert.doesNotMatch(replay, /fixture-context-security-canary|llm-synthetic-token|text\.delta/);
  for (const path of ['/fixture/context', '/fixture/stages/ideation/document', '/fixture/runs/' + run.runId]) {
    const denied = await h.request(path, outsider);
    assert.equal(denied.status, 403);
    assert.doesNotMatch(await denied.text(), /fixture-context-security-canary/);
  }
  const unrelated = await h.request('/other/runs/' + run.runId, outsider);
  assert.equal(unrelated.status, 404);
  await unrelated.body?.cancel();

  const tracePath = '/fixture/runs/' + run.runId + '/trace';
  const deniedTrace = await h.request(tracePath, reviewer);
  assert.equal(deniedTrace.status, 403);
  await deniedTrace.body?.cancel();
  const operatorTrace = await h.request(tracePath, operator);
  const metadata = await operatorTrace.text();
  assert.doesNotMatch(metadata, /fixture-context-security-canary|llm-synthetic-token/);
  const traced = llmRunTrace.parse(JSON.parse(metadata));
  assert.equal(traced.runId, run.runId);
  assert.equal(traced.attempts.length, 1);
  assert.ok(traced.attempts[0].traceId);
  const dispatched = decodeEvents(replay).find(({ type }) => type === 'task.started');
  assert.ok(dispatched && dispatched.type === 'task.started');
  assert.equal(traced.attempts[0].taskId, dispatched.data.taskId);
  const metrics = llmOperationalMetrics.parse(await (await h.request('/fixture/llm/metrics', operator)).json());
  assert.deepEqual(metrics.attempts, { reserved: 0, succeeded: 1, failed: 0, cancelled: 0 });
  assert.equal(metrics.latency.count, 1);
  assert.equal(metrics.latency.maxMs, traced.attempts[0].durationMs);
});

test('EV-SM-25: concurrent fixture acknowledgements preserve one run and one cancellation', async (t) => {
  const h = await harness(t);
  const created = await h.request('', author, { body: { id: 'fixture', name: 'Fixture load', mode: 'fixture' } });
  assert.equal(created.status, 201);
  await created.body?.cancel();
  async function batch(action: string, expectedRevision: number) {
    const rows = await Promise.all(Array.from({ length: 25 }, async () => {
      const at = performance.now();
      const response = await h.request('/fixture/stages/ideation/' + action, author, { body: { key: 'load-' + action, expectedRevision } });
      const value: unknown = await response.json();
      assert.equal(response.status, action === 'start' ? 202 : 200);
      return { elapsed: performance.now() - at, value };
    }));
    const sorted = rows.map(({ elapsed }) => elapsed).sort((a, b) => a - b);
    t.diagnostic(action + ' p95=' + sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1) + ' ms, n=' + sorted.length);
    return rows;
  }
  const starts = (await batch('start', 0)).map(({ value }) => runResponse.parse(value));
  assert.equal(starts.filter(({ replayed }) => replayed === false).length, 1);
  assert.equal(new Set(starts.map(({ run }) => run.runId)).size, 1);
  await h.stages.executor.idle();
  const status = await h.stages.stage(author.principal, 'fixture', 'ideation');
  assert.equal(status.execution.reason, 'AWAITING_INPUT');
  const cancellations = (await batch('cancel', status.execution.revision)).map(({ value }) => value as { replayed: boolean });
  assert.equal(cancellations.filter(({ replayed }) => replayed === false).length, 1);
  await h.stages.executor.idle();
  assert.equal((await h.stages.store.getRun('fixture', starts[0].run.runId))?.status, 'cancelled');
  assert.equal((await h.stages.store.listRuns('fixture', 20)).length, 1);
  assert.deepEqual(await h.stages.store.listDocuments('fixture', 'ideation'), []);
});
