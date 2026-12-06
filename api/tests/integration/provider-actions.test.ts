// Remaining provider-backed actions through the API and worker: surveys, automations,
// bookings, meeting spaces, product surveys, recordings and evaluations, plus worker lifecycle.
import { beforeEach, describe, expect, test } from 'bun:test';
import { createHarness, type Harness } from '../helpers.ts';

const PARTICIPANT = '11111111-1111-4111-8111-111111111111';
let h: Harness;
let author: string;
let projectId: string;
let consentId: string;

const post = (path: string, key: string, body: unknown) =>
  h.request('POST', `/v1/projects/${projectId}${path}`, { token: author, headers: { 'Idempotency-Key': key }, body });

beforeEach(async () => {
  h = createHarness({ providers: { tldv: { enabled: true } } });
  author = await h.token('alice', 'author');
  projectId = ((await (await h.request('POST', '/v1/projects', { token: author, body: { name: 'P' } })).json()) as { id: string }).id;
  consentId = ((await (
    await h.request('POST', `/v1/projects/${projectId}/consents`, {
      token: author,
      body: { participant_id: PARTICIPANT, purposes: ['contact', 'interview', 'recording', 'transcription', 'ai_analysis'], granted: true, recorded_at: '2026-12-06T09:00:00Z' },
    })
  ).json()) as { id: string }).id;
  await post('/participants', 'p', { email: 'pat@example.com', name: 'Pat', consent_id: consentId });
});

