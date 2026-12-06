// Test harness: in-memory store, controllable clock, fake provider adapters, and the real
// workflow server (tests/support) as the owner of projects, findings and principals.
import { createApp } from '../src/app.ts';
import { loadEnv, type Env } from '../src/config/env.ts';
import { createContainer, type Container } from '../src/container.ts';
import { createWorker } from '../src/jobs/worker.ts';
import type { Clock } from '../src/lib/clock.ts';
import { createLogger } from '../src/lib/logger.ts';
import type { ProviderAdapter, ProviderRegistry } from '../src/providers/types.ts';
import { openSqliteStore } from '../src/repositories/sqlite/store.ts';
import { createHttpWorkflowGateway } from '../src/workflow/http-gateway.ts';
import { startWorkflowServer, tokenFor, type PrincipalName, type WorkflowServer } from './support/workflow-server.ts';

export { tokenFor, type PrincipalName };

export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_PATH: ':memory:',
  WORKFLOW_SERVICE_TOKEN: tokenFor('service'),
  SESSION_CACHE_MS: '0',
  PII_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  RATE_LIMIT_MAX: '10000',
  WORKER_ENABLED: 'false',
  JOB_MAX_ATTEMPTS: '3',
};

export function testEnv(overrides: Record<string, string> = {}): Env {
  return loadEnv({ ...TEST_ENV, ...overrides });
}

export class TestClock implements Clock {
  private current: number;
  constructor(start = '2026-12-06T10:00:00.000Z') {
    this.current = Date.parse(start);
  }
  now() {
    return new Date(this.current);
  }
  advance(ms: number) {
    this.current += ms;
  }
}

