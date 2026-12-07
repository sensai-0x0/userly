import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { EvidenceId } from '../packages/research-engine/src/schemas/evidence.ts';
import type { ModelAvailability } from '../src/llm/catalog.ts';
import { apiContract, identifier, lifecycleContract, phaseId, workflowVersion } from '../src/workflow/contracts.ts';
import { apiPrefix, artifactQuery, fixtureProjectInput, httpContract, pageQuery, type ReadinessResponse } from '../src/workflow/http-contracts.ts';
import { impactContract } from '../src/workflow/impact.ts';
import { llmHttpContract } from '../src/workflow/llm-http-contracts.ts';
import type { ImpactIntelligenceProvider } from './impact-intelligence.ts';
import { routeImpact } from './impact-http.ts';
import type { OutcomeService } from './outcomes.ts';
import { suggest, type AssistanceProvider } from './assistance.ts';
import { authenticate, sessionOf, type Principal } from './auth.ts';
import { block, notFound, parse, WorkflowError } from './errors.ts';
import { findEvidence } from './evidence.ts';
import { routeLlm, type LlmHttp } from './llm-http.ts';
import {
  inspectLineage, inspectPhase, inspectRevisionTarget, journalRecord, queryArtifacts, summarize,
} from './read-model.ts';
import { WorkflowRunner } from './runner.ts';
import type { InterviewService } from './interview-service.ts';
import { routeInterview } from './interview-http.ts';
import { isCatalogPath, routeProjectCatalog } from './project-catalog-http.ts';
import type { SqliteProjectCatalog } from './sqlite-project-catalog.ts';
import { routeStages } from './stage-http.ts';
import type { StageService } from './stage-service.ts';

const maxBodyBytes = 512 * 1024;

/** Product Impact wiring: an optional generation provider for intelligence tasks and the outcome service. */
export interface ImpactServerOptions {
  readonly provider?: ImpactIntelligenceProvider | null;
  readonly outcomes?: OutcomeService | null;
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new WorkflowError(415, 'JSON_REQUIRED', 'Send an application/json request body.');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) throw new WorkflowError(413, 'BODY_TOO_LARGE', 'The request body exceeds 512 KiB.');
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch {
    throw new WorkflowError(400, 'INVALID_JSON', 'The request contains invalid JSON.');
  }
}

function queryOf(params: URLSearchParams) {
  const entries = [...params];
  const values = Object.fromEntries(entries);
  if (entries.length !== Object.keys(values).length) {
    throw new WorkflowError(400, 'DUPLICATE_QUERY', 'Each query parameter may appear only once.');
  }
  return values;
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
  });
  response.end(JSON.stringify(body));
}

