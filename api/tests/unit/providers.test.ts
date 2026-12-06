// Provider adapters against mocked upstream HTTP: request shapes, headers, error
// classification and webhook verification.
import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { ProviderError } from '../../src/lib/errors.ts';
import type { FetchLike } from '../../src/lib/http-client.ts';
import { createAttioAdapter } from '../../src/providers/attio.ts';
import { CAL_API_VERSION, createCalAdapter } from '../../src/providers/cal.ts';
import { createKojiAdapter, toKojiSegments } from '../../src/providers/koji.ts';
import { buildFindingBlocks, createNotionAdapter } from '../../src/providers/notion.ts';
import { createPostHogAdapter } from '../../src/providers/posthog.ts';
import { verifyStandardWebhook } from '../../src/providers/shared.ts';
import { buildTallyBlocks, createTallyAdapter } from '../../src/providers/tally.ts';
import { createTldvAdapter, toTldvSegments } from '../../src/providers/tldv.ts';
import type { RawWebhook } from '../../src/providers/types.ts';
import { testEnv } from '../helpers.ts';

interface Captured {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function mockFetch(responses: readonly { status?: number; body?: unknown; headers?: Record<string, string> }[]) {
  const captured: Captured[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    captured.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const next = responses[Math.min(index++, responses.length - 1)] ?? {};
    return new Response(next.body === undefined ? null : JSON.stringify(next.body), { status: next.status ?? 200, headers: next.headers });
  };
  return { fetch, captured };
}

const webhook = (rawBody: string, headers: Record<string, string>, query = ''): RawWebhook => ({
  headers: new Headers(headers),
  query: new URLSearchParams(query),
  rawBody,
  receivedAt: new Date('2026-12-06T10:00:00Z'),
});

describe('tally', () => {
  test('creates a draft form with title, question and option blocks', async () => {
    const { fetch, captured } = mockFetch([{ status: 201, body: { id: 'f1' } }]);
    const tally = createTallyAdapter({ env: testEnv({ TALLY_API_KEY: 'tk' }), fetch, timeoutMs: 1000 });
    const ref = await tally.createForm({ title: 'Screener', questions: [{ text: 'Role <b>?', kind: 'choice', options: ['A', 'B'] }] });
    expect(ref.externalId).toBe('f1');
    const request = captured[0]!;
    expect(request.url).toBe('https://api.tally.so/forms');
    expect(request.headers.authorization).toBe('Bearer tk');
    const body = request.body as { status: string; blocks: { type: string; payload: Record<string, unknown> }[] };
    expect(body.status).toBe('DRAFT');
    expect(body.blocks.map((block) => block.type)).toEqual(['FORM_TITLE', 'TITLE', 'MULTIPLE_CHOICE_OPTION', 'MULTIPLE_CHOICE_OPTION']);
    expect(body.blocks[1]!.payload.html).toBe('Role &lt;b&gt;?');
    expect(body.blocks[3]!.payload).toMatchObject({ isLast: true, index: 1 });
  });

  test('builds text and rating inputs', () => {
    const types = buildTallyBlocks({ title: 'T', questions: [{ text: 'a', kind: 'text' }, { text: 'b', kind: 'rating' }] }).map((b) => b.type);
    expect(types).toEqual(['FORM_TITLE', 'TITLE', 'INPUT_TEXT', 'TITLE', 'RATING']);
  });

  test('verifies base64 HMAC signatures over raw or re-serialised bodies', () => {
    const tally = createTallyAdapter({ env: testEnv({ TALLY_API_KEY: 'k', TALLY_WEBHOOK_SECRET: 's' }), timeoutMs: 1000 });
    const raw = '{ "eventId": "e1", "eventType": "FORM_RESPONSE", "data": { "formId": "f1" } }';
    const resigned = createHmac('sha256', 's').update(JSON.stringify(JSON.parse(raw))).digest('base64');
    expect(tally.verifyWebhook!(webhook(raw, { 'tally-signature': resigned }))).toEqual({
      ok: true,
      eventId: 'e1',
      eventType: 'FORM_RESPONSE',
      externalId: 'f1',
    });
    expect(tally.verifyWebhook!(webhook(raw, { 'tally-signature': 'nope' })).ok).toBe(false);
  });
});

describe('attio', () => {
  test('asserts by email and adds to the configured list', async () => {
    const { fetch, captured } = mockFetch([{ body: { data: { id: { record_id: 'r1' } } } }, { body: { data: {} } }]);
    const attio = createAttioAdapter({ env: testEnv({ ATTIO_API_KEY: 'ak', ATTIO_PARTICIPANT_LIST: 'panel' }), fetch, timeoutMs: 1000 });
    expect((await attio.assertPerson({ email: 'a@b.co', name: 'A', participantId: 'p' })).externalId).toBe('r1');
    expect(captured[0]!.method).toBe('PUT');
    expect(captured[0]!.url).toBe('https://api.attio.com/v2/objects/people/records?matching_attribute=email_addresses');
    expect(captured[0]!.body).toEqual({ data: { values: { email_addresses: [{ email_address: 'a@b.co' }], name: [{ full_name: 'A' }] } } });
    expect(captured[1]!.url).toBe('https://api.attio.com/v2/lists/panel/entries');
  });

  test('health checks the active flag, and 429s are retryable with Retry-After', async () => {
    const inactive = mockFetch([{ body: { active: false } }]);
    expect(await createAttioAdapter({ env: testEnv({ ATTIO_API_KEY: 'k' }), fetch: inactive.fetch, timeoutMs: 1000 }).healthCheck()).toBe('disconnected');
    const limited = mockFetch([{ status: 429, headers: { 'Retry-After': '30' } }]);
    const attio = createAttioAdapter({ env: testEnv({ ATTIO_API_KEY: 'k' }), fetch: limited.fetch, timeoutMs: 1000 });
    const error = (await attio.assertPerson({ email: 'a@b.co', participantId: 'p' }).catch((e: unknown) => e)) as ProviderError;
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ code: 'UPSTREAM_RATE_LIMITED', retryable: true, retryAfterMs: 30_000 });
  });
});