/** Sequential, valid v4-shaped UUIDs so assertions are deterministic. */
export function sequentialIds(): () => string {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${counter.toString(16).padStart(12, '0')}`;
  };
}

type Calls = Record<string, unknown[][]>;

function base(id: ProviderAdapter['id']): ProviderAdapter {
  return { id, capabilities: ['test'], enabled: true, healthCheck: async () => 'connected' };
}

/** Fake adapters that record calls. Override any method per test via `overrides`. */
export function fakeProviders(overrides: Partial<{ [K in keyof ProviderRegistry]: Partial<ProviderRegistry[K]> }> = {}) {
  const calls: Calls = {};
  const record = (name: string, result: unknown) => async (...args: unknown[]) => {
    (calls[name] ??= []).push(args);
    return typeof result === 'function' ? (result as (...a: unknown[]) => unknown)(...args) : result;
  };
  const registry: ProviderRegistry = {
    tally: { ...base('tally'), createForm: record('tally.createForm', { externalId: 'form_1' }), ...overrides.tally },
    attio: {
      ...base('attio'),
      assertPerson: record('attio.assertPerson', { externalId: 'rec_1' }),
      deletePerson: record('attio.deletePerson', undefined),
      ...overrides.attio,
    },
    brevo: {
      ...base('brevo'),
      resolveTemplate: (key: string) => (key === 'invite' ? 11 : null),
      isContactBlocked: record('brevo.isContactBlocked', false),
      sendTemplate: record('brevo.sendTemplate', { externalId: 'msg_1' }),
      deleteContact: record('brevo.deleteContact', undefined),
      ...overrides.brevo,
    },
    make: {
      ...base('make'),
      resolveScenario: (key: string) => (key === 'sync' ? 42 : null),
      runScenario: record('make.runScenario', { externalId: 'exec_1' }),
      ...overrides.make,
    },
    cal: {
      ...base('cal'),
      resolveEventType: (key: string) => (key === 'interview-30' ? 7 : null),
      createBooking: record('cal.createBooking', { externalId: 'bk_1' }),
      cancelBooking: record('cal.cancelBooking', undefined),
      ...overrides.cal,
    },
    koji: {
      ...base('koji'),
      fetchInterview: record('koji.fetchInterview', {
        externalId: 'iv_1',
        complete: true,
        segments: [
          { sourceId: 'iv_1:m2', content: 'Q: How do you search?\nA: I give up after two tries.', capturedAt: '2026-12-01T09:00:00Z' },
          { sourceId: 'iv_1:m4', content: 'Q: Why?\nA: Filters reset every time.', capturedAt: '2026-12-01T09:01:00Z' },
        ],
      }),
      ...overrides.koji,
    },
    tldv: {
      ...base('tldv'),
      fetchTranscript: record('tldv.fetchTranscript', { externalId: 'mt_1', segments: [] }),
      ...overrides.tldv,
    },
    'google-meet': {
      ...base('google-meet'),
      createSpace: record('meet.createSpace', { externalId: 'spaces/abc', meetingUri: 'https://meet.google.com/abc' }),
      ...overrides['google-meet'],
    },
    notion: {
      ...base('notion'),
      resolveDestination: (key: string) => (key === 'reports' ? 'ds_1' : null),
      publishPage: record('notion.publishPage', { externalId: 'page_1', url: 'https://notion.so/page_1' }),
      ...overrides.notion,
    },
    claude: {
      ...base('claude'),
      synthesize: record('claude.synthesize', (input: { evidence: { id: string }[] }) => ({
        findings: [{ claim: 'Participants abandon search because filters reset.', evidenceIds: input.evidence.map((item) => item.id) }],
      })),
      evaluate: record('claude.evaluate', (input: { findings: { id: string }[] }) => ({
        verdicts: input.findings.map((finding) => ({ findingId: finding.id, supported: true, rationale: 'Cited directly.' })),
      })),
      ...overrides.claude,
    },
    posthog: { ...base('posthog'), createSurvey: record('posthog.createSurvey', { externalId: 'srv_1' }), ...overrides.posthog },
  } as ProviderRegistry;
  return { registry, calls };
}

export interface Harness {
  readonly container: Container;
  readonly app: ReturnType<typeof createApp>;
  readonly clock: TestClock;
  readonly calls: Calls;
  readonly worker: ReturnType<typeof createWorker>;
  readonly workflow: WorkflowServer;
  token(name: PrincipalName): string;
  request(method: string, path: string, options?: { token?: string; body?: unknown; headers?: Record<string, string> }): Promise<Response>;
  close(): Promise<void>;
}

export async function createHarness(
  options: { env?: Record<string, string>; providers?: Parameters<typeof fakeProviders>[0] } = {},
): Promise<Harness> {
  const workflow = await startWorkflowServer();
  const env = testEnv({ WORKFLOW_API_URL: workflow.baseUrl, ...options.env });
  const clock = new TestClock();
  const { registry, calls } = fakeProviders(options.providers);
  const container = createContainer(env, {
    store: openSqliteStore(':memory:'),
    workflow: createHttpWorkflowGateway({ baseUrl: workflow.baseUrl, timeoutMs: 2_000 }),
    logger: createLogger('silent'),
    clock,
    ids: sequentialIds(),
    providers: registry,
  });
  const app = createApp(container, { workerRunning: () => true });
  const worker = createWorker(container);
  return {
    container,
    app,
    clock,
    calls,
    worker,
    workflow,
    token: tokenFor,
    request: async (method, path, { token, body, headers = {} } = {}) =>
      app.request(path, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      }),
    async close() {
      await worker.stop();
      await container.store.close();
      await workflow.close();
    },
  };
}

/** Create a fixture project in the workflow server through this API. */
export async function createProject(h: Harness, id = 'search-ux', token = h.token('alice')): Promise<string> {
  const res = await h.request('POST', '/v1/projects', { token, body: { id, name: 'Search UX', mode: 'fixture' } });
  if (res.status !== 201) throw new Error(`createProject failed: ${res.status} ${await res.text()}`);
  return id;
}
