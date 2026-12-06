// The HTTP workflow gateway against the real workflow server (ADR 0004).
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { ConfigError } from '../../src/config/env.ts';
import { ApiError } from '../../src/lib/errors.ts';
import { verifyServiceCredential } from '../../src/workflow/service-credential.ts';
import { createHttpWorkflowGateway } from '../../src/workflow/http-gateway.ts';
import type { WorkflowGateway } from '../../src/workflow/gateway.ts';
import { startWorkflowServer, tokenFor, type WorkflowServer } from '../support/workflow-server.ts';

let server: WorkflowServer;
let gateway: WorkflowGateway;

const failure = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return { status: error.status, code: error.code, retryable: error.retryable };
    throw error;
  }
  throw new Error('Expected the call to fail.');
};

beforeAll(async () => {
  server = await startWorkflowServer();
  gateway = createHttpWorkflowGateway({ baseUrl: server.baseUrl, timeoutMs: 2_000 });
});
afterAll(() => server.close());

describe('workflow gateway', () => {
  test('resolves sessions from the workflow principals and rejects unknown tokens', async () => {
    expect(await gateway.session(tokenFor('rob'))).toEqual({ id: 'rob', role: 'reviewer', projects: '*' });
    expect(await gateway.session(tokenFor('sam'))).toEqual({ id: 'sam', role: 'reviewer', projects: ['search-ux'] });
    expect(await gateway.session('unknown-credential-0000000')).toBeNull();
  });

  test('creates and reads projects with workflow phases, enforcing role and scope upstream', async () => {
    const created = await gateway.createProject(tokenFor('alice'), { id: 'gateway-a', name: 'Gateway', mode: 'fixture' });
    expect(created).toMatchObject({ id: 'gateway-a', name: 'Gateway', mode: 'fixture', revision: 0 });
    expect(created.phases.map((phase) => phase.phase)).toContain('synthesis');
    expect((await gateway.getProject(tokenFor('ops'), 'gateway-a')).id).toBe('gateway-a');

    expect(await failure(gateway.createProject(tokenFor('ops'), { id: 'gateway-b', name: 'Nope', mode: 'fixture' })))
      .toMatchObject({ status: 403, code: 'ROLE_DENIED' });
    expect(await failure(gateway.createProject(tokenFor('alice'), { id: 'gateway-c', name: 'Real', mode: 'research' })))
      .toMatchObject({ status: 422 });
    expect(await failure(gateway.getProject(tokenFor('eve'), 'gateway-a'))).toMatchObject({ status: 403, code: 'SCOPE_DENIED' });
    expect(await failure(gateway.getProject(tokenFor('alice'), 'missing-project'))).toMatchObject({ status: 404 });
  });

  test('forwards gate commands and reads findings approved at the reviewed digest', async () => {
    const { artifactId, digest, revision } = await server.seedReport('search-ux');
    const before = await gateway.listFindings(tokenFor('sam'), 'search-ux');
    expect(before.items).toHaveLength(1);
    expect(before.items[0]).toMatchObject({ id: 'filters-reset', artifactId, artifactDigest: digest, status: 'draft', evidenceRefs: ['E1'] });

    const review = { key: 'review-1', expectedRevision: revision, phase: 'synthesis', action: 'review_ux_report', data: { artifactId, digest, rationale: 'Quotes support it.' } };
    const denied = await failure(gateway.submitCommand(tokenFor('alice'), 'search-ux', review));
    expect(denied.status).toBe(403);

    const result = await gateway.submitCommand(tokenFor('rob'), 'search-ux', review);
    expect(result.replayed).toBe(false);
    expect(result.project.revision).toBe(revision + 1);
    expect((await gateway.submitCommand(tokenFor('rob'), 'search-ux', review)).replayed).toBe(true);
    expect((await gateway.listFindings(tokenFor('alice'), 'search-ux')).items[0]?.status).toBe('approved');
  });

  test('keeps the status, code and HOLD prerequisites of workflow errors without passing other fields through', async () => {
    const reply = (status: number, body: unknown) =>
      createHttpWorkflowGateway({ baseUrl: 'http://workflow.test/api/v1', timeoutMs: 500, fetch: async () => Response.json(body, { status }) });
    const hold = reply(409, { code: 'MISSING_HANDOFF', message: 'A reviewed survey_readout artifact is required.', missing: ['survey_readout'], internal: 'x' });
    const error = await hold.submitCommand('token-value-0000000000', 'p', {}).catch((caught: ApiError) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).toBody()).toEqual({
      code: 'MISSING_HANDOFF', message: 'A reviewed survey_readout artifact is required.', retryable: false, missing: ['survey_readout'],
    });
    expect(await failure(reply(400, { code: 'INVALID_REQUEST', message: 'Bad.', missing: [] }).getProject('t-0000000000000000', 'p')))
      .toMatchObject({ status: 422, code: 'INVALID_REQUEST' });
    expect(await failure(reply(500, 'boom').getProject('t-0000000000000000', 'p'))).toMatchObject({ status: 503, code: 'WORKFLOW_UNAVAILABLE' });
    expect(await failure(reply(200, { unexpected: true }).getProject('t-0000000000000000', 'p'))).toMatchObject({ status: 503, code: 'WORKFLOW_CONTRACT_MISMATCH' });
  });

  test('reports an unreachable workflow server as a retryable 503', async () => {
    const offline = createHttpWorkflowGateway({ baseUrl: 'http://127.0.0.1:9/api/v1', timeoutMs: 500 });
    expect(await failure(offline.getProject(tokenFor('alice'), 'search-ux'))).toEqual({ status: 503, code: 'WORKFLOW_UNAVAILABLE', retryable: true });
    expect(await offline.healthy()).toBe(false);
    expect(await gateway.healthy()).toBe(true);
  });

  test('the service credential must be a full-scope operator; an unreachable server defers the check', async () => {
    expect(await verifyServiceCredential(gateway, tokenFor('service'))).toBe('verified');
    for (const name of ['alice', 'rob', 'sam'] as const) {
      expect(await verifyServiceCredential(gateway, tokenFor(name)).catch((error: unknown) => error)).toBeInstanceOf(ConfigError);
    }
    expect(await verifyServiceCredential(gateway, 'unknown-credential-0000000').catch((error: unknown) => error)).toBeInstanceOf(ConfigError);
    const offline = createHttpWorkflowGateway({ baseUrl: 'http://127.0.0.1:9/api/v1', timeoutMs: 500 });
    expect(await verifyServiceCredential(offline, tokenFor('service'))).toBe('unverified');
  });
});
