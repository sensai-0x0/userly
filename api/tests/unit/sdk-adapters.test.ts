// Adapters built on vendor SDKs (Brevo, Make, Google Meet, Notion) with injected fake clients,
// plus the registry's disabled-by-default behaviour.
import { describe, expect, test } from 'bun:test';
import { createBrevoAdapter } from '../../src/providers/brevo.ts';
import { createMeetAdapter } from '../../src/providers/google-meet.ts';
import { createMakeAdapter } from '../../src/providers/make.ts';
import { createNotionAdapter } from '../../src/providers/notion.ts';
import { createProviderRegistry } from '../../src/providers/registry.ts';
import { providers } from '../../src/schemas/common.ts';
import { testEnv } from '../helpers.ts';

const statusError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { statusCode: status });
const ctx = (env: Record<string, string> = {}) => ({ env: testEnv(env), timeoutMs: 1000 });

describe('registry', () => {
  test('every adapter is disabled without credentials and health reports disconnected', async () => {
    const registry = createProviderRegistry(ctx());
    for (const id of providers) {
      expect(registry[id].enabled).toBe(false);
    }
    expect(await registry.koji.healthCheck()).toBe('disconnected');
    expect(await registry.tldv.healthCheck()).toBe('disconnected');
    await expect(registry.tally.createForm({ title: 't', questions: [] })).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
    await expect(registry.claude.synthesize({ researchQuestion: 'q', evidence: [] })).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
  });

  test('a legacy environment credential cannot enable direct Claude calls from the API', async () => {
    const registry = createProviderRegistry(ctx({ ANTHROPIC_API_KEY: 'synthetic-fixture-key' }));
    expect(registry.claude.enabled).toBe(false);
    expect(await registry.claude.healthCheck()).toBe('disconnected');
  });
});

describe('brevo', () => {
  const fake = (overrides: Record<string, unknown> = {}) => {
    const calls: Record<string, unknown[]> = {};
    const track = (name: string, impl: (arg: unknown) => unknown) => async (arg: unknown) => ((calls[name] = [arg]), impl(arg));
    const client = {
      account: { getAccount: track('account', () => ({ email: 'ops@x' })) },
      contacts: {
        getContactInfo: track('getContactInfo', () => ({ emailBlacklisted: true })),
        deleteContact: track('deleteContact', () => undefined),
      },
      transactionalEmails: { sendTransacEmail: track('send', () => ({ messageId: '<m@x>' })) },
      ...overrides,
    };
    return { client: client as never, calls };
  };

  test('maps template keys, checks blacklist, sends and deletes', async () => {
    const { client, calls } = fake();
    const brevo = createBrevoAdapter(ctx({ BREVO_TEMPLATES: '{"invite":"12","bad":"x"}' }), client);
    expect(brevo.enabled).toBe(true);
    expect(brevo.resolveTemplate('invite')).toBe(12);
    expect(brevo.resolveTemplate('bad')).toBeNull();
    expect(await brevo.isContactBlocked('a@b.co')).toBe(true);
    expect((await brevo.sendTemplate({ templateId: 12, email: 'a@b.co', name: 'A', params: { k: 'v' } })).externalId).toBe('<m@x>');
    expect(calls.send?.[0]).toEqual({ templateId: 12, to: [{ email: 'a@b.co', name: 'A' }], params: { k: 'v' } });
    await brevo.deleteContact('a@b.co');
    expect(await brevo.healthCheck()).toBe('connected');
  });

  test('treats unknown contacts as not blocked and classifies SDK errors', async () => {
    const { client } = fake({
      contacts: {
        getContactInfo: async () => {
          throw statusError(404);
        },
        deleteContact: async () => {
          throw statusError(404);
        },
      },
      transactionalEmails: {
        sendTransacEmail: async () => {
          throw statusError(429);
        },
      },
      account: {
        getAccount: async () => {
          throw statusError(401);
        },
      },
    });
    const brevo = createBrevoAdapter(ctx(), client);
    expect(await brevo.isContactBlocked('a@b.co')).toBe(false);
    await brevo.deleteContact('a@b.co');
    await expect(brevo.sendTemplate({ templateId: 1, email: 'a@b.co', params: {} })).rejects.toMatchObject({
      code: 'UPSTREAM_RATE_LIMITED',
      retryable: true,
    });
    expect(await brevo.healthCheck()).toBe('disconnected');
  });

  test('webhooks require the shared bearer token and derive a stable dedupe key', () => {
    const brevo = createBrevoAdapter(ctx({ BREVO_WEBHOOK_TOKEN: 'tok' }), fake().client);
    const raw = '{"event":"delivered","message-id":"<m@x>","ts_event":1700000000}';
    const hook = (auth: string) => ({ headers: new Headers({ authorization: auth }), query: new URLSearchParams(), rawBody: raw, receivedAt: new Date() });
    expect(brevo.verifyWebhook!(hook('Bearer nope')).ok).toBe(false);
    const first = brevo.verifyWebhook!(hook('Bearer tok'));
    expect(first).toMatchObject({ ok: true, eventType: 'delivered', externalId: '<m@x>' });
    expect(brevo.verifyWebhook!(hook('Bearer tok'))).toEqual(first);
  });
});