export function createWorkflowServer(
  runner: WorkflowRunner, principals: readonly Principal[], assistance: AssistanceProvider | null = null, stages: StageService | null = null,
  readiness: () => ReadinessResponse = () => ({ status: 'ready', model: 'disabled' }),
  llm: LlmHttp | null = null,
  models: ModelAvailability | null = null,
  impact: ImpactServerOptions = {},
  interview: InterviewService | null = null,
  catalog: SqliteProjectCatalog | null = null,
) {
  const intelligence = impact.provider ?? null;
  const outcomes = impact.outcomes ?? null;
  return createServer({ requestTimeout: 15_000 }, async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const method = request.method;
      if (method === 'GET' && url.pathname === apiPrefix + '/health') {
        return send(response, 200, { status: 'ok', policyVersion: workflowVersion });
      }
      if (method === 'GET' && url.pathname === apiPrefix + '/health/ready') {
        const result = readiness();
        return send(response, result.status === 'ready' ? 200 : 503, result);
      }
      if (method === 'GET' && url.pathname === apiPrefix + '/models') {
        if (!models) return notFound('MODEL_CATALOG_DISABLED', 'This service does not expose a model catalogue.');
        return send(response, 200, models);
      }
      if (method === 'GET' && url.pathname === apiPrefix + '/contracts') {
        return send(response, 200, { ...httpContract(), workflow: apiContract(), llm: llmHttpContract(), impact: impactContract() });
      }
      if (method === 'GET' && url.pathname === apiPrefix + '/contracts/lifecycle') {
        return send(response, 200, lifecycleContract());
      }
      const session = url.pathname === apiPrefix + '/session';
      const catalogPath = isCatalogPath(url.pathname);
      if (!session && !catalogPath && url.pathname !== apiPrefix + '/projects' && !url.pathname.startsWith(apiPrefix + '/projects/')) {
        return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
      }

      const principal = authenticate(principals, request.headers.authorization);
      if (!principal) {
        response.setHeader('WWW-Authenticate', 'Bearer');
        throw new WorkflowError(401, 'AUTH_REQUIRED', 'Use a valid scoped bearer credential.');
      }
      if (session) {
        if (method !== 'GET') return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
        return send(response, 200, sessionOf(principal));
      }
      if (catalogPath) {
        if (!catalog || !method) return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
        const result = await routeProjectCatalog(catalog, runner, { method, url, principal, principals, readJson: () => readJson(request) });
        return send(response, result.status, result.body);
      }
      if (method === 'POST' && url.pathname === apiPrefix + '/projects') {
        const body = parse(fixtureProjectInput, await readJson(request));
        const view = await runner.createProject(principal, body);
        response.setHeader('Location', apiPrefix + '/projects/' + view.project.id);
        return send(response, 201, summarize(view, principal.role));
      }

      const parts = url.pathname.slice((apiPrefix + '/projects/').length).split('/');
      const id = parse(identifier, parts[0]);
      const [, resource, subresource] = parts;
      if (llm && stages && method && await routeLlm(llm, stages, { method, parts, principal, request, response }, send, readJson, readiness)) return;
      if (stages && method && await routeStages(stages, { method, parts, principal, request, response }, send, readJson)) return;
      if (method && resource === 'impact' && await routeImpact({ runner, stages, provider: intelligence, outcomes },
        { method, parts, principal, request, response, query: queryOf(url.searchParams) }, send, readJson)) return;
      if (interview && method && await routeInterview(interview, { method, parts, principal, request, response }, send, readJson)) return;
      if (parts.length > 3) return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');

      if (method === 'GET' && (resource === 'journal' || resource === 'audit') && subresource === undefined) {
        const { after = 0, limit = 25 } = parse(pageQuery, queryOf(url.searchParams));
        if (resource === 'journal') {
          const entries = await runner.journal(principal, id, { after, limit: limit + 1 });
          const items = entries.slice(0, limit).map(journalRecord);
          return send(response, 200, { items, nextAfter: entries.length > limit ? items[items.length - 1].revision : null });
        }
        const entries = await runner.audit(principal, id, { after, limit: limit + 1 });
        return send(response, 200, { items: entries.slice(0, limit), nextAfter: entries.length > limit ? after + limit : null });
      }

      const view = await runner.getProject(principal, id);
      if (method === 'GET') {
        if (resource === undefined) return send(response, 200, summarize(view, principal.role));
        if (resource === 'phases' && subresource !== undefined) {
          return send(response, 200, inspectPhase(view, parse(phaseId, subresource), principal.role));
        }
        if (resource === 'findings' && subresource === undefined) return send(response, 200, await runner.findings(principal, id));
        if (resource === 'artifacts') {
          const result = subresource === undefined
            ? queryArtifacts(view.project, parse(artifactQuery, queryOf(url.searchParams)))
            : inspectLineage(view.project, parse(identifier, subresource));
          return send(response, 200, result);
        }
        if (resource === 'evidence' && subresource !== undefined) {
          const evidenceId = parse(EvidenceId, subresource);
          const record = findEvidence(view.project, evidenceId)
            ?? notFound('EVIDENCE_NOT_FOUND', 'This project has no evidence with that ID.');
          return send(response, 200, record);
        }
        if (resource === 'revision-targets' && subresource !== undefined) {
          if (view.project.mode !== 'fixture' || principal.role !== 'author') {
            block('REVISION_TARGET_UNAVAILABLE', 'Only fixture authors can load active artifact content for revision.');
          }
          return send(response, 200, inspectRevisionTarget(view.project, parse(identifier, subresource)));
        }
      }
      if (method === 'POST' && (resource === 'assess' || resource === 'commands') && subresource === undefined) {
        if (view.project.mode !== 'fixture') {
          block('RESEARCH_WRITE_UNAVAILABLE', 'This transport accepts commands only for synthetic fixture projects.');
        }
        const body = await readJson(request);
        if (resource === 'assess') return send(response, 200, await runner.assess(principal, id, body));
        const result = await runner.execute(principal, id, body);
        return send(response, 200, { summary: summarize(result, principal.role), entry: journalRecord(result.entry), replayed: result.replayed });
      }
      if (method === 'POST' && resource === 'assistance' && subresource === undefined) {
        if (principal.role === 'operator') block('ROLE_DENIED', 'Operator credentials cannot request research assistance.');
        if (view.project.mode !== 'fixture') block('RESEARCH_ASSISTANCE_UNAVAILABLE', 'This service offers assistance for synthetic fixtures.');
        return send(response, 200, await suggest(assistance, view.project, await readJson(request), principal));
      }
      return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
    } catch (error) {
      request.resume();
      if (response.destroyed) return;
      if (response.headersSent) {
        response.destroy();
        return;
      }
      if (error instanceof WorkflowError) {
        send(response, error.status, { code: error.code, message: error.message, missing: error.missing });
      } else {
        send(response, 500, { code: 'INTERNAL_ERROR', message: 'The local workflow service could not handle this request.', missing: [] });
      }
    }
  });
}
