// Runs the real workflow server (../../server) in-process for tests, so this service is tested
// against the actual owner of projects, phases, findings and principals rather than a mock.
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// The workflow server is loaded at runtime, not imported statically, so this package's
// typecheck stays independent of the root package (each is checked under its own settings).
// These local types describe only what the tests use.
interface Principal {
  readonly id: string;
  readonly role: 'author' | 'reviewer' | 'operator';
  readonly projects: '*' | string[];
  readonly tokenSha256: string;
}
interface MemoryStore {
  createProject(project: Record<string, unknown>): Promise<void>;
}
interface WorkflowModules {
  auth: { tokenDigest(token: string): string };
  digest: { hashPayload(value: unknown): string };
  gate: { createProject(input: { id: string; name: string; mode: 'fixture' }): Record<string, unknown> & { phases: Record<string, unknown> } };
  http: { createWorkflowServer(runner: unknown, principals: readonly Principal[]): Server };
  runner: { WorkflowRunner: new (store: MemoryStore, now: () => string) => unknown };
  store: { MemoryStore: new () => MemoryStore };
}

const serverModule = (name: string) => import(new URL(`../../../server/${name}.ts`, import.meta.url).href);

async function loadWorkflowModules(): Promise<WorkflowModules> {
  const [auth, digest, gate, http, runner, store] = await Promise.all(
    ['auth', 'digest', 'gate', 'http', 'runner', 'store'].map(serverModule),
  );
  return { auth, digest, gate, http, runner, store } as WorkflowModules;
}

export const PRINCIPALS = {
  alice: { role: 'author', projects: '*' },
  bob: { role: 'author', projects: '*' },
  rob: { role: 'reviewer', projects: '*' },
  ops: { role: 'operator', projects: '*' },
  service: { role: 'operator', projects: '*' },
  sam: { role: 'reviewer', projects: ['search-ux'] },
  eve: { role: 'author', projects: ['elsewhere'] },
} as const satisfies Record<string, { role: Principal['role']; projects: '*' | readonly string[] }>;

export type PrincipalName = keyof typeof PRINCIPALS;

export const tokenFor = (name: PrincipalName) => `test-workflow-credential-${name}`;

export interface WorkflowServer {
  readonly baseUrl: string;
  readonly store: MemoryStore;
  /** Seed a fixture project whose synthesis phase holds one drafted ux_report. Returns its id and digest. */
  seedReport(projectId: string, author?: PrincipalName): Promise<{ artifactId: string; digest: string }>;
  close(): Promise<void>;
}

export async function startWorkflowServer(): Promise<WorkflowServer> {
  const { auth, digest, gate, http, runner, store: stores } = await loadWorkflowModules();
  const { tokenDigest } = auth;
  const { hashPayload } = digest;
  const { createProject } = gate;
  const { createWorkflowServer } = http;
  const { WorkflowRunner } = runner;
  const { MemoryStore } = stores;
  const principals: Principal[] = Object.entries(PRINCIPALS).map(([id, value]) => ({
    id,
    role: value.role,
    projects: value.projects === '*' ? '*' : [...value.projects],
    tokenSha256: tokenDigest(tokenFor(id as PrincipalName)),
  }));
  const store = new MemoryStore();
  const server = createWorkflowServer(new WorkflowRunner(store, () => '2026-12-06T10:00:00.000Z'), principals);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    store,
    async seedReport(projectId, author = 'alice') {
      const data = {
        decision: 'Decide whether to rebuild search filters.',
        findings: [{
          id: 'filters-reset', observation: 'Filters reset after each search.', interpretation: 'Participants lose work and give up.',
          confidence: 'medium' as const, evidenceRefs: ['usability-readout-1'],
        }],
        limitations: ['Synthetic fixture.'], recommendations: ['Persist filter state between searches.'],
      };
      const artifactId = 'ux-report-1';
      const digest = hashPayload({ project: projectId, phase: 'synthesis', kind: 'ux_report', data, inputs: [], revision: 1 });
      const base = createProject({ id: projectId, name: 'Search UX', mode: 'fixture' });
      await store.createProject({
        ...base,
        revision: 1,
        phases: { ...base.phases, synthesis: { state: 'report_drafted', artifactIds: [artifactId] } },
        artifacts: [{ id: artifactId, kind: 'ux_report', phase: 'synthesis', revision: 1, author, digest, inputs: [], data, createdAt: '2026-12-06T09:00:00.000Z' }],
      });
      return { artifactId, digest };
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        if (!server.listening) return resolve();
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