describe('make', () => {
  test('runs allow-listed scenarios non-responsively', async () => {
    const runs: unknown[][] = [];
    const client = {
      users: { me: async () => ({ id: 1 }) },
      scenarios: { run: async (...args: unknown[]) => (runs.push(args), { executionId: 'ex1' }) },
    };
    const make = createMakeAdapter(ctx({ MAKE_SCENARIOS: '{"sync":"77"}' }), client as never);
    expect(make.resolveScenario('sync')).toBe(77);
    expect(make.resolveScenario('missing')).toBeNull();
    expect((await make.runScenario(77, { project_id: 'p' })).externalId).toBe('ex1');
    expect(runs[0]).toEqual([77, { project_id: 'p' }, { responsive: false }]);
    expect(await make.healthCheck()).toBe('connected');
  });

  test('maps SDK failures and reports disabled state', async () => {
    const client = { users: { me: async () => { throw statusError(503); } }, scenarios: { run: async () => { throw statusError(400); } } };
    const make = createMakeAdapter(ctx(), client as never);
    await expect(make.runScenario(1, {})).rejects.toMatchObject({ code: 'UPSTREAM_REJECTED', retryable: false });
    expect(await make.healthCheck()).toBe('degraded');
    expect(make.verifyWebhook!({ headers: new Headers(), query: new URLSearchParams(), rawBody: '{}', receivedAt: new Date() }).ok).toBe(false);
  });
});

describe('google meet', () => {
  test('creates trusted spaces and probes conference records', async () => {
    const created: unknown[] = [];
    const client = {
      spaces: { create: async (params: unknown) => (created.push(params), { data: { name: 'spaces/x', meetingUri: 'https://meet.google.com/x' } }) },
      conferenceRecords: { list: async () => ({ data: {} }) },
    };
    const meet = createMeetAdapter(ctx(), client as never);
    expect(await meet.createSpace()).toEqual({ externalId: 'spaces/x', meetingUri: 'https://meet.google.com/x' });
    expect(created[0]).toEqual({ requestBody: { config: { accessType: 'TRUSTED' } } });
    expect(await meet.healthCheck()).toBe('connected');
  });

  test('a space without a name is an upstream failure', async () => {
    const meet = createMeetAdapter(ctx(), { spaces: { create: async () => ({ data: {} }) } } as never);
    await expect(meet.createSpace()).rejects.toMatchObject({ provider: 'google-meet' });
  });
});

describe('notion publishing', () => {
  test('creates the page under the data source and appends overflow blocks in batches of 100', async () => {
    const appended: unknown[] = [];
    let created: Record<string, unknown> | null = null;
    const client = {
      users: { me: async () => ({ id: 'bot' }) },
      pages: { create: async (params: Record<string, unknown>) => ((created = params), { id: 'pg', url: 'https://notion.so/pg' }) },
      blocks: { children: { append: async (params: unknown) => (appended.push(params), {}) } },
    };
    const notion = createNotionAdapter(ctx({ NOTION_DESTINATIONS: '{"reports":"ds"}' }), client as never);
    expect(notion.resolveDestination('reports')).toBe('ds');
    const findings = Array.from({ length: 120 }, (_, i) => ({ claim: `Claim ${i}`, evidenceIds: ['e'] }));
    expect(await notion.publishPage({ dataSourceId: 'ds', title: 'Report', findings })).toEqual({ externalId: 'pg', url: 'https://notion.so/pg' });
    expect(created!.parent).toEqual({ type: 'data_source_id', data_source_id: 'ds' });
    expect((created!.children as unknown[]).length).toBe(100);
    expect(appended).toHaveLength(2);
    expect(await notion.healthCheck()).toBe('connected');
  });
});
