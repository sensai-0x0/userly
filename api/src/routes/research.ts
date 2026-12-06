// Projects and the research record: consent, evidence, findings, review, synthesis, evaluation,
// publication, phase transitions and deletion.
import { createRoute, z } from '@hono/zod-openapi';
import { accepted, idempotent } from '../http/idempotency.ts';
import { actionContext, type App } from '../http/types.ts';
import { toJob } from '../repositories/jobs.ts';
import { toProject } from '../repositories/projects.ts';
import { toEvidence, toFinding } from '../repositories/research.ts';
import {
  ConsentSchema,
  DependencyGraphSchema,
  EvidenceSchema,
  FindingSchema,
  JobSchema,
  ProjectSchema,
  ResourceSchema,
} from '../schemas/common.ts';
import { errorResponses, FindingParams, json, nextCursorHeader, PageQuery, ProjectParams } from '../schemas/params.ts';
import {
  CreateProjectBody,
  DeletionBody,
  EvaluateBody,
  PublishFindingsBody,
  ReviewFindingBody,
  SynthesizeBody,
  TransitionPhaseBody,
} from '../schemas/requests.ts';
import { dependencyGraph } from '../services/jobs.ts';
import { recordConsent } from '../services/operations.ts';
import { createProject, loadProject } from '../services/projects.ts';
import * as research from '../services/research.ts';
import { jobRoute, ok, validated } from './factory.ts';

const base = '/v1/projects/{project_id}';

const listRoute = <T extends z.ZodType>(path: string, operationId: string, tag: string, summary: string, item: T) =>
  createRoute({
    method: 'get',
    path,
    operationId,
    tags: [tag],
    summary,
    request: { params: ProjectParams, query: PageQuery },
    responses: { 200: { description: 'Success', headers: nextCursorHeader, content: json(z.array(item)) }, ...errorResponses },
  });

export function registerResearchRoutes(app: App): void {
  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/projects',
      operationId: 'create_project',
      tags: ['projects'],
      summary: 'Create a research project',
      request: { body: { required: true, content: json(CreateProjectBody) } },
      responses: { 201: ok(ProjectSchema, 'Created'), ...errorResponses },
    }),
    (c) => {
      const project = createProject(actionContext(c), c.req.valid('json').name);
      c.header('Location', `/v1/projects/${project.id}`);
      return c.json(toProject(project), 201);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: base,
      operationId: 'get_project',
      tags: ['projects'],
      summary: 'Get a project',
      request: { params: ProjectParams },
      responses: { 200: ok(ProjectSchema), ...errorResponses },
    }),
    (c) => c.json(toProject(loadProject(actionContext(c), c.req.valid('param').project_id)), 200),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: `${base}/consents`,
      operationId: 'record_consent',
      tags: ['privacy'],
      summary: 'Record a consent decision (append-only)',
      request: { params: ProjectParams, body: { required: true, content: json(ConsentSchema) } },
      responses: { 201: ok(ResourceSchema, 'Created'), ...errorResponses },
    }),
    (c) => {
      const { project_id: projectId } = c.req.valid('param');
      const resource = recordConsent(actionContext(c), projectId, c.req.valid('json'));
      c.header('Location', `/v1/projects/${projectId}/consents/${resource.id}`);
      return c.json(resource, 201);
    },
  );

  app.openapi(listRoute(`${base}/evidence`, 'list_evidence', 'research', 'List evidence', EvidenceSchema), (c) => {
    const { cursor, limit } = c.req.valid('query');
    const page = research.listEvidence(actionContext(c), c.req.valid('param').project_id, cursor, limit);
    if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
    return c.json(page.items.map(toEvidence), 200);
  });

  app.openapi(listRoute(`${base}/findings`, 'list_findings', 'research', 'List findings', FindingSchema), (c) => {
    const { cursor, limit } = c.req.valid('query');
    const page = research.listFindings(actionContext(c), c.req.valid('param').project_id, cursor, limit);
    if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
    return c.json(page.items.map(toFinding), 200);
  });

  app.openapi(listRoute(`${base}/jobs`, 'list_jobs', 'jobs', 'List jobs', JobSchema), (c) => {
    const { cursor, limit } = c.req.valid('query');
    const page = research.listJobs(actionContext(c), c.req.valid('param').project_id, cursor, limit);
    if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
    return c.json(page.items.map(toJob), 200);
  });

  app.openapi(
    createRoute({
      method: 'get',
      path: `${base}/dependency-graph`,
      operationId: 'get_dependency_graph',
      tags: ['research'],
      summary: 'Job dependency graph for the project',
      request: { params: ProjectParams, query: PageQuery },
      responses: { 200: ok(DependencyGraphSchema), ...errorResponses },
    }),
    (c) => c.json(dependencyGraph(actionContext(c), c.req.valid('param').project_id), 200),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: `${base}/findings/{finding_id}/review`,
      operationId: 'review_finding',
      tags: ['research'],
      summary: 'Approve or reject a finding (independent reviewer)',
      request: { params: FindingParams, body: { required: true, content: json(ReviewFindingBody) } },
      responses: { 200: ok(FindingSchema), ...errorResponses },
    }),
    (c) => {
      const { project_id: projectId, finding_id: findingId } = c.req.valid('param');
      const { decision, reason } = c.req.valid('json');
      return c.json(toFinding(research.reviewFinding(actionContext(c), projectId, findingId, decision, reason)), 200);
    },
  );

  const jobAction = <B extends z.ZodType>(
    route: ReturnType<typeof jobRoute<B>>,
    run: (ctx: ReturnType<typeof actionContext>, projectId: string, body: z.infer<B>) => Parameters<typeof toJob>[0],
  ) =>
    app.openapi(route, (c) => {
      const body = validated<z.infer<B>>(c, 'json');
      const { project_id: projectId } = validated<{ project_id: string }>(c, 'param');
      return idempotent(c, body, () => {
        const job = run(actionContext(c), projectId, body);
        return accepted(job, toJob(job));
      });
    });

  jobAction(
    jobRoute({ path: `${base}/syntheses`, operationId: 'synthesize_evidence', tag: 'claude', provider: 'claude', summary: 'Synthesise evidence into draft findings', body: SynthesizeBody }),
    (ctx, id, body) => research.synthesizeEvidence(ctx, id, body.evidence_ids, body.research_question),
  );
  jobAction(
    jobRoute({ path: `${base}/evaluations`, operationId: 'evaluate_synthesis', tag: 'research', summary: 'Evaluate findings against their cited evidence', body: EvaluateBody }),
    (ctx, id, body) => research.evaluateSynthesis(ctx, id, body.finding_ids),
  );
  jobAction(
    jobRoute({ path: `${base}/publications`, operationId: 'publish_findings', tag: 'notion', provider: 'notion', summary: 'Publish approved findings to Notion', body: PublishFindingsBody }),
    (ctx, id, body) => research.publishFindings(ctx, id, body.finding_ids, body.destination_key),
  );
  jobAction(
    jobRoute({ path: `${base}/phase-transitions`, operationId: 'transition_phase', tag: 'research', summary: 'Request a gated phase transition', body: TransitionPhaseBody }),
    (ctx, id, body) => research.transitionPhase(ctx, id, body.target_phase),
  );
  jobAction(
    jobRoute({ path: `${base}/privacy/deletion-jobs`, operationId: 'request_deletion', tag: 'privacy', summary: 'Withdraw consent and erase a participant', body: DeletionBody }),
    (ctx, id, body) => research.requestDeletion(ctx, id, body.participant_id),
  );
}
