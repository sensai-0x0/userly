// HTTP routing for Product Impact under /api/v1/projects/:id/impact… Returns false when the route is
// not an impact route. Reads are open to every scoped principal. Intelligence requests follow the
// assistance rules (no operators, synthetic fixtures only); outcome writes are for fixture authors.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { identifier } from '../src/workflow/artifacts.ts';
import { deliveryRecords } from '../src/workflow/impact-delivery.ts';
import { impactEventsResponse, summariseRun, toImpactEvent } from '../src/workflow/impact-events.ts';
import { affectedBy, changesOf, ImpactLookupError, relationships } from '../src/workflow/impact-graph.ts';
import { traceStep } from '../src/workflow/impact.ts';
import { pageQuery } from '../src/workflow/http-contracts.ts';
import type { Principal } from './auth.ts';
import { block, hold, notFound, parse } from './errors.ts';
import type { ImpactIntelligenceProvider } from './impact-intelligence.ts';
import { impactStepDetail } from './impact.ts';
import { runIntelligence } from './impact-intelligence.ts';
import { requirePayloadAccess, type OutcomeService } from './outcomes.ts';
import type { WorkflowRunner } from './runner.ts';
import type { StageService } from './stage-service.ts';

type Send = (response: ServerResponse, status: number, body: unknown) => void;
type ReadJson = (request: IncomingMessage) => Promise<unknown>;

export interface ImpactRouteDeps {
  readonly runner: WorkflowRunner;
  readonly stages: StageService | null;
  readonly provider: ImpactIntelligenceProvider | null;
  readonly outcomes: OutcomeService | null;
}

export interface ImpactRoute {
  readonly method: string;
  readonly parts: readonly string[];
  readonly query: Record<string, string>;
  readonly principal: Principal;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
}

const recentRuns = 10;

/** The scoped trace, including outcome measurements when an outcome store is configured. */
function traced(deps: ImpactRouteDeps, principal: Principal, id: string) {
  const outcomes = deps.outcomes;
  return deps.runner.impact(principal, id, outcomes ? (projectId) => outcomes.list(principal, projectId) : undefined);
}

async function events(deps: ImpactRouteDeps, principal: Principal, id: string, query: Record<string, string>) {
  const { after = 0, limit = 25 } = parse(pageQuery, query);
  const { project } = await deps.runner.impact(principal, id);
  const entries = await deps.runner.journal(principal, id, { after, limit: limit + 1 });
  const items = entries.slice(0, limit).map((entry) => toImpactEvent(project, entry));
  const runs = deps.stages ? await deps.stages.store.listRuns(id, recentRuns) : [];
  return impactEventsResponse.parse({
    contractVersion: 'impact-1', projectId: id, items,
    nextAfter: entries.length > limit ? items[items.length - 1].revision : null, runs: runs.map(summariseRun),
  });
}

/** Read models over the scoped project: relationships, delivery, and per-artifact changes or impact. */
async function readModel(deps: ImpactRouteDeps, principal: Principal, parts: readonly string[]): Promise<unknown | null> {
  const [id, , sub, artifactId, view] = parts;
  const load = async () => (await deps.runner.impact(principal, id)).project;
  if (parts.length === 3 && sub === 'relationships') return relationships(await load());
  if (parts.length === 3 && sub === 'delivery') {
    const project = await load();
    requirePayloadAccess(principal, project.mode);
    return deliveryRecords(project);
  }
  if (parts.length === 3 && sub === 'outcomes') return outcomesOf(deps).view(principal, id);
  if (parts.length === 5 && sub === 'artifacts' && (view === 'changes' || view === 'affected')) {
    const project = await load();
    const target = parse(identifier, artifactId);
    try {
      return view === 'changes' ? changesOf(project, target) : affectedBy(project, target);
    } catch (error) {
      if (error instanceof ImpactLookupError) {
        if (error.code === 'ARTIFACT_NOT_FOUND') notFound(error.code, error.message);
        hold(error.code, error.message);
      }
      throw error;
    }
  }
  return null;
}

function outcomesOf(deps: ImpactRouteDeps): OutcomeService {
  return deps.outcomes ?? hold('OUTCOMES_DISABLED', 'Outcome measurements are not configured on this service.');
}

export async function routeImpact(deps: ImpactRouteDeps, route: ImpactRoute, send: Send, readJson: ReadJson): Promise<boolean> {
  const { method, parts, principal, request, response, query } = route;
  const [id, resource, sub, action] = parts;
  if (resource !== 'impact') return false;
  if (method === 'GET' && sub === 'events' && action === undefined) {
    send(response, 200, await events(deps, principal, id, query));
    return true;
  }
  if (method === 'GET') {
    const model = await readModel(deps, principal, parts);
    if (model !== null) {
      send(response, 200, model);
      return true;
    }
  }
  if (method === 'GET' && action === undefined) {
    const { project, trace } = await traced(deps, principal, id);
    send(response, 200, sub === undefined ? trace : impactStepDetail(project, trace, parse(traceStep, sub)));
    return true;
  }
  if (method === 'POST' && sub === 'outcomes' && action === undefined) {
    send(response, 201, await outcomesOf(deps).record(principal, id, await readJson(request)));
    return true;
  }
  if (method === 'POST' && sub !== undefined && action === 'intelligence' && parts.length === 4) {
    const step = parse(traceStep, sub);
    const { project, trace } = await traced(deps, principal, id);
    if (principal.role === 'operator') block('ROLE_DENIED', 'Operator credentials cannot request research intelligence.');
    if (project.mode !== 'fixture') block('RESEARCH_ASSISTANCE_UNAVAILABLE', 'This service offers intelligence for synthetic fixtures.');
    send(response, 200, await runIntelligence(project, trace, step, await readJson(request), { provider: deps.provider }));
    return true;
  }
  return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
}
