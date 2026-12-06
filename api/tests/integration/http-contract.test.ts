// HTTP behaviour: authentication, authorisation, idempotency, validation, errors, jobs,
// webhooks, integrations, health, metrics and the generated OpenAPI document.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { createAttioAdapter } from '../../src/providers/attio.ts';
import { createHarness, createProject, testEnv, type Harness } from '../helpers.ts';

let h: Harness;
let author: string;

beforeEach(async () => {
  h = await createHarness();
  author = h.token('alice');
});
afterEach(() => h.close());

/** Swap in a harness with different options, closing the default one first. */
async function reharness(options: Parameters<typeof createHarness>[0]) {
  await h.close();
  h = await createHarness(options);
  author = h.token('alice');
}

const newProject = (token = author) => createProject(h, 'search-ux', token);

describe('authentication and authorisation', () => {
  test('resolves bearer tokens through the workflow server and rejects anything else', async () => {
    const missing = await h.request('GET', '/v1/integrations');
    expect(missing.status).toBe(401);
    expect(missing.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect(await missing.json()).toMatchObject({ code: 'UNAUTHENTICATED', retryable: false });

    expect((await h.request('GET', '/v1/integrations', { token: 'short' })).status).toBe(401);
    expect((await h.request('GET', '/v1/integrations', { token: 'unknown-credential-0123456789' })).status).toBe(401);
    expect((await h.request('GET', '/v1/integrations', { token: 'header.payload.signature-looking-jwt' })).status).toBe(401);
    expect((await h.request('GET', '/v1/integrations', { token: h.token('ops') })).status).toBe(200);
  });

  test('project scope and roles come from the workflow principals', async () => {
    const projectId = await newProject();
    const outsider = await h.request('GET', `/v1/projects/${projectId}`, { token: h.token('eve') });
    expect(outsider.status).toBe(403);
    expect(((await outsider.json()) as { code: string }).code).toBe('SCOPE_DENIED');
    expect((await h.request('GET', `/v1/projects/${projectId}/jobs`, { token: h.token('eve') })).status).toBe(403);
    const scoped = h.token('sam');
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token: scoped })).status).toBe(200);
    const write = await h.request('POST', `/v1/projects/${projectId}/surveys`, {
      token: scoped,
      headers: { 'Idempotency-Key': 'x' },
      body: { title: 'T', questions: [{ text: 'Q', kind: 'text' }] },
    });
    expect(write.status).toBe(403);
    expect((await h.request('POST', '/v1/projects', { token: h.token('ops'), body: { id: 'by-ops', name: 'P', mode: 'fixture' } })).status).toBe(403);
    expect((await h.request('GET', '/v1/integrations', { token: author })).status).toBe(403);
    expect((await h.request('GET', '/metrics', { token: author })).status).toBe(403);
  });

  test('research actions are author-only; operators keep job operations and erasure (least privilege)', async () => {
    const projectId = await newProject();
    const ops = h.token('ops');
    const participant = '11111111-1111-4111-8111-111111111111';
    const consent = { participant_id: participant, purposes: ['contact'], granted: true, recorded_at: '2026-12-06T09:00:00Z' };
    const survey = { title: 'T', questions: [{ text: 'Q', kind: 'text' }] };
    const codeOf = async (res: Response) => [res.status, ((await res.json()) as { code: string }).code];

    expect(await codeOf(await h.request('POST', `/v1/projects/${projectId}/consents`, { token: ops, body: consent }))).toEqual([403, 'ROLE_DENIED']);
    expect(await codeOf(await h.request('POST', `/v1/projects/${projectId}/surveys`, { token: ops, headers: { 'Idempotency-Key': 'o' }, body: survey })))
      .toEqual([403, 'ROLE_DENIED']);
    expect(await codeOf(await h.request('POST', `/v1/projects/${projectId}/consents`, { token: h.token('rob'), body: consent }))).toEqual([403, 'ROLE_DENIED']);

    expect((await h.request('POST', `/v1/projects/${projectId}/consents`, { token: author, body: consent })).status).toBe(201);
    const job = (await (await h.request('POST', `/v1/projects/${projectId}/surveys`, { token: author, headers: { 'Idempotency-Key': 'a' }, body: survey })).json()) as { id: string };
    const cancelled = await h.request('POST', `/v1/jobs/${job.id}/cancel`, { token: ops, headers: { 'Idempotency-Key': 'c' } });
    expect(cancelled.status).toBe(202);
    const retried = await h.request('POST', `/v1/jobs/${job.id}/retry`, { token: h.token('rob'), headers: { 'Idempotency-Key': 'r' } });
    expect(await codeOf(retried)).toEqual([403, 'ROLE_DENIED']);
    const erasure = await h.request('POST', `/v1/projects/${projectId}/privacy/deletion-jobs`, {
      token: ops, headers: { 'Idempotency-Key': 'e' }, body: { participant_id: participant },
    });
    expect(erasure.status).toBe(202);
  });

  test('jobs owned by this service are hidden outside the caller scope', async () => {
    const projectId = await newProject();
    const created = await h.request('POST', `/v1/projects/${projectId}/surveys`, {
      token: author,
      headers: { 'Idempotency-Key': 'scope' },
      body: { title: 'T', questions: [{ text: 'Q', kind: 'text' }] },
    });
    const job = (await created.json()) as { id: string };
    expect((await h.request('GET', `/v1/jobs/${job.id}`, { token: h.token('sam') })).status).toBe(200);
    expect((await h.request('GET', `/v1/jobs/${job.id}`, { token: h.token('eve') })).status).toBe(404);
  });

  test('an unreachable workflow server is a retryable 503, not an authentication failure', async () => {
    await h.workflow.close();
    const res = await h.request('GET', '/v1/integrations', { token: h.token('ops') });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: 'WORKFLOW_UNAVAILABLE', retryable: true });
    expect(await (await h.request('GET', '/health/ready')).json()).toEqual({ status: 'degraded' });
  });
});

