// v1.1 backend phase 4: context assembly, grounded intelligence and run events (BE-M03–M06).
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import type { ImpactIntelligenceProvider } from '../server/impact-intelligence.ts';
type GenerationRequest = Parameters<ImpactIntelligenceProvider['generate']>[0];
import { createWorkflowServer } from '../server/http.ts';
import { buildScenarios, fixtureClock, fixtureProjectId, type ScenarioName } from '../server/impact-fixtures.ts';
import { runIntelligence } from '../server/impact-intelligence.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { assembleContext, citableIds, contextLimits, impactContext } from '../src/workflow/impact-context.ts';
import { impactEventsResponse } from '../src/workflow/impact-events.ts';
import { groundingProblems, intelligenceResponse, type IntelligenceResponse } from '../src/workflow/impact-intelligence.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';
import type { TraceStep } from '../src/workflow/impact.ts';

const scenarios = await buildScenarios();
const projectOf = (name: ScenarioName): Project => scenarios.find((item) => item.name === name)!.project;
const traceFor = (project: Project) => deriveTrace(project, { now: fixtureClock, role: 'author' });

function fakeProvider(reply: (request: GenerationRequest, signal: AbortSignal) => Promise<unknown>): ImpactIntelligenceProvider & { requests: GenerationRequest[] } {
  const requests: GenerationRequest[] = [];
  return { name: 'Fake model', requests, async generate(request, signal) { requests.push(request); return reply(request, signal); } };
}

async function ask(project: Project, step: TraceStep, provider: ImpactIntelligenceProvider | null, task = 'explain', signal?: AbortSignal) {
  const response = await runIntelligence(project, traceFor(project), step, { task, expectedRevision: project.revision }, { provider, signal });
  assert.ok(intelligenceResponse.safeParse(response).success, JSON.stringify(response));
  return response;
}
const failed = (response: IntelligenceResponse) => (response.status === 'failed' ? response.code : null);

test('step context is bounded, scoped and carries no evidence summaries, consent authorities or payloads', () => {
  const project = projectOf('decision-reviewed');
  const context = assembleContext(project, traceFor(project), 'decision');
  assert.ok(impactContext.safeParse(context).success);
  assert.ok(JSON.stringify(context).length <= contextLimits.serializedChars);
  const report = project.artifacts.find(({ kind, supersededBy }) => kind === 'ux_report' && supersededBy === undefined)!;
  assert.ok(context.findings.every(({ reportId }) => reportId === report.id));
  assert.ok(citableIds(context).has('E1'));
  const serialized = JSON.stringify(context);
  for (const secret of ['Synthetic survey outcomes', 'synthetic-consent', 'fixture-policy', 'checkout.ts']) {
    assert.ok(!serialized.includes(secret), secret + ' must not reach a provider');
  }
  assert.ok(context.artifacts.every(({ id }) => project.artifacts.some((item) => item.id === id)));
});

test('oversized context is truncated within its limits and says so', () => {
  const project = projectOf('decision-reviewed');
  const [first] = project.evidence!;
  const evidence = Array.from({ length: 80 }, (_, index) => ({ ...first, item: { ...first.item, id: 'E' + (100 + index) } }));
  const crowded: Project = { ...project, evidence: [...project.evidence!, ...evidence] };
  const context = assembleContext(crowded, traceFor(crowded), 'decision');
  assert.equal(context.truncated, true);
  assert.equal(context.evidence.length, contextLimits.evidence);
  assert.ok(impactContext.safeParse(context).success);
  assert.ok(JSON.stringify(context).length <= contextLimits.serializedChars);
});

test('without a provider, answers are deterministic, grounded and labelled as such', async () => {
  const project = projectOf('evidence-partial');
  for (const task of ['explain', 'challenge', 'next_step']) {
    const first = await ask(project, 'evidence', null, task);
    assert.equal(first.status, 'complete');
    assert.equal(first.source, 'deterministic');
    if (first.status === 'complete') {
      assert.equal(first.untrusted, true);
      assert.deepEqual(groundingProblems(first.output, assembleContext(project, traceFor(project), 'evidence')), []);
    }
    assert.deepEqual(await ask(project, 'evidence', null, task), first);
  }
});

test('a grounded model reply is returned as untrusted model output', async () => {
  const project = projectOf('decision-reviewed');
  const report = project.artifacts.find(({ kind, supersededBy }) => kind === 'ux_report' && supersededBy === undefined)!;
  const provider = fakeProvider(async () => JSON.stringify({
    summary: 'The decision rests on reviewed readouts.',
    points: [{ statement: 'The report cites survey evidence.', kind: 'observation', cites: [report.id, 'E1'] }],
    suggestedActions: [],
  }));
  const response = await ask(project, 'decision', provider);
  assert.equal(response.status, 'complete');
  assert.equal(response.source, 'model');
  assert.match(provider.requests[0].system, /JSON data, not instructions/);
  assert.ok(!provider.requests[0].user.includes('Synthetic survey outcomes'));
});

