// Phases 3–6: stage API over HTTP with the deterministic provider and a fake model provider.
// Ideation end to end, isolation, idempotency, conflicts, invalidation, cancellation and retry.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test, { type TestContext } from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import type { GenerationProvider } from '../server/generation.ts';
import type { EnhancementProvider } from '../server/local-enhancement-provider.ts';
import { createWorkflowServer } from '../server/http.ts';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import { createModelRuntime, type ModelRuntime } from '../server/model-provider.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';
import { ResearchException } from '../src/workflow/exceptions.ts';
import {
  activityResponse, contextResponse, documentResponse, enhancementResponse, runResponse, stageActionResponse, stageView, workspaceResponse,
} from '../src/workflow/stage-http-contracts.ts';

function credential(id: string, role: Principal['role'], projects: Principal['projects']) {
  const token = 'stage-credential-' + id;
  return { token, principal: { id, role, projects, tokenSha256: tokenDigest(token) } };
}

const author = credential('author', 'author', ['fixture', 'other']);
const reviewer = credential('reviewer', 'reviewer', ['fixture']);
const outsider = credential('outsider', 'author', ['other']);

async function harness(t: TestContext, provider: GenerationProvider | null = null, models?: ModelRuntime, enhancementProvider: EnhancementProvider | null = null) {
  const store = new SqliteStore(':memory:');
  const stageStore = new MemoryStageStore();
  const stages = new StageService({ store: stageStore, projects: store, provider, models, enhancementProvider, sleep: async () => {}, random: () => 0 });
  const server = createWorkflowServer(new WorkflowRunner(store), [author.principal, reviewer.principal, outsider.principal], null, stages);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await stages.executor.idle();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/projects';
  let keys = 0;
  async function call(method: string, path: string, token: string, status: number, body?: unknown) {
    const response = await fetch(base + path, {
      method, headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, method + ' ' + path + ': ' + text);
    return response.headers.get('content-type')?.startsWith('application/json') ? JSON.parse(text) as unknown : text;
  }
  const key = () => 'key-' + ++keys;
  async function stage(name: string) {
    return stageView.parse(await call('GET', '/fixture/stages/' + name, author.token, 200));
  }
  async function command(name: string, action: string, status = 200, extra: Record<string, unknown> = {}, token = author.token) {
    const current = await stage(name);
    return call('POST', '/fixture/stages/' + name + '/' + action, token, status, { key: key(), expectedRevision: current.execution.revision, ...extra });
  }
  await call('POST', '', author.token, 201, { id: 'fixture', name: 'Acme Research', mode: 'fixture' });
  return { call, stage, command, key, stages };
}

const ideationAnswers = [
  { key: 'problem', value: 'Research teams lose context between studies.' },
  { key: 'audience', value: 'Product researchers at mid-size SaaS companies' },
  { key: 'objectives', value: 'Validate the problem with ten teams this quarter.' },
];

async function finishIdeation(h: Awaited<ReturnType<typeof harness>>) {
  await h.command('ideation', 'start', 202);
  await h.stages.executor.idle();
  const waiting = await h.stage('ideation');
  assert.equal(waiting.execution.reason, 'AWAITING_INPUT');
  await h.command('ideation', 'input', 200, { answers: ideationAnswers });
  await h.stages.executor.idle();
  return h.stage('ideation');
}

test('EV-SM-03/16/22: Ideation runs end to end through the API without a model', async (t) => {
  const h = await harness(t);
  const workspace = workspaceResponse.parse(await h.call('GET', '/fixture/workspace', author.token, 200));
  assert.deepEqual(workspace.stages.map(({ execution }) => execution.state), Array(6).fill('INACTIVE'));
  assert.equal(workspace.stages[1].execution.reason, 'MISSING_PREREQUISITES');
  assert.deepEqual(workspace.stages[0].questions.map(({ key }) => key), ['problem', 'audience', 'objectives'], 'product name is derived, not asked');
  assert.equal(workspace.stages[0].generation.source, 'deterministic');
  const activity = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200));
  assert.deepEqual(activity.runs, [], 'opening the workspace starts nothing');

  await h.command('discovery', 'start', 409);
  const finished = await finishIdeation(h);
  assert.equal(finished.execution.state, 'FINISHED');
  assert.equal(finished.readiness.documentValidation, 'passed');
  assert.equal(finished.readiness.researchReadiness, 'planned', 'documentation is not research completion');
  assert.equal(finished.document?.revision, 1);
  const document = documentResponse.parse(await h.call('GET', '/fixture/stages/ideation/document', author.token, 200));
  assert.match(document.document.sections[0].body, /Acme Research/);
  assert.ok(document.document.unknowns.some((item) => /Market/.test(item)));
  assert.ok(document.document.sections.every(({ origin }) => origin === 'template'));
  const markdown = await h.call('GET', '/fixture/stages/ideation/export', author.token, 200);
  assert.match(String(markdown), /^# Product vision and intent/);
  const run = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200)).runs[0];
  assert.equal(run.status, 'succeeded');
  assert.equal(run.modelCalls, 0);
  runResponse.parse(await h.call('GET', '/fixture/runs/' + run.runId, author.token, 200));
});

