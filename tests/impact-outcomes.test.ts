// v1.1 backend phase 6: outcome measurements (BE-M11). Measurements are manual, synthetic and
// stored outside the workflow-3 project body. They show association unless a reviewed controlled
// comparison is named.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { buildScenarios, fixtureAuthor, fixtureClock, fixtureProjectId, fixtureReviewer } from '../server/impact-fixtures.ts';
import { MemoryOutcomeStore } from '../server/outcome-store.ts';
import { SqliteOutcomeStore, outcomeMigrations } from '../server/outcome-sqlite-store.ts';
import { OutcomeService } from '../server/outcomes.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';
import { impactTrace } from '../src/workflow/impact.ts';
import { outcomeView, outcomesResponse, type OutcomeMeasurement } from '../src/workflow/outcomes.ts';

const scenarios = await buildScenarios();
const delivered = scenarios.find(({ name }) => name === 'delivered')!.project;
const measurement = (overrides: Record<string, unknown> = {}) => ({
  key: 'completion-week-1', metric: 'Completion', value: 1,
  period: { from: '2025-12-25T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' },
  source: 'fixture', limitations: ['Synthetic fixture count'], ...overrides,
});

async function service(project: Project = delivered) {
  const projects = new MemoryStore();
  await projects.createProject(project);
  const store = new MemoryOutcomeStore();
  return { store, outcomes: new OutcomeService({ store, runner: new WorkflowRunner(projects, () => fixtureClock), now: () => fixtureClock }) };
}

const outcomeNode = (project: Project, measurements: readonly OutcomeMeasurement[]) =>
  deriveTrace(project, { now: fixtureClock, role: 'author', measurements }).nodes.find(({ step }) => step === 'outcome')!;

test('without measurements the target comes from the reviewed experiment and the outcome stays unmeasured', () => {
  const view = outcomesResponse.parse(outcomeView(delivered, []));
  assert.deepEqual(view.target && { metric: view.target.metric, threshold: view.target.threshold, direction: view.target.direction },
    { metric: 'Completion', threshold: 1, direction: 'at_least' });
  assert.equal(view.status, 'NO_MEASUREMENTS');
  const node = outcomeNode(delivered, []);
  assert.equal(node.readiness, 'BLOCKED');
  assert.ok(node.blockers.some(({ code }) => code === 'NOT_CONNECTED'));
});

test('a manual measurement that meets the target finishes the outcome as an association, not a cause', async () => {
  const { outcomes } = await service();
  const record = await outcomes.record(fixtureAuthor, fixtureProjectId, measurement());
  assert.equal(record.attribution, 'association');
  const view = outcomesResponse.parse(await outcomes.view(fixtureAuthor, fixtureProjectId));
  assert.equal(view.status, 'MET');
  assert.match(view.claim, /association/i);
  assert.doesNotMatch(view.claim, /caused/i);
  const node = outcomeNode(delivered, view.measurements);
  assert.equal(node.execution, 'FINISHED');
  assert.equal(node.integration, 'DEGRADED');
  assert.equal(node.evidenceSupport, 'SUPPORTED');
  assert.match(node.because.evidenceSupport, /association/i);
  assert.ok(!node.blockers.some(({ code }) => code === 'NOT_CONNECTED'));
  assert.ok(impactTrace.safeParse(deriveTrace(delivered, { now: fixtureClock, role: 'author', measurements: view.measurements })).success);
});

test('a measurement that misses the target contradicts the expected outcome', async () => {
  const { outcomes } = await service();
  await outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ value: 0 }));
  const view = await outcomes.view(fixtureAuthor, fixtureProjectId);
  assert.equal(view.status, 'NOT_MET');
  assert.equal(outcomeNode(delivered, view.measurements).evidenceSupport, 'CONTRADICTORY');
});

test('causal claims are refused because no workflow-3 record captures a controlled comparison', async () => {
  const { outcomes, store } = await service();
  await assert.rejects(outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ attribution: 'controlled_comparison' })),
    { code: 'INVALID_CONTRACT' });
  const readout = delivered.artifacts.find(({ kind, supersededBy }) => kind === 'usability_readout' && supersededBy === undefined)!;
  await assert.rejects(outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ attribution: 'controlled_comparison', comparisonRef: readout.id })),
    { code: 'COMPARISON_UNSUPPORTED' });
  assert.deepEqual(await store.list(fixtureProjectId), []);
  const stored = { ...(await outcomes.record(fixtureAuthor, fixtureProjectId, measurement())), attribution: 'controlled_comparison' as const, comparisonRef: readout.id };
  assert.match(outcomeView(delivered, [stored]).claim, /association with the change, not cause/, 'even a stored causal attribution reads as association');
});

