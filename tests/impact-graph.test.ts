// v1.1 backend phase 5: relationships, evidence assessment, change detection and propagation,
// governance preview and delivery records (BE-M01, M02, M07–M10).
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { buildScenarios, fixtureClock, fixtureProjectId, type ScenarioName } from '../server/impact-fixtures.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import type { Artifact, ArtifactKind, Project } from '../src/workflow/contracts.ts';
import { deliveryRecords, deliveryResponse } from '../src/workflow/impact-delivery.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';
import {
  affectedBy, affectedResponse, changesOf, changesResponse, relationships, relationshipsResponse,
} from '../src/workflow/impact-graph.ts';
import type { TraceStep } from '../src/workflow/impact.ts';

const scenarios = await buildScenarios();
const projectOf = (name: ScenarioName): Project => scenarios.find((item) => item.name === name)!.project;
const support = (project: Project, step: TraceStep, now = fixtureClock) =>
  deriveTrace(project, { now, role: 'author' }).nodes.find((node) => node.step === step)!;
const active = (project: Project, kind: ArtifactKind): Artifact =>
  project.artifacts.findLast((item) => item.kind === kind && item.supersededBy === undefined)!;

test('a reviewed PMF signal below its threshold contradicts the assumption', () => {
  const node = support(projectOf('assumption-contradicted'), 'assumptions');
  assert.equal(node.evidenceSupport, 'CONTRADICTORY');
  assert.match(node.because.evidenceSupport, /threshold/);
});

test('assumptions, decisions and engineering changes are assessed against reviewed evidence', () => {
  assert.equal(support(projectOf('empty'), 'assumptions').evidenceSupport, 'UNASSESSED');
  assert.equal(support(projectOf('evidence-partial'), 'assumptions').evidenceSupport, 'UNASSESSED', 'a signal awaiting review is not assessed');
  const reviewed = projectOf('decision-reviewed');
  assert.equal(support(reviewed, 'assumptions').evidenceSupport, 'SUPPORTED');
  assert.equal(support(reviewed, 'decision').evidenceSupport, 'SUPPORTED');
  assert.equal(support(reviewed, 'engineering_change').evidenceSupport, 'UNASSESSED', 'no follow-up implements the decision yet');
  assert.equal(support(projectOf('delivered'), 'engineering_change').evidenceSupport, 'SUPPORTED');
  assert.notEqual(support(reviewed, 'decision', '2026-03-01T00:00:00.000Z').evidenceSupport, 'SUPPORTED', 'expired consent');
  for (const step of ['intent', 'research_plan', 'delivery', 'outcome'] as const) {
    assert.equal(support(reviewed, step).evidenceSupport, 'UNASSESSED', step);
  }
});

test('typed relationships cover every recorded input and revision, with no cycles or dangling references', () => {
  const project = projectOf('delivered');
  const graph = relationshipsResponse.parse(relationships(project));
  const report = active(project, 'ux_report');
  const survey = active(project, 'survey_readout');
  assert.ok(graph.edges.some((edge) => edge.from === survey.id && edge.to === report.id && edge.type === 'evidences'));
  assert.ok(graph.edges.some((edge) => edge.from === report.id && edge.to === active(project, 'followup_draft').id && edge.type === 'implements'));
  assert.ok(graph.edges.some((edge) => edge.to === active(project, 'live_plan').id && edge.type === 'measures'));
  const inputs = project.artifacts.reduce((total, item) => total + item.inputs.length, 0);
  assert.equal(graph.edges.filter(({ type }) => type !== 'revises').length, inputs);
  assert.deepEqual(graph.cycles, []);
  assert.deepEqual(graph.unresolved, []);

  const revised = relationshipsResponse.parse(relationships(projectOf('intent-revised')));
  const intent = active(projectOf('intent-revised'), 'research_intent');
  assert.ok(revised.edges.some((edge) => edge.type === 'revises' && edge.from === intent.revises && edge.to === intent.id));
});