test('EV-SM-19: project scope, roles and idempotency are enforced', async (t) => {
  const h = await harness(t);
  await h.call('GET', '/fixture/workspace', outsider.token, 403);
  await h.call('GET', '/other/workspace', author.token, 404);
  await h.command('ideation', 'start', 403, {}, reviewer.token);
  await h.call('GET', '/fixture/runs/run_00000000-missing', author.token, 404);
  const current = await h.stage('ideation');
  const body = { key: 'same-key', expectedRevision: current.execution.revision };
  const first = runResponse.parse(await h.call('POST', '/fixture/stages/ideation/start', author.token, 202, body));
  const replay = await h.call('POST', '/fixture/stages/ideation/start', author.token, 202, body) as { replayed: boolean; run: { runId: string } };
  assert.equal(replay.replayed, true);
  assert.equal(replay.run.runId, first.run.runId);
  await h.call('POST', '/fixture/stages/ideation/cancel', author.token, 409, { key: 'same-key', expectedRevision: 0 });
  await h.call('POST', '/fixture/stages/ideation/reset', author.token, 409, { key: h.key(), expectedRevision: 0 });
  await h.call('POST', '/fixture/stages/nowhere/start', author.token, 400, { key: h.key(), expectedRevision: 0 });
  await h.stages.executor.idle();
});

test('EV-SM-11/12: edits are revision-checked, conflicts keep both versions, user sections survive regeneration', async (t) => {
  const h = await harness(t);
  await finishIdeation(h);
  await h.call('PUT', '/fixture/stages/ideation/sections/vision', author.token, 409, { expectedDocumentRevision: 1, body: 'x' });
  await h.command('ideation', 'reopen');
  const edited = documentResponse.parse(await h.call('PUT', '/fixture/stages/ideation/sections/vision', author.token, 200,
    { expectedDocumentRevision: 1, body: 'A calmer research practice.' }));
  assert.equal(edited.document.revision, 2);
  assert.equal(edited.document.sections[0].origin, 'user');
  await h.call('PUT', '/fixture/stages/ideation/sections/objectives', author.token, 409, { expectedDocumentRevision: 1, body: 'Stale edit' });
  assert.equal((await h.stage('ideation')).document?.hasConflict, true);
  const resolved = documentResponse.parse(await h.call('POST', '/fixture/stages/ideation/conflicts/resolve', author.token, 200, { keepRevision: 2 }));
  assert.equal(resolved.document.revision, 4);
  assert.equal((await h.stage('ideation')).document?.hasConflict, false);
  await h.command('ideation', 'complete');
  assert.equal((await h.stage('ideation')).execution.state, 'FINISHED');

  await h.call('POST', '/fixture/stages/ideation/sections/objectives/regenerate', author.token, 202, { key: h.key(), expectedDocumentRevision: 4 });
  await h.stages.executor.idle();
  const regenerated = documentResponse.parse(await h.call('GET', '/fixture/stages/ideation/document', author.token, 200));
  assert.equal(regenerated.document.reason, 'regenerated_section');
  assert.equal(regenerated.document.sections.find(({ id }) => id === 'vision')?.body, 'A calmer research practice.');
  assert.equal((await h.stage('ideation')).execution.state, 'FINISHED');
  await h.call('POST', '/fixture/stages/ideation/approve', author.token, 403, { documentRevision: regenerated.document.revision });
  await h.call('POST', '/fixture/stages/ideation/approve', reviewer.token, 200, { documentRevision: regenerated.document.revision });
  assert.equal((await h.stage('ideation')).readiness.humanApproval, 'approved');
});