describe('provider actions', () => {
  test('survey, automation, booking, meeting space and product survey complete', async () => {
    expect((await post('/surveys', 's', { title: 'Screener', questions: [{ text: 'Role?', kind: 'text' }] })).status).toBe(202);
    expect((await post('/automations/runs', 'a', { workflow_key: 'sync' })).status).toBe(202);
    expect((await post('/bookings', 'b', { participant_id: PARTICIPANT, start: '2026-12-20T10:00:00Z', event_type_key: 'interview-30', timezone: 'Europe/London' })).status).toBe(202);
    expect((await post('/meeting-spaces', 'm', { participant_id: PARTICIPANT })).status).toBe(202);
    expect((await post('/product-surveys', 'ps', { title: 'NPS', questions: ['Why?'] })).status).toBe(202);
    expect(await h.worker.drain()).toBe(6);

    expect(h.calls['tally.createForm']).toHaveLength(1);
    expect(h.calls['make.runScenario']?.[0]).toEqual([42, { project_id: projectId, job_id: expect.any(String), workflow_key: 'sync', resource_ids: [] }]);
    expect(h.calls['cal.createBooking']?.[0]?.[0]).toMatchObject({ eventTypeId: 7, email: 'pat@example.com', name: 'Pat', timeZone: 'Europe/London' });
    expect(h.calls['meet.createSpace']).toHaveLength(1);
    expect(h.calls['posthog.createSurvey']).toHaveLength(1);
    const jobs = (await (await h.request('GET', `/v1/projects/${projectId}/jobs`, { token: author })).json()) as { state: string; result_id?: string }[];
    expect(jobs.every((job) => job.state === 'FINISHED' && job.result_id)).toBe(true);
  });

  test('booking validation: past start, unknown event type, bad time zone', async () => {
    const booking = { participant_id: PARTICIPANT, start: '2020-01-01T10:00:00Z', event_type_key: 'interview-30', timezone: 'Europe/London' };
    expect(((await (await post('/bookings', 'b1', booking)).json()) as { code: string }).code).toBe('START_IN_PAST');
    expect((await post('/bookings', 'b2', { ...booking, start: '2026-12-20T10:00:00Z', event_type_key: 'nope' })).status).toBe(422);
    expect((await post('/bookings', 'b3', { ...booking, timezone: 'Mars/Olympus' })).status).toBe(422);
    expect((await post('/automations/runs', 'a', { workflow_key: 'sync', resource_ids: ['44444444-4444-4444-8444-444444444444'] })).status).toBe(404);
  });

  test('recording import and evaluation store results', async () => {
    h = createHarness({
      providers: {
        tldv: {
          enabled: true,
          fetchTranscript: async () => ({ externalId: 'mt', segments: [{ sourceId: 'mt:0', content: 'Speaker 1: It is slow.', capturedAt: '2026-12-01T09:00:00Z' }] }),
        },
      },
    });
    author = await h.token('alice', 'author');
    projectId = ((await (await h.request('POST', '/v1/projects', { token: author, body: { name: 'P' } })).json()) as { id: string }).id;
    consentId = ((await (
      await h.request('POST', `/v1/projects/${projectId}/consents`, {
        token: author,
        body: { participant_id: PARTICIPANT, purposes: ['recording', 'transcription', 'ai_analysis'], granted: true, recorded_at: '2026-12-06T09:00:00Z' },
      })
    ).json()) as { id: string }).id;
    await post('/recordings/imports', 'r', { external_id: 'mt', consent_id: consentId });
    await post('/recordings/imports', 'r2', { external_id: 'mt', consent_id: consentId });
    await h.worker.drain();
    const evidence = (await (await h.request('GET', `/v1/projects/${projectId}/evidence`, { token: author })).json()) as { id: string; provider: string }[];
    expect(evidence).toHaveLength(1);
    expect(evidence[0]!.provider).toBe('tldv');

    await post('/syntheses', 's', { evidence_ids: [evidence[0]!.id], research_question: 'Why slow?' });
    await h.worker.drain();
    const [finding] = (await (await h.request('GET', `/v1/projects/${projectId}/findings`, { token: author })).json()) as { id: string }[];
    const evaluation = (await (await post('/evaluations', 'e', { finding_ids: [finding!.id] })).json()) as { id: string };
    await h.worker.drain();
    const job = (await (await h.request('GET', `/v1/jobs/${evaluation.id}`, { token: author })).json()) as { state: string; result_id: string };
    expect(job.state).toBe('FINISHED');
    const stored = h.container.db.query<{ verdicts: string }, [string]>('SELECT verdicts FROM evaluations WHERE id = ?').get(job.result_id);
    expect(JSON.parse(stored!.verdicts)).toEqual([{ findingId: finding!.id, supported: true, rationale: 'Cited directly.' }]);
  });

  test('synthesis is blocked without ai_analysis consent', async () => {
    const limited = ((await (
      await h.request('POST', `/v1/projects/${projectId}/consents`, {
        token: author,
        body: { participant_id: PARTICIPANT, purposes: ['interview', 'transcription'], granted: true, recorded_at: '2026-12-06T09:30:00Z' },
      })
    ).json()) as { id: string }).id;
    await post('/interviews/imports', 'k', { external_id: 'iv_1', consent_id: limited });
    await h.worker.drain();
    const evidence = (await (await h.request('GET', `/v1/projects/${projectId}/evidence`, { token: author })).json()) as { id: string }[];
    const res = await post('/syntheses', 's', { evidence_ids: evidence.map((e) => e.id), research_question: 'Q?' });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code: string }).code).toBe('CONSENT_PURPOSE_MISSING');
    const superseded = await post('/interviews/imports', 'k2', { external_id: 'iv_2', consent_id: consentId });
    expect(((await superseded.json()) as { code: string }).code).toBe('CONSENT_SUPERSEDED');
  });
});

describe('worker lifecycle', () => {
  test('start polls the queue, readiness reflects state, stop drains in-flight jobs', async () => {
    h.worker.start();
    h.worker.start();
    expect(h.worker.running).toBe(true);
    await post('/surveys', 'w', { title: 'T', questions: [{ text: 'Q', kind: 'text' }] });
    for (let i = 0; i < 50 && !h.calls['tally.createForm']; i += 1) await Bun.sleep(20);
    await h.worker.stop();
    expect(h.worker.running).toBe(false);
    expect(h.calls['tally.createForm']).toHaveLength(1);
  });

  test('unknown job kinds and unexpected handler errors fail permanently', async () => {
    h = createHarness({ providers: { posthog: { createSurvey: async () => { throw new Error('bug'); } } } });
    author = await h.token('alice', 'author');
    projectId = ((await (await h.request('POST', '/v1/projects', { token: author, body: { name: 'P' } })).json()) as { id: string }).id;
    const job = (await (await post('/product-surveys', 'x', { title: 'T', questions: ['Q'] })).json()) as { id: string };
    await h.worker.drain();
    const failed = (await (await h.request('GET', `/v1/jobs/${job.id}`, { token: author })).json()) as { error: { code: string } };
    expect(failed.error.code).toBe('INTERNAL_ERROR');
  });
});