test('tampered references are reported as cycles and unresolved inputs, never followed', () => {
  const project = projectOf('decision-reviewed');
  const survey = active(project, 'survey_readout');
  const pmf = active(project, 'pmf_readout');
  const tampered: Project = {
    ...project,
    artifacts: project.artifacts.map((item) => (item.id === survey.id ? { ...item, inputs: [...item.inputs, pmf.id, 'missing-artifact'] } : item)),
  };
  const graph = relationships(tampered);
  assert.ok(graph.cycles.some((cycle) => cycle.includes(survey.id) && cycle.includes(pmf.id)));
  assert.deepEqual(graph.unresolved, [{ artifactId: survey.id, input: 'missing-artifact' }]);
  assert.ok(affectedBy(tampered, survey.id).affected.length > 0, 'traversal terminates on a cycle');
});

test('a change to evidence lists every affected downstream artifact with its path and the governance it needs', () => {
  const project = projectOf('delivered');
  const survey = active(project, 'survey_readout');
  const result = affectedResponse.parse(affectedBy(project, survey.id));
  const kinds = new Set(result.affected.map(({ kind }) => kind));
  for (const kind of ['pmf_readout', 'ux_report', 'followup_draft', 'live_plan'] as const) assert.ok(kinds.has(kind), kind);
  assert.ok(result.affected.every(({ path }) => path[0] === survey.id && path.length >= 2));
  assert.ok(result.steps.includes('decision') && result.steps.includes('outcome'));
  assert.equal(result.governance.command, 'revise_artifact');
  assert.equal(result.governance.reviewBy, 'independent human reviewer');
  assert.throws(() => affectedBy(project, 'not-an-artifact'), { code: 'ARTIFACT_NOT_FOUND' });
});

test('change detection lists the fields a revision changed without exposing values', () => {
  const project = projectOf('intent-revised');
  const intent = active(project, 'research_intent');
  const changes = changesResponse.parse(changesOf(project, intent.id));
  assert.equal(changes.previous, intent.revises);
  assert.deepEqual(changes.changed, [{ path: 'decision', change: 'changed' }]);
  assert.ok(!JSON.stringify(changes).includes('returning customers'));
  assert.throws(() => changesOf(project, active(project, 'snapshot')?.id ?? project.artifacts[1].id), { code: 'NO_PREVIOUS_REVISION' });
});

test('relationship, delivery, change and impact routes are scoped reads with clear lookup errors', async (t) => {
  const token = 'graph-reader-credential';
  const reader: Principal = { id: 'reader', role: 'operator', projects: [fixtureProjectId], tokenSha256: tokenDigest(token) };
  const project = projectOf('intent-revised');
  const store = new SqliteStore(':memory:');
  await store.createProject(project);
  const server = createWorkflowServer(new WorkflowRunner(store, () => fixtureClock), [reader]);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const get = async (path: string, status: number) => {
    const result = await fetch('http://127.0.0.1:' + address.port + '/api/v1/projects/' + fixtureProjectId + '/impact' + path,
      { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
    const body: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(body));
    return body;
  };
  relationshipsResponse.parse(await get('/relationships', 200));
  assert.equal((await get('/delivery', 403) as { code: string }).code, 'ROLE_DENIED', 'operators never see payload values');
  const intent = active(project, 'research_intent');
  changesResponse.parse(await get('/artifacts/' + intent.id + '/changes', 200));
  affectedResponse.parse(await get('/artifacts/' + intent.id + '/affected', 200));
  assert.equal((await get('/artifacts/missing-artifact/affected', 404) as { code: string }).code, 'ARTIFACT_NOT_FOUND');
  assert.equal((await get('/artifacts/' + intent.revises + '/changes', 409) as { code: string }).code, 'NO_PREVIOUS_REVISION');
  await get('/artifacts/' + intent.id, 404);
});

test('delivery records carry commits, environments and verification outcomes only from recorded artifacts', () => {
  assert.deepEqual(deliveryRecords(projectOf('empty')).records, []);
  const result = deliveryResponse.parse(deliveryRecords(projectOf('delivered')));
  const build = result.records.find(({ kind }) => kind === 'build_receipt')!;
  assert.equal(build.commit, 'a'.repeat(40));
  assert.deepEqual(build.verification, [{ check: 'Checkout smoke', outcome: 'pass', evidenceRef: 'E2' }]);
  assert.equal(result.records.find(({ kind }) => kind === 'deployment_receipt')?.environment, 'test');
  assert.equal(result.pinnedCommit, 'a'.repeat(40));
  assert.equal(result.tracker, 'NOT_CONNECTED');
});