describe('rate limiting', () => {
  test('limits per principal and returns the contract error with Retry-After', async () => {
    await reharness({ env: { RATE_LIMIT_MAX: '2' } });
    const projectId = await createProject(h);
    const token = h.token('alice');
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token })).status).toBe(200);
    const limited = await h.request('GET', `/v1/projects/${projectId}`, { token });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(await limited.json()).toMatchObject({ code: 'RATE_LIMITED', retryable: true });
    // A different principal has its own budget.
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token: h.token('bob') })).status).toBe(200);
  });
});

describe('failed authentication limit', () => {
  test('limits failed authentications per client address before they reach the workflow server', async () => {
    await reharness({ env: { AUTH_FAILURE_LIMIT: '2' } });
    const bad = () => h.request('GET', '/v1/integrations', { token: 'unknown-credential-0123456789' });
    expect((await bad()).status).toBe(401);
    expect((await bad()).status).toBe(401);
    const limited = await bad();
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(await limited.json()).toMatchObject({ code: 'AUTH_RATE_LIMITED', retryable: true });
    expect((await h.request('GET', '/v1/integrations', { token: h.token('ops') })).status).toBe(429);
    h.clock.advance(60_001);
    expect((await h.request('GET', '/v1/integrations', { token: h.token('ops') })).status).toBe(200);
  });
});

