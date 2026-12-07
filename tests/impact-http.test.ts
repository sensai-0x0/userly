// v1.1 backend phase 3: the Product Impact trace over the local HTTP API (BE-H07–H09).
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { buildScenarios, fixtureClock, fixtureProjectId } from '../server/impact-fixtures.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { impactStepResponse, projectSummary } from '../src/workflow/http-contracts.ts';
import { impactTrace } from '../src/workflow/impact.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';

function credential(id: string, role: Principal['role'], projects: Principal['projects']) {
  const token = 'impact-credential-' + id;
  return { token, principal: { id, role, projects, tokenSha256: tokenDigest(token) } as Principal };
}

test('the impact routes serve the derived trace read-only, scoped and uncached', async (t) => {
  const author = credential('author', 'author', [fixtureProjectId]);
  const operator = credential('operator', 'operator', '*');
  const outsider = credential('outsider', 'author', ['other-project']);
  const project = (await buildScenarios()).find(({ name }) => name === 'delivered')!.project;
  const store = new SqliteStore(':memory:');
  await store.createProject(project);
  const server = createWorkflowServer(new WorkflowRunner(store, () => fixtureClock), [author.principal, operator.principal, outsider.principal]);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/projects/' + fixtureProjectId;

  async function request(path: string, token: string | undefined, status: number, method = 'GET') {
    const result = await fetch(base + path, {
      method, headers: token ? { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } : {},
      body: method === 'GET' ? undefined : '{}',
    });
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
    const body: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(body));
    return body;
  }

  const trace = impactTrace.parse(await request('/impact', author.token, 200));
  assert.deepEqual(trace, deriveTrace(project, { now: fixtureClock, role: 'author' }));
  assert.equal(trace.evaluatedAt, fixtureClock);

  const asOperator = impactTrace.parse(await request('/impact', operator.token, 200));
  assert.equal(asOperator.role, 'operator');
  assert.ok(asOperator.nodes.flatMap(({ actions }) => actions).every(({ enabled }) => !enabled));

  await request('/impact', undefined, 401);
  assert.equal((await request('/impact', outsider.token, 403) as { code: string }).code, 'SCOPE_DENIED');
  await request('/impact/outcome', outsider.token, 403);

  const outcome = impactStepResponse.parse(await request('/impact/outcome', author.token, 200));
  assert.equal(outcome.node.step, 'outcome');
  const plan = outcome.lineage.find(({ artifactId }) => outcome.node.artifacts.some((item) => item.id === artifactId && item.kind === 'live_plan'))!;
  const report = project.artifacts.find(({ kind, supersededBy }) => kind === 'ux_report' && supersededBy === undefined)!;
  assert.ok(plan.inputs.some(({ id }) => id === report.id), 'the plan links back to the decision it measures');
  assert.equal(plan.href, '/api/v1/projects/' + fixtureProjectId + '/artifacts/' + plan.artifactId);
  assert.deepEqual(plan.unresolvedInputs, []);

  assert.equal((await request('/impact/not-a-step', author.token, 400) as { code: string }).code, 'INVALID_CONTRACT');
  await request('/impact/outcome/extra', author.token, 404);
  await request('/impact', author.token, 404, 'POST');

  const summary = projectSummary.parse(await request('', author.token, 200));
  assert.equal(summary.project.revision, project.revision, 'existing routes are unchanged');
  const after = impactTrace.parse(await request('/impact', author.token, 200));
  assert.equal(after.revision, project.revision, 'reading the trace never writes');
});

test('the contract catalog publishes the impact contract and response schemas', async (t) => {
  const server = createWorkflowServer(new WorkflowRunner(new SqliteStore(':memory:')), []);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const catalog = await (await fetch('http://127.0.0.1:' + address.port + '/api/v1/contracts')).json() as {
    impact: { version: string }; responses: Record<string, unknown>;
  };
  assert.equal(catalog.impact.version, 'impact-1');
  assert.ok(catalog.responses.impact && catalog.responses.impactStep);
});
