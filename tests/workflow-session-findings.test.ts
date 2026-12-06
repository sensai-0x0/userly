// ADR 0004: the workflow server is the only owner of principals and findings. These checks cover
// the session endpoint that other services use to resolve a bearer token, the operator role and
// the findings read model built from active ux_report artifacts.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { hashPayload } from '../server/digest.ts';
import { createProject } from '../server/gate.ts';
import { createWorkflowServer } from '../server/http.ts';
import { listFindings } from '../server/read-model.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import type { Artifact, Project } from '../src/workflow/contracts.ts';
import { findingsResponse, projectSummary, sessionResponse } from '../src/workflow/http-contracts.ts';

const at = '2026-01-01T00:00:00.000Z';

function credential(id: string, role: Principal['role'], projects: Principal['projects']) {
  const token = 'test-credential-' + id;
  return { token, principal: { id, role, projects, tokenSha256: tokenDigest(token) } };
}

function report(id: string, revision: number, findingIds: readonly string[]): Artifact {
  const data = {
    decision: 'Decide whether to rebuild search filters.',
    findings: findingIds.map((findingId) => ({
      id: findingId, observation: 'Filters reset after each search.', interpretation: 'Participants lose work.',
      confidence: 'medium' as const, evidenceRefs: ['usability-readout-1'],
    })),
    limitations: ['Synthetic fixture.'], recommendations: ['Persist filter state.'],
  };
  return {
    id, kind: 'ux_report', phase: 'synthesis', revision, author: 'author', inputs: [], data, createdAt: at,
    digest: hashPayload({ project: 'fixture', phase: 'synthesis', kind: 'ux_report', data, inputs: [], revision }),
  };
}

function withReports(...artifacts: Artifact[]): Project {
  const project = createProject({ id: 'fixture', name: 'Synthetic journey', mode: 'fixture' });
  return { ...project, revision: artifacts.length, artifacts };
}

test('findings come only from active ux_report artifacts and are approved only at the reviewed digest', () => {
  const draft = report('report-draft', 1, ['f-1']);
  const reviewed = report('report-reviewed', 2, ['f-2', 'f-3']);
  const approved = { ...reviewed, review: { actor: 'reviewer', digest: reviewed.digest, revision: 3, at } };
  const staleReview = { ...report('report-stale', 3, ['f-4']), review: { actor: 'reviewer', digest: 'a'.repeat(64), revision: 4, at } };
  const superseded = { ...report('report-old', 4, ['f-5']), supersededBy: 5 };

  const result = findingsResponse.parse(listFindings(withReports(draft, approved, staleReview, superseded), at));

  assert.deepEqual(result.items.map(({ artifactId, id, status }) => [artifactId, id, status]), [
    ['report-draft', 'f-1', 'draft'],
    ['report-reviewed', 'f-2', 'approved'],
    ['report-reviewed', 'f-3', 'approved'],
    ['report-stale', 'f-4', 'draft'],
  ]);
  assert.equal(result.items[1]?.artifactDigest, reviewed.digest);
  assert.deepEqual(result.items[1]?.evidenceRefs, ['usability-readout-1']);
});

test('a reviewed report is blocked, not approved, once an upstream consent expires or is revoked', () => {
  const readout = {
    id: 'usability-readout-1', kind: 'usability_readout', phase: 'usability', revision: 1, author: 'author', inputs: [],
    data: { consentRefs: ['consent-1'] }, createdAt: at, digest: 'b'.repeat(64),
  } as unknown as Artifact;
  const base = report('report-reviewed', 2, ['f-1']);
  const reviewedReport = { ...base, inputs: [readout.id], review: { actor: 'reviewer', digest: base.digest, revision: 3, at } };
  const consent = (expiresAt: string, revoked?: true) =>
    ({ id: 'consent-1', protocolId: 'protocol-1', authorityRef: 'ethics-1', expiresAt, phase: 'usability' as const, ...(revoked ? { revoked } : {}) });
  const project = (record: ReturnType<typeof consent>): Project => ({ ...withReports(readout, reviewedReport), consents: [record] });

  assert.equal(listFindings(project(consent('2027-01-01T00:00:00.000Z')), at).items[0]?.status, 'approved');
  assert.equal(listFindings(project(consent('2025-12-31T00:00:00.000Z')), at).items[0]?.status, 'blocked');
  assert.equal(listFindings(project(consent('2027-01-01T00:00:00.000Z', true)), at).items[0]?.status, 'blocked');
});

test('session and findings routes resolve principals once and keep operators out of gate commands', async (t) => {
  const author = credential('author', 'author', ['fixture']);
  const operator = credential('service', 'operator', '*');
  const outsider = credential('outsider', 'reviewer', ['other']);
  const store = new SqliteStore(':memory:');
  const runner = new WorkflowRunner(store, () => at);
  const server = createWorkflowServer(runner, [author.principal, operator.principal, outsider.principal]);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1';

  async function call(path: string, token: string | undefined, status: number, body?: unknown) {
    const result = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const response: unknown = await result.json();
    assert.equal(result.status, status, JSON.stringify(response));
    return response;
  }

  await call('/session', undefined, 401);
  await call('/session', 'not-a-configured-credential', 401);
  assert.deepEqual(sessionResponse.parse(await call('/session', author.token, 200)), { id: 'author', role: 'author', projects: ['fixture'] });
  assert.deepEqual(sessionResponse.parse(await call('/session', operator.token, 200)), { id: 'service', role: 'operator', projects: '*' });

  await call('/projects', operator.token, 403, { id: 'fixture', name: 'Synthetic journey', mode: 'fixture' });
  await call('/projects', author.token, 201, { id: 'fixture', name: 'Synthetic journey', mode: 'fixture' });

  const summary = projectSummary.parse(await call('/projects/fixture', operator.token, 200));
  assert.equal(summary.actorRole, 'operator');
  const command = { key: 'operator-try', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', data: {} };
  const denied = await call('/projects/fixture/commands', operator.token, 403, command) as { code: string };
  assert.equal(denied.code, 'ROLE_DENIED');
  await call('/projects/fixture/assess', operator.token, 403, command);
  await call('/projects/fixture/assistance', operator.token, 403, { phase: 'ideation', expectedRevision: 0 });

  assert.deepEqual(findingsResponse.parse(await call('/projects/fixture/findings', author.token, 200)), { revision: 0, items: [] });
  await call('/projects/fixture/findings', outsider.token, 403);
});