describe('cal.com', () => {
  test('sends the version header and attendee details', async () => {
    const { fetch, captured } = mockFetch([{ body: { status: 'success', data: { uid: 'u1' } } }]);
    const cal = createCalAdapter({ env: testEnv({ CAL_API_KEY: 'cal_x', CAL_EVENT_TYPES: '{"interview-30":"9"}' }), fetch, timeoutMs: 1000 });
    expect(cal.resolveEventType('interview-30')).toBe(9);
    expect(cal.resolveEventType('other')).toBeNull();
    await cal.createBooking({ eventTypeId: 9, start: '2026-12-10T09:00:00+01:00', timeZone: 'Europe/Paris', name: 'Pat', email: 'p@x.co', participantId: 'pid' });
    expect(captured[0]!.headers['cal-api-version']).toBe(CAL_API_VERSION);
    expect(captured[0]!.body).toMatchObject({ start: '2026-12-10T08:00:00.000Z', eventTypeId: 9, attendee: { timeZone: 'Europe/Paris' } });
  });

  test('rejects unsigned subscriptions and verifies hex signatures', () => {
    const cal = createCalAdapter({ env: testEnv({ CAL_API_KEY: 'k', CAL_WEBHOOK_SECRET: 's' }), timeoutMs: 1000 });
    const raw = '{"triggerEvent":"BOOKING_CREATED","payload":{"uid":"u1"}}';
    expect(cal.verifyWebhook!(webhook(raw, { 'x-cal-signature-256': 'no-secret-provided' })).ok).toBe(false);
    const signature = createHmac('sha256', 's').update(raw).digest('hex');
    expect(cal.verifyWebhook!(webhook(raw, { 'x-cal-signature-256': signature }))).toMatchObject({ ok: true, externalId: 'u1' });
  });
});

describe('koji and tl;dv', () => {
  test('koji pairs answers with the preceding question and defers active interviews', async () => {
    const segments = toKojiSegments('iv', [
      { id: 'm1', role: 'assistant', content: 'What frustrates you?', timestamp: '2026-12-01T09:00:00Z' },
      { id: 'm2', role: 'user', content: 'Filters reset.', timestamp: '2026-12-01T09:00:10Z' },
      { id: 'm3', role: 'user', content: '  ', timestamp: '2026-12-01T09:00:20Z' },
    ]);
    expect(segments).toEqual([{ sourceId: 'iv:m2', content: 'Q: What frustrates you?\nA: Filters reset.', capturedAt: '2026-12-01T09:00:10Z' }]);

    const { fetch } = mockFetch([{ body: { interview_id: 'iv', status: 'active' } }]);
    const koji = createKojiAdapter({ env: testEnv({ KOJI_API_KEY: 'pk_live_x' }), fetch, timeoutMs: 1000 });
    expect(await koji.fetchInterview('iv').catch((e: unknown) => e)).toMatchObject({ code: 'UPSTREAM_NOT_READY', retryable: true });
    expect(await koji.healthCheck()).toBe('unknown');
  });

  test('tl;dv is gated by the alpha flag and pseudonymises speakers', async () => {
    expect(createTldvAdapter({ env: testEnv({ TLDV_API_KEY: 'k' }), timeoutMs: 1000 }).enabled).toBe(false);
    const segments = toTldvSegments(
      { id: 'm', happenedAt: '2026-12-01T09:00:00Z' },
      { data: [{ speaker: 'Jane Doe', text: 'Hi', startTime: 0 }, { speaker: 'Bob', text: 'Hello', startTime: 5 }, { speaker: 'Jane Doe', text: 'Again', startTime: 9 }] },
    );
    expect(segments.map((s) => s.content)).toEqual(['Speaker 1: Hi', 'Speaker 2: Hello', 'Speaker 1: Again']);
    expect(segments[1]!.capturedAt).toBe('2026-12-01T09:00:05.000Z');

    const { fetch, captured } = mockFetch([{ body: { id: 'm', happenedAt: '2026-12-01T09:00:00Z' } }, { status: 404 }]);
    const tldv = createTldvAdapter({ env: testEnv({ TLDV_API_KEY: 'k', FEATURE_TLDV_ALPHA: 'true' }), fetch, timeoutMs: 1000 });
    expect(await tldv.fetchTranscript('m').catch((e: unknown) => e)).toMatchObject({ code: 'UPSTREAM_NOT_READY' });
    expect(captured[0]!.headers['x-api-key']).toBe('k');
    expect(captured[0]!.headers['user-agent']).toContain('sensai-research-api');
  });
});

