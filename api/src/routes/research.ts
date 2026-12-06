// Projects (pass-through to the workflow server), workflow commands, and the research record:
// consent, evidence, findings, syntheses, evaluation, publication and deletion.
import { createRoute, z } from '@hono/zod-openapi';
import { accepted, idempotent } from '../http/idempotency.ts';
import { toCommandResult, toEvidence, toFinding, toJob, toProject, toSynthesis } from '../http/mappers.ts';
import { actionContext, type App } from '../http/types.ts';
import type { JobRecord } from '../repositories/ports.ts';
import {
  ConsentSchema,
  DependencyGraphSchema,
  EvidenceSchema,
  FindingSchema,
  JobSchema,
  ProjectSchema,
  ResourceSchema,
  SynthesisSchema,
  WorkflowCommandResultSchema,
} from '../schemas/common.ts';
import { errorResponses, json, nextCursorHeader, PageQuery, ProjectParams, SynthesisParams } from '../schemas/params.ts';
import {
  CreateProjectBody,
  DeletionBody,
  EvaluateBody,
  PublishFindingsBody,
  SynthesizeBody,
  WorkflowCommandBody,
} from '../schemas/requests.ts';
import type { ActionContext } from '../services/context.ts';
import { dependencyGraph } from '../services/jobs.ts';
import { recordConsent } from '../services/operations.ts';
import { createProject, loadProject, submitWorkflowCommand } from '../services/projects.ts';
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

function registerProjectRoutes(app: App): void {
  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/projects',
      operationId: 'create_project',
      tags: ['projects'],
      summary: 'Create a research project in the workflow server',
      request: { body: { required: true, content: json(CreateProjectBody) } },
      responses: { 201: ok(ProjectSchema, 'Created'), ...errorResponses },
    }),
    async (c) => {
      const project = await createProject(actionContext(c), c.req.valid('json'));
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
      summary: 'Get a project and its workflow phases',
      request: { params: ProjectParams },
      responses: { 200: ok(ProjectSchema), ...errorResponses },
    }),
    async (c) => c.json(toProject(await loadProject(actionContext(c), c.req.valid('param').project_id)), 200),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: `${base}/workflow-commands`,
      operationId: 'submit_workflow_command',
      tags: ['projects'],
      summary: 'Submit one gated workflow command (phase transition, artifact draft or review)',
      description:
        'Forwarded to the workflow runner and gate, which validate, apply and journal it. Retrying with the same key replays the original outcome.',
      request: { params: ProjectParams, body: { required: true, content: json(WorkflowCommandBody) } },
      responses: { 200: ok(WorkflowCommandResultSchema), ...errorResponses },
    }),
    async (c) => {
      const { expected_revision: expectedRevision, inputs, ...command } = c.req.valid('json');
      const result = await submitWorkflowCommand(actionContext(c), c.req.valid('param').project_id, {
        ...command,
        expectedRevision,
        inputs: inputs ?? [],
      });
      return c.json(toCommandResult(result), 200);
    },
  );
}

function registerRecordRoutes(app: App): void {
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
    async (c) => {
      const { project_id: projectId } = c.req.valid('param');
      const resource = await recordConsent(actionContext(c), projectId, c.req.valid('json'));
      c.header('Location', `/v1/projects/${projectId}/consents/${resource.id}`);
      return c.json(resource, 201);
    },
  );

  app.openapi(listRoute(`${base}/evidence`, 'list_evidence', 'research', 'List evidence', EvidenceSchema), async (c) => {
    const { cursor, limit } = c.req.valid('query');
    const page = await research.listEvidence(actionContext(c), c.req.valid('param').project_id, cursor, limit);
    if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
    return c.json(page.items.map(toEvidence), 200);
  });

  app.openapi(
    listRoute(`${base}/findings`, 'list_findings', 'research', 'List findings of active ux_report artifacts', FindingSchema),
    async (c) => {
      const { cursor, limit } = c.req.valid('query');
      const page = await research.listFindings(actionContext(c), c.req.valid('param').project_id, cursor, limit);
      if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
      return c.json(page.items.map(toFinding), 200);
    },
  );

  app.openapi(listRoute(`${base}/jobs`, 'list_jobs', 'jobs', 'List jobs', JobSchema), async (c) => {
    const { cursor, limit } = c.req.valid('query');
    const page = await research.listJobs(actionContext(c), c.req.valid('param').project_id, cursor, limit);
    if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
    return c.json(page.items.map(toJob), 200);
  });

  app.openapi(
    createRoute({
      method: 'get',
      path: `${base}/syntheses/{synthesis_id}`,
      operationId: 'get_synthesis',
      tags: ['claude'],
      summary: 'Get an untrusted synthesis draft',
      request: { params: SynthesisParams },
      responses: { 200: ok(SynthesisSchema), ...errorResponses },
    }),
    async (c) => {
      const { project_id: projectId, synthesis_id: synthesisId } = c.req.valid('param');
      return c.json(toSynthesis(await research.getSynthesis(actionContext(c), projectId, synthesisId)), 200);
    },
  );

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
    async (c) => c.json(await dependencyGraph(actionContext(c), c.req.valid('param').project_id), 200),
  );
}

function registerJobActions(app: App): void {
  const jobAction = <B extends z.ZodType>(
    route: ReturnType<typeof jobRoute<B>>,
    run: (ctx: ActionContext, projectId: string, body: z.infer<B>) => Promise<JobRecord>,
  ) =>
    app.openapi(route, (c) => {
      const body = validated<z.infer<B>>(c, 'json');
      const { project_id: projectId } = validated<{ project_id: string }>(c, 'param');
      return idempotent(c, body, (ctx) => run(ctx, projectId, body), (job) => accepted(job, toJob(job)));
    });

  jobAction(
    jobRoute({ path: `${base}/syntheses`, operationId: 'synthesize_evidence', tag: 'claude', provider: 'claude', summary: 'Draft an untrusted synthesis from evidence', body: SynthesizeBody }),
    (ctx, id, body) => research.synthesizeEvidence(ctx, id, body.evidence_ids, body.research_question),
  );
  jobAction(
    jobRoute({ path: `${base}/evaluations`, operationId: 'evaluate_synthesis', tag: 'research', summary: 'Evaluate a synthesis draft against its cited evidence', body: EvaluateBody }),
    (ctx, id, body) => research.evaluateSynthesis(ctx, id, body.synthesis_id),
  );
  jobAction(
    jobRoute({ path: `${base}/publications`, operationId: 'publish_findings', tag: 'notion', provider: 'notion', summary: 'Publish an approved ux_report to Notion', body: PublishFindingsBody }),
    (ctx, id, body) => research.publishFindings(ctx, id, body.artifact_id, body.destination_key),
  );
  jobAction(
    jobRoute({ path: `${base}/privacy/deletion-jobs`, operationId: 'request_deletion', tag: 'privacy', summary: 'Withdraw consent and erase a participant', body: DeletionBody }),
    (ctx, id, body) => research.requestDeletion(ctx, id, body.participant_id),
  );
}

export function registerResearchRoutes(app: App): void {
  registerProjectRoutes(app);
  registerRecordRoutes(app);
  registerJobActions(app);
}
