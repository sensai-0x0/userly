import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { assistanceResponse, gateResultSchema, phases, registeredEvidence } from '../src/workflow/contracts.ts';
import {
  artifactPage, auditPage, commandResponse, healthResponse, journalPage, lineageResponse, phaseDetail, projectSummary, revisionTarget,
} from '../src/workflow/http-contracts.ts';

test('fixture HTTP commands preserve revision, scope and role contracts and expose redacted, paginated lineage', async (t) => {
  function credential(id: string, role: Principal['role'], projects: Principal['projects']) {
    const token = 'test-credential-' + id;
    return { token, principal: { id, role, projects, tokenSha256: tokenDigest(token) } };
  }
  const author = credential('author', 'author', ['fixture', 'research']);
  const reviewer = credential('reviewer', 'reviewer', ['fixture']);
  const outsider = credential('outsider', 'author', ['other']);
  const store = new SqliteStore(':memory:');
  const runner = new WorkflowRunner(store, () => '2026-01-01T00:00:00.000Z');
  let modelCalls = 0;
  const server = createWorkflowServer(runner, [author.principal, reviewer.principal, outsider.principal], {
    name: 'Fixture model', source: 'model',
    async suggest(context) {
      assert.deepEqual(Object.keys(context).sort(), ['gate', 'next', 'phase', 'stale', 'state', 'status']);
      modelCalls++;
      if (modelCalls === 2) return { unexpected: 'Potentially sensitive provider field' };
      if (modelCalls === 3) throw new Error('Potentially sensitive provider failure');
      return {
        suggestions: ['Check the research scope.'], openQuestions: [], decisionSummary: 'The phase requires a pinned source.',
        considerations: ['Use authorised scope.'],
      };
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1';

  async function request(path: string, token: string | undefined, status: number, body?: unknown) {
    const result = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
    const response: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(response));
    return response;
  }

  const project = '/projects/fixture';
  assert.equal(healthResponse.parse(await request('/health', undefined, 200)).status, 'ok');
  const catalog = await request('/contracts', undefined, 200) as { prefix: string };
  assert.equal(catalog.prefix, '/api/v1');
  await request(project, undefined, 401);
  await request(project, outsider.token, 403);
  await request('/projects', reviewer.token, 403, { id: 'fixture', name: 'Synthetic journey', mode: 'fixture' });
  await request('/projects', author.token, 400, { id: 'research', name: 'Existing study', mode: 'research' });
  await runner.createProject(author.principal, { id: 'research', name: 'Existing study', mode: 'research' });
  await request('/projects/research', author.token, 200);
  await request('/projects/research/assess', author.token, 403, {});
  await request('/projects/research/commands', author.token, 403, {});

  const created = projectSummary.parse(await request('/projects', author.token, 201, {
    id: 'fixture', name: 'Synthetic journey', mode: 'fixture',
  }));
  assert.equal(created.project.revision, 0);
  assert.deepEqual(created.phases.map(({ phase }) => phase), [...phases]);
  assert.equal(created.counts.activeArtifacts, 0);
  const phase = phaseDetail.parse(await request(project + '/phases/context', author.token, 200));
  assert.deepEqual(phase.actions.map((action) => action.action), ['record_snapshot']);

  const record = {
    key: 'record-fixture', expectedRevision: 0, phase: 'context', action: 'record_snapshot',
    data: {
      repository: 'example/fixture', commit: 'a'.repeat(40), journey: 'Synthetic checkout',
      objective: null, scopeRef: 'fixture-scope', coverage: 'partial', gaps: ['Fixture input'],
    },
  };
  const assess = (token: string, command: unknown) => request(project + '/assess', token, 200, command).then((body) => gateResultSchema.parse(body));
  assert.equal((await assess(author.token, record)).status, 'PASS');
  assert.equal((await assess(reviewer.token, record)).status, 'BLOCK');
  assert.equal((await assess(author.token, { ...record, action: 'constructor' })).status, 'HOLD');
  assert.equal(projectSummary.parse(await request(project, author.token, 200)).project.revision, 0);

  const execute = (token: string, command: unknown) => request(project + '/commands', token, 200, command).then((body) => commandResponse.parse(body));
  const results = await Promise.all([execute(author.token, record), execute(author.token, record)]);
  assert.deepEqual(results.map(({ replayed }) => replayed).sort(), [false, true]);
  assert.ok(results.every(({ summary }) => summary.project.revision === 1));
  await request(project + '/commands', reviewer.token, 409, record);

  const firstList = artifactPage.parse(await request(project + '/artifacts?kind=snapshot&phase=context&limit=1', author.token, 200));
  assert.equal(firstList.items.length, 1);
  assert.equal(firstList.nextBeforeRevision, null);
  const artifact = firstList.items[0];
  assert.equal('data' in artifact, false);
  const target = revisionTarget.parse(await request(project + '/revision-targets/' + artifact.id, author.token, 200));
  assert.deepEqual(target.replacement, record.data);
  await request(project + '/revision-targets/' + artifact.id, reviewer.token, 403);
  const review = {
    key: 'review-fixture', expectedRevision: 1, phase: 'context', action: 'review_snapshot',
    data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Independent synthetic review' },
  };
  await request(project + '/commands', author.token, 403, review);
  assert.equal((await execute(reviewer.token, review)).summary.counts.completePhases, 1);

  const downstream = {
    key: 'draft-design', expectedRevision: 2, phase: 'design', action: 'draft_design_brief', inputs: [artifact.id],
    data: {
      decision: 'Synthetic decision', journey: 'Synthetic checkout', needs: ['Fixture need'],
      alternatives: ['Fixture option'], accessibility: ['Fixture checklist'], requirementIds: ['fixture-req'], evidenceGaps: [],
    },
  };
  const next = await execute(author.token, downstream);
  assert.equal(next.summary.counts.activeArtifacts, 2);
  const lineage = lineageResponse.parse(await request(project + '/artifacts/' + artifact.id, author.token, 200));
  assert.equal(lineage.artifact.review?.actor, reviewer.principal.id);
  assert.deepEqual(lineage.dependents.map(({ id }) => id), [next.entry.outcome.artifactId]);
  assert.equal('data' in lineage.artifact, false);

  const list = artifactPage.parse(await request(project + '/artifacts?limit=1', author.token, 200));
  assert.equal(list.items[0].id, next.entry.outcome.artifactId);
  assert.equal(list.nextBeforeRevision, 3);
  assert.deepEqual(artifactPage.parse(await request(project + '/artifacts?beforeRevision=3', author.token, 200)).items.map(({ id }) => id), [artifact.id]);
  await request(project + '/artifacts?phase=context&phase=design', author.token, 400);
  await request(project + '/artifacts?limit=500', author.token, 400);

  const history = journalPage.parse(await request(project + '/journal?limit=1', author.token, 200));
  assert.equal(history.nextAfter, 1);
  assert.equal(history.items[0].revision, 1);
  assert.equal('key' in history.items[0], false);
  assert.equal('payloadDigest' in history.items[0], false);
  const tail = journalPage.parse(await request(project + '/journal?after=1&limit=3', author.token, 200));
  assert.deepEqual(tail.items.map(({ revision }) => revision), [2, 3]);
  assert.equal(tail.nextAfter, null);
  await request(project + '/audit', author.token, 403);
  const audit = auditPage.parse(await request(project + '/audit?limit=1', reviewer.token, 200));
  assert.equal(audit.items[0].code, 'IDEMPOTENCY_CONFLICT');
  assert.equal(audit.nextAfter, 1);
  const remaining = auditPage.parse(await request(project + '/audit?after=1', reviewer.token, 200));
  assert.deepEqual(remaining.items.map(({ code }) => code), ['ROLE_DENIED']);
  assert.equal(remaining.nextAfter, null);

  const assistance = { phase: 'design', expectedRevision: 3 };
  await request(project + '/assistance', outsider.token, 403, assistance);
  await request(project + '/assistance', author.token, 409, { ...assistance, expectedRevision: 2 });
  assert.equal(modelCalls, 0);
  const guidance = assistanceResponse.parse(await request(project + '/assistance', author.token, 200, assistance));
  assert.equal(guidance.trace.source, 'model');
  assert.equal(guidance.trace.revision, 3);
  assert.deepEqual(guidance.trace.steps.map(({ outcome }) => outcome), ['complete', 'complete', 'complete']);
  assert.equal(guidance.status === 'complete' && guidance.output.decisionSummary, 'The phase requires a pinned source.');
  for (const code of ['INVALID_OUTPUT', 'PROVIDER_FAILED']) {
    const failure = assistanceResponse.parse(await request(project + '/assistance', author.token, 200, assistance));
    assert.equal(failure.status === 'failed' && failure.code, code);
    assert.equal(failure.trace.steps.at(-1)?.outcome, 'failed');
    assert.equal(JSON.stringify(failure).includes('Potentially sensitive'), false);
  }
  assert.equal(projectSummary.parse(await request(project, author.token, 200)).project.revision, 3);
  const item = { id: 'E1', kind: 'survey', source: 'survey:fixture:checkout', summary: 'Synthetic results', confidence: 'low' };
  await request(project + '/evidence/E1', author.token, 404);
  const registration = { key: 'register-fixture-evidence', expectedRevision: 3, phase: 'survey', action: 'register_evidence', data: item };
  const registered = await execute(author.token, registration);
  const evidence = registeredEvidence.parse(await request(project + '/evidence/E1', reviewer.token, 200));
  assert.deepEqual(evidence.item, item);
  assert.equal(evidence.revision, registered.entry.revision);
  await request(project + '/evidence/E1', outsider.token, 403);
  await request('/projects/research/evidence/E1', author.token, 404);
});
