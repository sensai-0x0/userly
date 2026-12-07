// Typed client for the Product Impact routes (impact-1). Every response is schema-validated with
// the same contracts the server publishes; errors carry the service's plain-language message only.
import type { z } from 'zod';
import { impactStepResponse } from '../workflow/http-contracts.ts';
import { impactTrace, type ImpactTrace, type TraceStep } from '../workflow/impact.ts';
import { impactEventsResponse, type ImpactEventsResponse } from '../workflow/impact-events.ts';
import { intelligenceResponse, type IntelligenceTask } from '../workflow/impact-intelligence.ts';
import { projectPath, type RuntimeSession } from './runtime-client.ts';
import { requestApi } from './stage-client.ts';

export type ImpactStepDetail = z.infer<typeof impactStepResponse>;

const impactPath = (session: RuntimeSession) => projectPath(session) + '/impact';

export const getImpactTrace = (session: RuntimeSession, signal?: AbortSignal): Promise<ImpactTrace> =>
  requestApi(impactPath(session), impactTrace, { token: session.token, signal });

export const getImpactStep = (session: RuntimeSession, step: TraceStep, signal?: AbortSignal): Promise<ImpactStepDetail> =>
  requestApi(impactPath(session) + '/' + step, impactStepResponse, { token: session.token, signal });

/** One grounded intelligence task on a step. The answer is untrusted and never stored by the service. */
export const askImpact = (session: RuntimeSession, step: TraceStep, task: IntelligenceTask, expectedRevision: number, signal?: AbortSignal) =>
  requestApi(impactPath(session) + '/' + step + '/intelligence', intelligenceResponse,
    { token: session.token, body: { task, expectedRevision }, signal });

/** Recorded activity: committed research commands mapped to steps, and recent documentation runs. */
export const getImpactEvents = (session: RuntimeSession, signal?: AbortSignal): Promise<ImpactEventsResponse> =>
  requestApi(impactPath(session) + '/events?limit=10', impactEventsResponse, { token: session.token, signal });

/**
 * Synthetic fixtures (src/workflow/fixtures/impact) for previewing the recorded trace without a
 * service: browser tests, or development with VITE_USERLY_IMPACT_FIXTURES=true. Never in production.
 */
export function impactFixturesEnabled(): boolean {
  return import.meta.env.MODE === 'test' || (import.meta.env.DEV && import.meta.env.VITE_USERLY_IMPACT_FIXTURES === 'true');
}

export const impactFixtureNames = [
  'empty', 'intent-drafted', 'evidence-partial', 'decision-reviewed', 'delivered', 'intent-revised', 'assumption-contradicted',
] as const;
export type ImpactFixtureName = (typeof impactFixtureNames)[number];

// Production builds replace MODE with a literal, so this branch and its fixture chunks are dropped.
const fixtureFiles: Record<string, () => Promise<{ trace: unknown }>> = import.meta.env.MODE === 'production'
  ? {}
  : import.meta.glob<{ trace: unknown }>('../workflow/fixtures/impact/*.json', { import: 'default' });

/** Loads and validates one fixture. Fails closed when fixtures are disabled or the file drifted. */
export async function loadImpactFixture(name: ImpactFixtureName): Promise<ImpactTrace> {
  if (!impactFixturesEnabled()) throw new Error('Synthetic impact fixtures are not available in this build.');
  const load = fixtureFiles['../workflow/fixtures/impact/' + name + '.json'];
  if (!load) throw new Error('No synthetic impact fixture named ' + name + '.');
  return impactTrace.parse((await load()).trace);
}