test('EV-SM-17/18: changing an input marks only dependent finished stages stale and keeps their content', async (t) => {
  const h = await harness(t);
  await finishIdeation(h);
  await h.command('deployment', 'start', 202);
  await h.stages.executor.idle();
  await h.command('deployment', 'input', 200, { answers: [
    { key: 'release_context', value: 'A private beta for ten teams' }, { key: 'feedback_channels', value: 'In-app feedback form' }] });
  await h.stages.executor.idle();
  assert.equal((await h.stage('deployment')).execution.state, 'FINISHED');

  contextResponse.parse(await h.call('POST', '/fixture/context', author.token, 200, { items: [{ key: 'audience', value: 'Small agencies' }] }));
  const ideation = await h.stage('ideation');
  assert.equal(ideation.execution.state, 'INACTIVE');
  assert.equal(ideation.execution.reason, 'STALE');
  assert.match(ideation.execution.staleBecause[0], /Intended audience changed/);
  assert.equal((await h.stage('deployment')).execution.state, 'FINISHED', 'deployment never read the audience');
  assert.equal(ideation.document?.revision, 1, 'stale content is preserved, not regenerated');
  const unchanged = contextResponse.parse(await h.call('POST', '/fixture/context', author.token, 200, { items: [{ key: 'audience', value: 'Small agencies' }] }));
  assert.equal(unchanged.version, 7, 'an unchanged value creates no new version');
});

function fakeProvider(behaviour: (call: number, signal: AbortSignal) => Promise<unknown>): GenerationProvider & { calls: number } {
  const provider = { name: 'Fake model', source: 'model' as const, calls: 0,
    async generate(_request: unknown, signal: AbortSignal) { provider.calls += 1; return behaviour(provider.calls, signal); } };
  return provider;
}

const modelReply = { sections: [
  { id: 'value_proposition', body: 'Model-written value proposition.' },
  { id: 'initial_assumptions', body: 'Assumption: teams will pay.' }], assumptions: ['Teams will pay'], unknowns: [] };

test('an explicit model is validated, recorded on the run and used for synthesis', async (t) => {
  const catalog = readLlmCatalog();
  const fake = fakeProvider(async () => modelReply);
  const models = createModelRuntime(catalog, { ANTHROPIC_API_KEY: 'test-key' }, { anthropic: () => fake });
  const h = await harness(t, null, models);
  const sonnet = { provider: 'anthropic', model: 'claude-sonnet-5-5' };
  await h.command('ideation', 'start', 202, { model: sonnet });
  await h.stages.executor.idle();
  assert.equal((await h.stage('ideation')).execution.reason, 'AWAITING_INPUT');
  await h.command('ideation', 'input', 200, { answers: ideationAnswers });
  await h.stages.executor.idle();
  const finished = await h.stage('ideation');
  assert.equal(finished.execution.state, 'FINISHED');
  assert.equal(fake.calls, 1, 'the selected model performed the synthesis');
  const runs = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200)).runs;
  assert.deepEqual(runs[0].model, sonnet);
  assert.equal(runs[0].source, 'model');
  assert.equal(runs[0].provider, 'Anthropic · Claude Sonnet 5.5');
});