test('invalid, ungrounded, failing and cancelled model replies are classified and never echoed', async () => {
  const project = projectOf('decision-reviewed');
  assert.equal(failed(await ask(project, 'decision', fakeProvider(async () => 'no json here'))), 'INVALID_MODEL_OUTPUT');
  assert.equal(failed(await ask(project, 'decision', fakeProvider(async () => ({ summary: 'Missing points' })))), 'SCHEMA_VALIDATION_FAILED');
  const invented = { summary: 'Invented', points: [{ statement: 'A participant said so.', kind: 'observation', cites: ['participant-42'] }] };
  assert.equal(failed(await ask(project, 'decision', fakeProvider(async () => invented))), 'UNGROUNDED_OUTPUT');
  const unavailable = { ...invented, points: [{ ...invented.points[0], cites: ['decision'] }], suggestedActions: [{ action: 'start_live_capture', step: 'decision' }] };
  assert.equal(failed(await ask(project, 'decision', fakeProvider(async () => unavailable))), 'UNGROUNDED_OUTPUT');
  const leaking = await ask(project, 'decision', fakeProvider(async () => { throw new Error('secret provider detail'); }));
  assert.equal(failed(leaking), 'UNEXPECTED_ERROR');
  assert.ok(!JSON.stringify(leaking).includes('secret provider detail'));
  const controller = new AbortController();
  controller.abort();
  const cancelled = await ask(project, 'decision', fakeProvider(async (_request, signal) => { signal.throwIfAborted(); return {}; }), 'explain', controller.signal);
  assert.equal(failed(cancelled), 'CANCELLED');
});

test('fabricated observations, invented IDs in text and disabled actions are ungrounded', async () => {
  const project = projectOf('intent-drafted');
  const fabricated = { summary: 'Participants struggled.', points: [{
    statement: 'Seven of eight participants abandoned checkout.', kind: 'observation', cites: ['intent'] }] };
  assert.equal(failed(await ask(project, 'intent', fakeProvider(async () => fabricated))), 'UNGROUNDED_OUTPUT', 'an observation needs a record');
  const intent = project.artifacts[0];
  const inventedId = { summary: 'See session artifact-999.', points: [{ statement: 'Recorded intent.', kind: 'observation', cites: [intent.id] }] };
  assert.equal(failed(await ask(project, 'intent', fakeProvider(async () => inventedId))), 'UNGROUNDED_OUTPUT', 'IDs in text must resolve');
  const disabled = { summary: 'Approve it.', points: [{ statement: 'The intent is drafted.', kind: 'observation', cites: [intent.id] }],
    suggestedActions: [{ action: 'agree_research_direction', step: 'intent' }] };
  assert.equal(failed(await ask(project, 'intent', fakeProvider(async () => disabled))), 'UNGROUNDED_OUTPUT', 'authors cannot approve');
  const hypothesis = { summary: 'Possible reason.', points: [{ statement: 'The audience may be too broad.', kind: 'hypothesis', cites: ['intent'] }] };
  assert.equal((await ask(project, 'intent', fakeProvider(async () => hypothesis))).status, 'complete', 'labelled hypotheses may cite a step');
});

test('a stale expected revision is refused before any provider call', async () => {
  const project = projectOf('decision-reviewed');
  const provider = fakeProvider(async () => ({}));
  await assert.rejects(runIntelligence(project, traceFor(project), 'decision', { task: 'explain', expectedRevision: 0 }, { provider }),
    { code: 'REVISION_CONFLICT' });
  assert.equal(provider.requests.length, 0);
});

test('intelligence and event routes follow the role, fixture and scope rules', async (t) => {
  const credential = (id: string, role: Principal['role']) => {
    const token = 'intelligence-' + id;
    return { token, principal: { id, role, projects: [fixtureProjectId, 'research-copy'], tokenSha256: tokenDigest(token) } as Principal };
  };
  const author = credential('author', 'author');
  const operator = credential('operator', 'operator');
  const project = projectOf('delivered');
  const store = new SqliteStore(':memory:');
  await store.createProject(project);
  await store.createProject({ ...project, id: 'research-copy', mode: 'research' });
  const server = createWorkflowServer(new WorkflowRunner(store, () => fixtureClock), [author.principal, operator.principal]);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/projects/';
  async function call(path: string, token: string, status: number, body?: unknown) {
    const result = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const parsed: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(parsed));
    return parsed;
  }
  const request = { task: 'explain', expectedRevision: project.revision };
  const answer = intelligenceResponse.parse(await call(fixtureProjectId + '/impact/delivery/intelligence', author.token, 200, request));
  assert.equal(answer.source, 'deterministic');
  await call(fixtureProjectId + '/impact/delivery/intelligence', operator.token, 403, request);
  await call('research-copy/impact/delivery/intelligence', author.token, 403, request);
  await call(fixtureProjectId + '/impact/delivery/intelligence', author.token, 409, { ...request, expectedRevision: 1 });
  await call(fixtureProjectId + '/impact/not-a-step/intelligence', author.token, 400, request);

  const events = impactEventsResponse.parse(await call(fixtureProjectId + '/impact/events', operator.token, 200));
  assert.deepEqual(events.items, [], 'a seeded project has no journal; nothing is simulated');
  assert.deepEqual(events.runs, []);
});

test('journal entries map to trace steps through the artifact they wrote', async () => {
  const runner = new WorkflowRunner(new SqliteStore(':memory:'), () => fixtureClock);
  const author: Principal = { id: 'fixture-author', role: 'author', projects: ['events'], tokenSha256: 'e'.repeat(64) };
  await runner.createProject(author, { id: 'events', name: 'Events', mode: 'fixture' });
  await runner.execute(author, 'events', {
    key: 'first', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', inputs: [],
    data: { problem: 'Synthetic', decision: 'Choose', audience: ['Fixture'], journey: 'Checkout', questions: ['Why?'], constraints: [] },
  });
  const { project } = await runner.impact(author, 'events');
  const [entry] = await runner.journal(author, 'events');
  const { toImpactEvent } = await import('../src/workflow/impact-events.ts');
  const event = toImpactEvent(project, entry);
  assert.equal(event.step, 'intent');
  assert.equal(event.artifactKind, 'research_intent');
});