describe('idempotency', () => {
  const survey = { title: 'Screener', questions: [{ text: 'Role?', kind: 'choice', options: ['Designer', 'PM'] }] };

  test('replays the original response and rejects key reuse with a different body', async () => {
    const projectId = await newProject();
    const path = `/v1/projects/${projectId}/surveys`;
    const first = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k1' }, body: survey });
    const second = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k1' }, body: survey });
    expect(first.status).toBe(202);
    expect(second.status).toBe(202);
    expect(second.headers.get('Idempotent-Replayed')).toBe('true');
    expect(await second.json()).toEqual(await first.json());
    expect(await h.container.store.jobs.listAllByProject(projectId)).toHaveLength(1);

    const reused = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k1' }, body: { ...survey, title: 'Other' } });
    expect(reused.status).toBe(422);
    expect(((await reused.json()) as { code: string }).code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  test('concurrent duplicates create one job and return the same response', async () => {
    const projectId = await newProject();
    const send = () =>
      h.request('POST', `/v1/projects/${projectId}/surveys`, { token: author, headers: { 'Idempotency-Key': 'race' }, body: survey });
    const responses = await Promise.all([send(), send(), send()]);
    expect(responses.map((res) => res.status)).toEqual([202, 202, 202]);
    const bodies = await Promise.all(responses.map((res) => res.json()));
    expect(new Set(bodies.map((body) => JSON.stringify(body))).size).toBe(1);
    expect(responses.filter((res) => res.headers.get('Idempotent-Replayed') === 'true')).toHaveLength(2);
    expect(await h.container.store.jobs.listAllByProject(projectId)).toHaveLength(1);
  });

  test('requires the header and leaves no reservation when the action fails', async () => {
    const projectId = await newProject();
    const path = `/v1/projects/${projectId}/invitations`;
    const missing = await h.request('POST', `/v1/projects/${projectId}/surveys`, { token: author, body: survey });
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { code: string }).code).toBe('IDEMPOTENCY_KEY_REQUIRED');

    const body = { participant_id: '11111111-1111-4111-8111-111111111111', template_id: 'invite', consent_id: '33333333-3333-4333-8333-333333333333' };
    const failed = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k2' }, body });
    expect(failed.status).toBe(404);
    const again = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k2' }, body });
    expect(again.headers.get('Idempotent-Replayed')).toBeNull();
  });
});

describe('validation and errors', () => {
  test('body schema violations are 422, bad params 400, unknown routes 404, all with trace ids', async () => {
    const projectId = await newProject();
    const invalid = await h.request('POST', `/v1/projects/${projectId}/surveys`, {
      token: author,
      headers: { 'Idempotency-Key': 'v' },
      body: { title: 'T', questions: [{ text: 'Q', kind: 'choice', options: ['only one'] }], extra: true },
    });
    expect(invalid.status).toBe(422);
    const error = (await invalid.json()) as { code: string; trace_id: string };
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.trace_id).toBe(invalid.headers.get('X-Request-Id')!);

    expect((await h.request('GET', '/v1/projects/Not_A_Workflow_Id', { token: author })).status).toBe(400);
    expect((await h.request('GET', `/v1/projects/${projectId}/jobs?limit=500`, { token: author })).status).toBe(400);
    expect((await h.request('GET', `/v1/projects/${projectId}/jobs?cursor=garbage`, { token: author })).status).toBe(400);
    expect((await h.request('POST', '/v1/projects', { token: author, body: '{bad json' })).status).toBe(400);
    const unknown = await h.request('GET', '/v1/nope', { token: author });
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as { code: string }).code).toBe('ROUTE_NOT_FOUND');
  });

  test('disabled providers fail fast with 503 and allow-listed keys are enforced', async () => {
    await reharness({ providers: { tally: { enabled: false } } });
    const projectId = await newProject();
    const res = await h.request('POST', `/v1/projects/${projectId}/surveys`, {
      token: author,
      headers: { 'Idempotency-Key': 'd' },
      body: { title: 'T', questions: [{ text: 'Q', kind: 'text' }] },
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: 'PROVIDER_DISABLED', retryable: true });

    const automation = await h.request('POST', `/v1/projects/${projectId}/automations/runs`, {
      token: author,
      headers: { 'Idempotency-Key': 'm' },
      body: { workflow_key: 'not-allowed' },
    });
    expect(automation.status).toBe(422);
  });
});

describe('jobs', () => {
  test('retry and cancel follow the state machine; retryable failures back off', async () => {
    await reharness({
      providers: {
        posthog: {
          createSurvey: async () => {
            const { ProviderError } = await import('../../src/lib/errors.ts');
            throw new ProviderError('posthog', 'UPSTREAM_UNAVAILABLE', 'posthog returned HTTP 503.', { status: 503, retryable: true });
          },
        },
      },
    });
    const projectId = await newProject();
    const create = (key: string) =>
      h.request('POST', `/v1/projects/${projectId}/product-surveys`, {
        token: author,
        headers: { 'Idempotency-Key': key },
        body: { title: 'NPS', questions: ['How likely are you to recommend us?'] },
      });
    const job = (await (await create('a')).json()) as { id: string };

    const notFailed = await h.request('POST', `/v1/jobs/${job.id}/retry`, { token: author, headers: { 'Idempotency-Key': 'r0' } });
    expect(notFailed.status).toBe(409);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await h.worker.drain();
      h.clock.advance(60 * 60_000);
    }
    const failed = (await (await h.request('GET', `/v1/jobs/${job.id}`, { token: author })).json()) as { state: string; error: { code: string; retryable: boolean } };
    expect(failed.state).toBe('ERROR');
    expect(failed.error).toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', retryable: true });

    const retried = await h.request('POST', `/v1/jobs/${job.id}/retry`, { token: author, headers: { 'Idempotency-Key': 'r1' } });
    expect(retried.status).toBe(202);
    expect(((await retried.json()) as { state: string }).state).toBe('INACTIVE');

    const queued = (await (await create('b')).json()) as { id: string };
    const cancelled = await h.request('POST', `/v1/jobs/${queued.id}/cancel`, { token: author, headers: { 'Idempotency-Key': 'c1' } });
    expect(cancelled.status).toBe(202);
    expect(await cancelled.json()).toMatchObject({ state: 'ERROR', error: { code: 'JOB_CANCELLED' } });

    const list = await h.request('GET', `/v1/projects/${projectId}/jobs?limit=1`, { token: author });
    expect(((await list.json()) as unknown[]).length).toBe(1);
    expect(list.headers.get('X-Next-Cursor')).toBeTruthy();
  });
});