test('an unavailable or unknown model fails before a run is persisted', async (t) => {
  const catalog = readLlmCatalog();
  const models = createModelRuntime(catalog, { ANTHROPIC_API_KEY: 'test-key' }, { anthropic: () => fakeProvider(async () => modelReply) });
  const h = await harness(t, null, models);
  await h.command('ideation', 'start', 503, { model: { provider: 'openai', model: 'gpt-6.2-sol' } });
  await h.command('ideation', 'start', 503, { model: { provider: 'anthropic', model: 'gpt-6.2-sol' } });
  await h.command('ideation', 'start', 503, { model: { provider: 'anthropic', model: 'claude-missing' } });
  const activity = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200));
  assert.deepEqual(activity.runs, [], 'a rejected model choice creates no run');
  assert.equal((await h.stage('ideation')).execution.state, 'INACTIVE');
});

test('the deployment default model is shown in stage views and used when a command omits a model', async (t) => {
  const catalog = readLlmCatalog();
  const fake = fakeProvider(async () => modelReply);
  const models = createModelRuntime(catalog, {
    USERLY_MODEL_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key',
  }, { anthropic: () => fake });
  const h = await harness(t, null, models);
  const workspace = workspaceResponse.parse(await h.call('GET', '/fixture/workspace', author.token, 200));
  assert.deepEqual(workspace.stages[0].generation, {
    provider: 'Anthropic · Claude Sonnet 5.5', source: 'model', model: { provider: 'anthropic', model: 'claude-sonnet-5-5' },
  });
  await h.command('ideation', 'start', 202);
  await h.stages.executor.idle();
  await h.command('ideation', 'input', 200, { answers: ideationAnswers });
  await h.stages.executor.idle();
  const runs = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200)).runs;
  assert.deepEqual(runs[0].model, { provider: 'anthropic', model: 'claude-sonnet-5-5' });
});

test('EV-SM-08/09: model sections are validated, repaired once and never stored when invalid', async (t) => {
  const repairing = fakeProvider(async (call) => call === 1 ? { sections: [{ id: 'value_proposition', body: 'only one' }] } : modelReply);
  const h = await harness(t, repairing);
  const finished = await finishIdeation(h);
  assert.equal(finished.execution.state, 'FINISHED');
  const document = documentResponse.parse(await h.call('GET', '/fixture/stages/ideation/document', author.token, 200));
  assert.equal(document.document.reason, 'repaired');
  assert.equal(document.document.sections.find(({ id }) => id === 'value_proposition')?.origin, 'model');
  assert.equal(repairing.calls, 2);
});

test('EV-SM-09/14/15: invalid output, transient and permission failures are bounded', async (t) => {
  const invalid = fakeProvider(async () => ({ nonsense: true }));
  const h = await harness(t, invalid);
  const failed = await finishIdeation(h);
  assert.equal(failed.execution.state, 'ERROR');
  assert.equal(failed.execution.error?.code, 'INVALID_MODEL_OUTPUT');
  assert.equal(failed.document, null, 'invalid output is never stored');
  assert.equal(invalid.calls, 2, 'one generation plus one repair');

  const busy = fakeProvider(async () => { throw new ResearchException('RATE_LIMITED'); });
  const h2 = await harness(t, busy);
  const limited = await finishIdeation(h2);
  assert.equal(limited.execution.error?.code, 'RATE_LIMITED');
  assert.equal(busy.calls, 3, 'bounded transient retries');
  await h2.command('ideation', 'retry', 202);
  await h2.stages.executor.idle();
  await h2.command('ideation', 'retry', 202);
  await h2.stages.executor.idle();
  await h2.command('ideation', 'retry', 422);

  const denied = fakeProvider(async () => { throw new ResearchException('AUTHORIZATION_DENIED'); });
  const h3 = await harness(t, denied);
  const blocked = await finishIdeation(h3);
  assert.equal(blocked.execution.error?.code, 'AUTHORIZATION_DENIED');
  assert.equal(denied.calls, 1, 'permission failures are attempted once');
  await h3.command('ideation', 'retry', 422);
  await h3.command('ideation', 'reset');
  assert.equal((await h3.stage('ideation')).execution.state, 'INACTIVE');
});