describe('notion and posthog', () => {
  test('notion splits long text into 2000-char rich_text chunks', () => {
    const [bullet] = buildFindingBlocks([{ claim: 'x'.repeat(4500), evidenceIds: ['e1'] }]);
    const chunks = (bullet as { bulleted_list_item: { rich_text: { text: { content: string } }[] } }).bulleted_list_item.rich_text;
    expect(chunks.map((chunk) => chunk.text.content.length)).toEqual([2000, 2000, 500]);
  });

  test('notion accepts the one-time verification request only before a secret is set', () => {
    const unconfigured = createNotionAdapter({ env: testEnv({ NOTION_TOKEN: 't' }), timeoutMs: 1000 });
    expect(unconfigured.verifyWebhook!(webhook('{"verification_token":"secret_x"}', {})).ok).toBe(true);
    expect(unconfigured.verifyWebhook!(webhook('{"id":"e","type":"page.created"}', {})).ok).toBe(false);
    const configured = createNotionAdapter({ env: testEnv({ NOTION_TOKEN: 't', NOTION_WEBHOOK_SECRET: 'v' }), timeoutMs: 1000 });
    const raw = '{"id":"e","type":"page.created","entity":{"id":"pg"}}';
    const signature = 'sha256=' + createHmac('sha256', 'v').update(raw).digest('hex');
    expect(configured.verifyWebhook!(webhook(raw, { 'x-notion-signature': signature }))).toMatchObject({ ok: true, eventId: 'e', externalId: 'pg' });
  });

  test('posthog creates draft open-text surveys in the configured project', async () => {
    const { fetch, captured } = mockFetch([{ status: 201, body: { id: 'sv' } }]);
    const posthog = createPostHogAdapter({ env: testEnv({ POSTHOG_PERSONAL_API_KEY: 'phx', POSTHOG_PROJECT_ID: '12' }), fetch, timeoutMs: 1000 });
    expect((await posthog.createSurvey({ title: 'NPS', questions: ['Why?'] })).externalId).toBe('sv');
    expect(captured[0]!.url).toBe('https://us.posthog.com/api/projects/12/surveys/');
    expect(captured[0]!.body).toEqual({ name: 'NPS', type: 'popover', questions: [{ type: 'open', question: 'Why?' }] });
  });
});

describe('standard webhooks', () => {
  const secret = 'whsec_' + Buffer.from('k'.repeat(24)).toString('base64');
  const sign = (id: string, ts: string, body: string) =>
    'v1,' + createHmac('sha256', Buffer.from('k'.repeat(24))).update(`${id}.${ts}.${body}`).digest('base64');

  test('accepts valid signatures (including rotated lists) and rejects stale timestamps', () => {
    const ts = String(Date.parse('2026-12-06T10:00:00Z') / 1000);
    const body = '{"type":"interview.completed"}';
    const valid = webhook(body, { 'webhook-id': 'msg_1', 'webhook-timestamp': ts, 'webhook-signature': `v1,old ${sign('msg_1', ts, body)}` });
    expect(verifyStandardWebhook(valid, secret)).toMatchObject({ ok: true, eventId: 'msg_1', eventType: 'interview.completed' });
    const stale = webhook(body, { 'webhook-id': 'msg_1', 'webhook-timestamp': String(Number(ts) - 600), 'webhook-signature': sign('msg_1', String(Number(ts) - 600), body) });
    expect(verifyStandardWebhook(stale, secret)).toEqual({ ok: false, reason: 'timestamp outside tolerance' });
    expect(verifyStandardWebhook(webhook(body, {}), secret).ok).toBe(false);
  });
});