test('outcome payload values and future-dated measurements are refused', async () => {
  const { outcomes } = await service();
  await assert.rejects(outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ period: { from: '2026-01-01T00:00:00.000Z', to: '2026-02-01T00:00:00.000Z' } })),
    { code: 'PERIOD_IN_FUTURE' });
  const operator: Principal = { ...fixtureAuthor, id: 'operator', role: 'operator' };
  await assert.rejects(outcomes.view(operator, fixtureProjectId), { code: 'ROLE_DENIED' });
  const research = await service({ ...delivered, mode: 'research' });
  await assert.rejects(research.outcomes.view(fixtureAuthor, fixtureProjectId), { code: 'PAYLOAD_UNAVAILABLE' });
  assert.equal((await outcomes.view(fixtureReviewer, fixtureProjectId)).status, 'NO_MEASUREMENTS');
});

test('only fixture authors record measurements; retries are idempotent and key reuse is refused', async () => {
  const { outcomes, store } = await service();
  await assert.rejects(outcomes.record(fixtureReviewer, fixtureProjectId, measurement()), { code: 'ROLE_DENIED' });
  const operator: Principal = { ...fixtureAuthor, id: 'operator', role: 'operator' };
  await assert.rejects(outcomes.record(operator, fixtureProjectId, measurement()), { code: 'ROLE_DENIED' });
  const outsider: Principal = { ...fixtureAuthor, projects: ['elsewhere'] };
  await assert.rejects(outcomes.record(outsider, fixtureProjectId, measurement()), { code: 'SCOPE_DENIED' });
  await assert.rejects(outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ period: { from: '2026-01-08T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' } })),
    { code: 'INVALID_CONTRACT' });
  const first = await outcomes.record(fixtureAuthor, fixtureProjectId, measurement());
  assert.deepEqual(await outcomes.record(fixtureAuthor, fixtureProjectId, measurement()), first);
  await assert.rejects(outcomes.record(fixtureAuthor, fixtureProjectId, measurement({ value: 2 })), { code: 'IDEMPOTENCY_CONFLICT' });
  assert.equal((await store.list(fixtureProjectId)).length, 1);

  const research = await service({ ...delivered, mode: 'research' });
  await assert.rejects(research.outcomes.record(fixtureAuthor, fixtureProjectId, measurement()), { code: 'RESEARCH_WRITE_UNAVAILABLE' });
});

test('outcome measurements persist in their own versioned SQLite component', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'userly-outcomes-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'workflow.sqlite');
  const projects = new SqliteStore(path);
  await projects.createProject(delivered);
  const first = new SqliteOutcomeStore(path);
  const recorded = await new OutcomeService({ store: first, runner: new WorkflowRunner(projects, () => fixtureClock), now: () => fixtureClock })
    .record(fixtureAuthor, fixtureProjectId, measurement());
  await first.close();
  const reopened = new SqliteOutcomeStore(path);
  assert.deepEqual(await reopened.list(fixtureProjectId), [recorded]);
  await reopened.close();
  await projects.close();
  const db = new DatabaseSync(path);
  assert.equal((db.prepare("SELECT version FROM schema_version WHERE component = 'outcomes'").get() as { version: number }).version, outcomeMigrations.length);
  const check = new SqliteStore(path);
  assert.deepEqual(await check.findProject(fixtureProjectId), JSON.parse(JSON.stringify(delivered)), 'the workflow-3 project body is untouched');
  await check.close();
  db.prepare("UPDATE schema_version SET version = 99 WHERE component = 'outcomes'").run();
  db.close();
  assert.throws(() => new SqliteOutcomeStore(path), /newer Userly version/);
});

test('outcome routes record and read measurements, and the trace reflects them', async (t) => {
  const token = 'outcome-author-credential';
  const author: Principal = { ...fixtureAuthor, tokenSha256: tokenDigest(token) };
  const projects = new SqliteStore(':memory:');
  await projects.createProject(delivered);
  const runner = new WorkflowRunner(projects, () => fixtureClock);
  const outcomes = new OutcomeService({ store: new MemoryOutcomeStore(), runner, now: () => fixtureClock });
  const server = createWorkflowServer(runner, [author], null, null, undefined, null, null, { outcomes });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await projects.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const call = async (path: string, status: number, body?: unknown) => {
    const result = await fetch('http://127.0.0.1:' + address.port + '/api/v1/projects/' + fixtureProjectId + '/impact' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const parsed: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(parsed));
    return parsed;
  };
  assert.equal(outcomesResponse.parse(await call('/outcomes', 200)).status, 'NO_MEASUREMENTS');
  await call('/outcomes', 201, measurement());
  assert.equal(outcomesResponse.parse(await call('/outcomes', 200)).status, 'MET');
  const trace = impactTrace.parse(await call('', 200));
  assert.equal(trace.nodes.find(({ step }) => step === 'outcome')!.execution, 'FINISHED');
});