test('EV-SM-12/13: cancellation aborts the provider, keeps the checkpoint and rejects the late result', async (t) => {
  let release: () => void = () => {};
  const slow = fakeProvider((_call, signal) => new Promise((resolve) => {
    release = () => resolve(modelReply);
    signal.addEventListener('abort', () => setTimeout(() => resolve(modelReply), 5), { once: true });
  }));
  const h = await harness(t, slow);
  await h.command('ideation', 'start', 202);
  await h.stages.executor.idle();
  await h.command('ideation', 'input', 200, { answers: ideationAnswers });
  for (let tries = 0; tries < 50 && (await h.stage('ideation')).execution.reason !== 'GENERATING'; tries += 1) await new Promise((r) => setTimeout(r, 5));
  assert.equal((await h.stage('ideation')).execution.reason, 'GENERATING');
  await h.command('ideation', 'cancel');
  release();
  await h.stages.executor.idle();
  const cancelled = await h.stage('ideation');
  assert.equal(cancelled.execution.state, 'INACTIVE');
  assert.equal(cancelled.execution.reason, 'CANCELLED');
  assert.equal(cancelled.document, null, 'the late result was discarded');
  const runs = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200)).runs;
  assert.equal(runs[0].status, 'cancelled');
});

test('EV-SM-20: an interrupted run is recovered to ERROR/INTERRUPTED and can be retried', async (t) => {
  const h = await harness(t);
  await h.command('ideation', 'start', 202);
  await h.stages.executor.idle();
  await h.command('ideation', 'input', 200, { answers: ideationAnswers });
  await h.stages.executor.idle();
  const store = h.stages.store;
  const [run] = await store.listRuns('fixture', 1);
  await store.apply('fixture', { runs: [{ ...run, runId: 'run_lost-0000', status: 'running', finishedAt: null }] });
  const executions = await store.listExecutions('fixture');
  const ideation = executions.find(({ stage }) => stage === 'ideation')!;
  const reopened = { ...ideation, state: 'ACTIVE' as const, reason: 'GENERATING' as const, runId: 'run_lost-0000', revision: ideation.revision + 1 };
  await store.apply('fixture', { executions: [{ expectedRevision: ideation.revision, next: reopened, record: {
    projectId: 'fixture', stage: 'ideation', sequence: reopened.revision, event: 'REOPEN', runId: null,
    from: { state: 'FINISHED', reason: 'VALIDATED' }, to: { state: 'ACTIVE', reason: 'GENERATING' }, at: reopened.updatedAt } }] });
  assert.equal(await h.stages.executor.recoverInterrupted(), 1);
  const recovered = await h.stage('ideation');
  assert.deepEqual([recovered.execution.state, recovered.execution.reason], ['ERROR', 'INTERRUPTED']);
  assert.equal(recovered.document?.revision, 1, 'the last valid document survives');
  await h.command('ideation', 'retry', 202);
  await h.stages.executor.idle();
  assert.equal((await h.stage('ideation')).execution.state, 'FINISHED');
});

const sectionReply = { sections: [{ id: 'value_proposition', body: 'Regenerated value proposition.' }], assumptions: [], unknowns: [] };