describe('webhooks', () => {
  const secret = 'attio-webhook-secret';

  test('verifies signatures on raw bytes, deduplicates, and supports replay', async () => {
    await reharness({ providers: { attio: createAttioAdapter({ env: testEnv({ ATTIO_API_KEY: 'k', ATTIO_WEBHOOK_SECRET: secret }), timeoutMs: 1000 }) } });
    const body = JSON.stringify({ webhook_id: 'w', events: [{ event_type: 'record.updated' }] });
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    const deliver = (sig: string) =>
      h.app.request('/v1/webhooks/attio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Attio-Signature': sig, 'Idempotency-Key': 'delivery-1' },
        body,
      });

    expect((await deliver('bad')).status).toBe(401);
    expect((await deliver(signature)).status).toBe(202);
    expect((await deliver(signature)).status).toBe(202);
    const duplicate = await h.container.store.webhooks.insert({
      id: '99999999-9999-4999-8999-999999999999', provider: 'attio', dedupe_key: 'delivery-1', event_type: null, external_id: null,
      project_id: null, payload: body, status: 'received', received_at: '2026-12-06T10:00:00.000Z', processed_at: null,
    });
    expect(duplicate.inserted).toBe(false);
    const event = duplicate.event;
    expect(event.status).toBe('unmatched');

    const operator = h.token('ops');
    const replay = await h.request('POST', `/v1/webhooks/events/${event.id}/replay`, { token: operator, headers: { 'Idempotency-Key': 'rp' } });
    expect(replay.status).toBe(409);
    expect(((await replay.json()) as { code: string }).code).toBe('WEBHOOK_UNMATCHED');
  });

  test('providers without inbound webhooks reject deliveries', async () => {
    const res = await h.app.request('/v1/webhooks/google-meet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(401);
  });
});

describe('operations', () => {
  test('integrations, checks, audit log, health, metrics and OpenAPI document', async () => {
    const operator = h.token('ops');
    await newProject();

    const integrations = (await (await h.request('GET', '/v1/integrations', { token: operator })).json()) as { provider: string; status: string }[];
    expect(integrations).toHaveLength(11);
    expect(integrations[0]).toMatchObject({ provider: 'tally', status: 'unknown' });

    const check = await h.request('POST', '/v1/integrations/notion/check', { token: operator });
    expect(await check.json()).toMatchObject({ provider: 'notion', status: 'connected', enabled: true });

    const audit = (await (await h.request('GET', '/v1/audit-events', { token: operator })).json()) as { action: string }[];
    expect(audit.map((event) => event.action)).toContain('integration.checked:notion');
    expect(audit.map((event) => event.action)).not.toContain('project.created');

    expect(await (await h.request('GET', '/health/live')).json()).toEqual({ status: 'ok' });
    expect(await (await h.request('GET', '/health/ready')).json()).toEqual({ status: 'ok' });

    const metrics = await h.request('GET', '/metrics', { token: operator });
    expect(metrics.status).toBe(200);
    expect(await metrics.text()).toContain('http_request_duration_seconds');

    const doc = (await (await h.request('GET', '/openapi.json')).json()) as { paths: Record<string, unknown> };
    expect(Object.keys(doc.paths)).toContain('/v1/projects/{project_id}/syntheses');
    expect(Object.keys(doc.paths)).toContain('/v1/projects/{project_id}/workflow-commands');
    expect(Object.keys(doc.paths)).not.toContain('/v1/projects/{project_id}/phase-transitions');
  });
});
