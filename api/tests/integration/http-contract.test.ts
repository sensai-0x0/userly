// HTTP behaviour: authentication, authorisation, idempotency, validation, errors, jobs,
// webhooks, integrations, health, metrics and the generated OpenAPI document.
import { beforeEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { sign } from 'hono/jwt';
import { createAttioAdapter } from '../../src/providers/attio.ts';
import { createHarness, testEnv, type Harness } from '../helpers.ts';

let h: Harness;
let author: string;

beforeEach(async () => {
  h = createHarness();
  author = await h.token('alice', 'author');
});

const newProject = async (token = author) =>
  ((await (await h.request('POST', '/v1/projects', { token, body: { name: 'P' } })).json()) as { id: string }).id;

describe('authentication and authorisation', () => {
  test('rejects missing, malformed, wrongly signed and foreign-audience tokens', async () => {
    const missing = await h.request('GET', '/v1/integrations');
    expect(missing.status).toBe(401);
    expect(missing.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect(await missing.json()).toMatchObject({ code: 'UNAUTHENTICATED', retryable: false });

    expect((await h.request('GET', '/v1/integrations', { token: 'not-a-jwt' })).status).toBe(401);
    const forged = await sign({ sub: 'x', role: 'operator', projects: '*', iss: 'userly', aud: 'sensai-research-api', exp: 9e9 }, 'wrong-secret-wrong-secret-wrong-secret');
    expect((await h.request('GET', '/v1/integrations', { token: forged })).status).toBe(401);
    const env = testEnv();
    const foreign = await sign({ sub: 'x', role: 'operator', projects: '*', iss: 'other', aud: env.JWT_AUDIENCE, exp: 9e9 }, env.JWT_SECRET);
    expect((await h.request('GET', '/v1/integrations', { token: foreign })).status).toBe(401);
    const expired = await sign({ sub: 'x', role: 'operator', projects: '*', iss: env.JWT_ISSUER, aud: env.JWT_AUDIENCE, exp: 1 }, env.JWT_SECRET);
    expect((await h.request('GET', '/v1/integrations', { token: expired })).status).toBe(401);
  });

  test('project scope hides other projects and roles gate operations', async () => {
    const projectId = await newProject();
    const outsider = await h.token('eve', 'author', ['22222222-2222-4222-8222-222222222222']);
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token: outsider })).status).toBe(404);
    const scoped = await h.token('sam', 'reviewer', [projectId]);
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token: scoped })).status).toBe(200);
    const write = await h.request('POST', `/v1/projects/${projectId}/surveys`, {
      token: scoped,
      headers: { 'Idempotency-Key': 'x' },
      body: { title: 'T', questions: [{ text: 'Q', kind: 'text' }] },
    });
    expect(write.status).toBe(403);
    expect((await h.request('GET', '/v1/integrations', { token: author })).status).toBe(403);
    expect((await h.request('GET', '/metrics', { token: author })).status).toBe(403);
  });
});

describe('rate limiting', () => {
  test('limits per principal and returns the contract error with Retry-After', async () => {
    h = createHarness({ env: { RATE_LIMIT_MAX: '2' } });
    const token = await h.token('alice', 'author');
    const other = await h.token('bob', 'author');
    const projectId = ((await (await h.request('POST', '/v1/projects', { token, body: { name: 'P' } })).json()) as { id: string }).id;
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token })).status).toBe(200);
    const limited = await h.request('GET', `/v1/projects/${projectId}`, { token });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(await limited.json()).toMatchObject({ code: 'RATE_LIMITED', retryable: true });
    // A different principal has its own budget.
    expect((await h.request('GET', `/v1/projects/${projectId}`, { token: other })).status).toBe(200);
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
    expect(h.container.repos.jobs.listAllByProject(projectId)).toHaveLength(1);

    const reused = await h.request('POST', path, { token: author, headers: { 'Idempotency-Key': 'k1' }, body: { ...survey, title: 'Other' } });
    expect(reused.status).toBe(422);
    expect(((await reused.json()) as { code: string }).code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  test('requires the header and releases the key when the action fails', async () => {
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

    expect((await h.request('GET', '/v1/projects/not-a-uuid', { token: author })).status).toBe(400);
    expect((await h.request('GET', `/v1/projects/${projectId}/jobs?limit=500`, { token: author })).status).toBe(400);
    expect((await h.request('GET', `/v1/projects/${projectId}/jobs?cursor=garbage`, { token: author })).status).toBe(400);
    expect((await h.request('POST', '/v1/projects', { token: author, body: '{bad json' })).status).toBe(400);
    const unknown = await h.request('GET', '/v1/nope', { token: author });
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as { code: string }).code).toBe('ROUTE_NOT_FOUND');
  });

  test('disabled providers fail fast with 503 and allow-listed keys are enforced', async () => {
    h = createHarness({ providers: { tally: { enabled: false } } });
    author = await h.token('alice', 'author');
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
    h = createHarness({
      providers: {
        posthog: {
          createSurvey: async () => {
            const { ProviderError } = await import('../../src/lib/errors.ts');
            throw new ProviderError('posthog', 'UPSTREAM_UNAVAILABLE', 'posthog returned HTTP 503.', { status: 503, retryable: true });
          },
        },
      },
    });
    author = await h.token('alice', 'author');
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
    h = createHarness({ providers: { attio: createAttioAdapter({ env: testEnv({ ATTIO_API_KEY: 'k', ATTIO_WEBHOOK_SECRET: secret }), timeoutMs: 1000 }) } });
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
    const events = h.container.db.query<{ id: string; status: string }, []>('SELECT id, status FROM webhook_events').all();
    expect(events).toHaveLength(1);
    expect(events[0]!.status).toBe('unmatched');

    const operator = await h.token('ops', 'operator');
    const replay = await h.request('POST', `/v1/webhooks/events/${events[0]!.id}/replay`, { token: operator, headers: { 'Idempotency-Key': 'rp' } });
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
    const operator = await h.token('ops', 'operator');
    await newProject(operator);

    const integrations = (await (await h.request('GET', '/v1/integrations', { token: operator })).json()) as { provider: string; status: string }[];
    expect(integrations).toHaveLength(11);
    expect(integrations[0]).toMatchObject({ provider: 'tally', status: 'unknown' });

    const check = await h.request('POST', '/v1/integrations/notion/check', { token: operator });
    expect(await check.json()).toMatchObject({ provider: 'notion', status: 'connected', enabled: true });

    const audit = (await (await h.request('GET', '/v1/audit-events', { token: operator })).json()) as { action: string }[];
    expect(audit.map((event) => event.action)).toContain('project.created');

    expect(await (await h.request('GET', '/health/live')).json()).toEqual({ status: 'ok' });
    expect(await (await h.request('GET', '/health/ready')).json()).toEqual({ status: 'ok' });

    const metrics = await h.request('GET', '/metrics', { token: operator });
    expect(metrics.status).toBe(200);
    expect(await metrics.text()).toContain('http_request_duration_seconds');

    const doc = (await (await h.request('GET', '/openapi.json')).json()) as { paths: Record<string, unknown> };
    expect(Object.keys(doc.paths)).toContain('/v1/projects/{project_id}/syntheses');
  });
});