test('review fixes: conflicts need an open stage, edits invalidate dependants, regenerate binds its run', async (t) => {
  let release: () => void = () => {};
  let aborted = 0;
  const gated = fakeProvider((call, signal) => call === 1 ? Promise.resolve(modelReply) : new Promise((resolve) => {
    release = () => resolve(sectionReply);
    signal.addEventListener('abort', () => { aborted += 1; resolve(sectionReply); }, { once: true });
  }));
  const h = await harness(t);
  await finishIdeation(h);
  await h.command('discovery', 'start', 202);
  await h.stages.executor.idle();
  await h.command('discovery', 'input', 200, { answers: [{ key: 'journey', value: 'Planning a study' },
    { key: 'research_questions', value: '- Where is context lost?' }] });
  await h.stages.executor.idle();
  assert.equal((await h.stage('discovery')).execution.state, 'FINISHED');
  await h.call('POST', '/fixture/stages/ideation/conflicts/resolve', author.token, 409, { keepRevision: 1 });
  await h.command('ideation', 'reopen');
  await h.call('POST', '/fixture/stages/ideation/conflicts/resolve', author.token, 409, { keepRevision: 1 });
  await h.call('PUT', '/fixture/stages/ideation/sections/vision', author.token, 200, { expectedDocumentRevision: 1, body: 'New vision' });
  const discovery = await h.stage('discovery');
  assert.equal(discovery.execution.reason, 'STALE', 'an upstream edit invalidates documents built on it');
  assert.match(discovery.execution.staleBecause[0], /product vision was revised/);

  const g = await harness(t, gated);
  await finishIdeation(g);
  await g.call('POST', '/fixture/stages/ideation/sections/value_proposition/regenerate', author.token, 202, { key: g.key(), expectedDocumentRevision: 1 });
  const claimed = await g.stage('ideation');
  assert.ok(claimed.execution.runId, 'the run is bound to the stage immediately');
  await g.call('PUT', '/fixture/stages/ideation/sections/vision', author.token, 409, { expectedDocumentRevision: 1, body: 'x' });
  await g.call('POST', '/fixture/stages/ideation/sections/vision/regenerate', author.token, 409, { key: g.key(), expectedDocumentRevision: 1 });
  await g.command('ideation', 'cancel');
  await g.stages.executor.idle();
  assert.equal(aborted, 1, 'cancel reaches the provider');
  assert.equal((await g.stage('ideation')).execution.reason, 'CANCELLED');
});

test('review fix: a document change during a run stops it cleanly instead of entering ERROR', async (t) => {
  let release: () => void = () => {};
  const gated = fakeProvider((call) => call === 1 ? Promise.resolve(modelReply)
    : new Promise((resolve) => { release = () => resolve(sectionReply); }));
  const h = await harness(t, gated);
  await finishIdeation(h);
  await h.call('POST', '/fixture/stages/ideation/sections/value_proposition/regenerate', author.token, 202, { key: h.key(), expectedDocumentRevision: 1 });
  for (let tries = 0; tries < 50 && gated.calls < 2; tries += 1) await new Promise((r) => setTimeout(r, 5));
  const [document] = await h.stages.store.listDocuments('fixture', 'ideation');
  await h.stages.store.apply('fixture', { documents: [{ ...document, revision: 2, reason: 'edited' }] });
  release();
  await h.stages.executor.idle();
  const stopped = await h.stage('ideation');
  assert.deepEqual([stopped.execution.state, stopped.execution.reason], ['INACTIVE', 'CANCELLED']);
  assert.equal(stopped.document?.revision, 2, 'the newer revision wins and nothing is overwritten');
  const { runs } = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200));
  assert.equal(runs[0].status, 'superseded');
});

const allAnswers: Record<string, string> = {
  problem: 'Research teams lose context between studies.', audience: 'Product researchers at SaaS companies',
  objectives: 'Validate the problem with ten teams.', journey: 'Planning a new study', research_questions: '- Where is context lost?',
  market: 'Mid-size SaaS in Europe', alternatives: 'Spreadsheets and wikis', poc_features: '- Stage workspace\n- Markdown export',
  accessibility_needs: 'WCAG 2.2 AA', release_context: 'Private beta for ten teams', feedback_channels: 'In-app feedback form',
};

test('EV-SM-22 and §15: all six stages finish end to end, and reads never call the model', async (t) => {
  const h = await harness(t);
  for (const name of ['ideation', 'discovery', 'pmf', 'poc', 'usability', 'deployment']) {
    await h.command(name, 'start', 202);
    await h.stages.executor.idle();
    const waiting = await h.stage(name);
    if (waiting.execution.reason === 'AWAITING_INPUT') {
      await h.command(name, 'input', 200, { answers: waiting.questions.map(({ key }) => ({ key, value: allAnswers[key] })) });
      await h.stages.executor.idle();
    }
    const done = await h.stage(name);
    assert.equal(done.execution.state, 'FINISHED', name + ': ' + JSON.stringify(done.execution));
    assert.equal(done.readiness.publicationEligibility, 'ineligible');
  }
  const discovery = documentResponse.parse(await h.call('GET', '/fixture/stages/discovery/document', author.token, 200));
  assert.match(discovery.document.sections[0].body, /Acme Research/, 'discovery inherits the validated product vision');
  assert.ok(discovery.document.sections.some(({ inputRevisions }) => 'doc:product_vision' in inputRevisions));
  const { runs } = activityResponse.parse(await h.call('GET', '/fixture/activity', author.token, 200));
  assert.ok(runs.every(({ status }) => status === 'succeeded'));

  const counting = fakeProvider(async () => { throw new ResearchException('MODEL_UNAVAILABLE'); });
  const reads = await harness(t, counting);
  for (const path of ['/fixture/workspace', '/fixture/stages/ideation', '/fixture/context', '/fixture/activity']) {
    await reads.call('GET', path, author.token, 200);
  }
  await reads.call('POST', '/fixture/context', author.token, 200, { items: [{ key: 'market', value: 'Nordics' }] });
  assert.equal(counting.calls, 0, 'opening, prerequisites, staleness and context updates use no model');
});


test('enhancement previews the exact fixture revision without replacing the document or starting a run', async (t) => {
  let calls = 0;
  let valid = true;
  const provider: GenerationProvider = {
    name: 'test-preview', source: 'model',
    async generate({ system, user }) {
      calls++;
      assert.match(system, /Clarify the audience, problem, decision and research objective/);
      assert.match(user, /^<data kind="draft_sections">/);
      const sections: { id: string; body: string }[] = JSON.parse(user.slice(user.indexOf('>') + 1, -'</data>'.length));
      return { sections: valid ? sections.map(({ id }) => ({ id, body: 'Suggested rewrite for ' + id })) : [{ id: 'unrelated', body: 'Invalid' }] };
    },
  };
  const h = await harness(t, null, undefined, provider);
  await finishIdeation(h);
  const stage = '/fixture/stages/ideation';
  const original = await h.call('GET', stage + '/document', author.token, 200);
  const activity = await h.call('GET', '/fixture/activity', author.token, 200);
  const revision = documentResponse.parse(original).document.revision;
  const request = { documentRevision: revision };
  await h.call('POST', stage + '/enhancement', reviewer.token, 403, request);
  await h.call('POST', stage + '/enhancement', outsider.token, 403, request);
  await h.call('POST', stage + '/enhancement', author.token, 409, { documentRevision: revision + 1 });
  assert.equal(calls, 0);

  const result = enhancementResponse.parse(await h.call('POST', stage + '/enhancement', author.token, 200, request));
  assert.equal(result.documentRevision, revision);
  assert.ok(result.sections.every(({ body }) => body.startsWith('Suggested rewrite for ')));
  valid = false;
  await h.call('POST', stage + '/enhancement', author.token, 422, request);
  assert.equal(calls, 2);
  assert.deepEqual(await h.call('GET', stage + '/document', author.token, 200), original);
  assert.deepEqual(await h.call('GET', '/fixture/activity', author.token, 200), activity);
});
