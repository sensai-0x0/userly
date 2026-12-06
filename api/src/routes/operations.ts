// Jobs, integrations, audit log, webhooks, health and metrics.
import { createRoute, z } from '@hono/zod-openapi';
import { requireRole } from '../auth/principal.ts';
import { pingDatabase } from '../db/database.ts';
import { accepted, idempotent } from '../http/idempotency.ts';
import { actionContext, type App } from '../http/types.ts';
import { ApiError, badRequest } from '../lib/errors.ts';
import { toJob } from '../repositories/jobs.ts';
import { AuditEventSchema, HealthSchema, IntegrationSchema, JobSchema } from '../schemas/common.ts';
import { errorResponses, EventParams, IdempotencyHeaders, IdempotencyKey, JobParams, json, nextCursorHeader, PageQuery, ProviderParams } from '../schemas/params.ts';
import { cancelJob, getJob, retryJob } from '../services/jobs.ts';
import * as ops from '../services/operations.ts';
import { ok } from './factory.ts';

const jobMutation = (path: string, operationId: string, summary: string) =>
  createRoute({
    method: 'post',
    path,
    operationId,
    tags: ['jobs'],
    summary,
    request: { params: JobParams, headers: IdempotencyHeaders },
    responses: { 202: ok(JobSchema, 'Accepted'), ...errorResponses },
  });

export interface Readiness {
  readonly workerRunning: () => boolean;
}

export function registerOperationRoutes(app: App, readiness: Readiness): void {
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/jobs/{job_id}',
      operationId: 'get_job',
      tags: ['jobs'],
      summary: 'Get a job',
      request: { params: JobParams },
      responses: { 200: ok(JobSchema), ...errorResponses },
    }),
    (c) => {
      const job = getJob(actionContext(c), c.req.valid('param').job_id);
      if (job.state === 'INACTIVE' || job.state === 'ACTIVE') c.header('Retry-After', '2');
      return c.json(toJob(job), 200);
    },
  );

  app.openapi(jobMutation('/v1/jobs/{job_id}/retry', 'retry_job', 'Retry a failed job'), (c) => {
    const { job_id: jobId } = c.req.valid('param');
    return idempotent(c, { jobId }, () => {
      const job = retryJob(actionContext(c), jobId);
      return accepted(job, toJob(job));
    });
  });

  app.openapi(jobMutation('/v1/jobs/{job_id}/cancel', 'cancel_job', 'Cancel a queued job'), (c) => {
    const { job_id: jobId } = c.req.valid('param');
    return idempotent(c, { jobId }, () => {
      const job = cancelJob(actionContext(c), jobId);
      return { status: 202, body: toJob(job) };
    });
  });

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/integrations',
      operationId: 'list_integrations',
      tags: ['operations'],
      summary: 'List provider integrations and cached health',
      responses: { 200: ok(z.array(IntegrationSchema)), ...errorResponses },
    }),
    (c) => c.json(ops.listIntegrations(actionContext(c)), 200),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/integrations/{provider}/check',
      operationId: 'check_integration',
      tags: ['operations'],
      summary: 'Probe a provider credential and refresh its health',
      request: { params: ProviderParams },
      responses: { 200: ok(IntegrationSchema), ...errorResponses },
    }),
    async (c) => c.json(await ops.checkIntegration(actionContext(c), c.req.valid('param').provider), 200),
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/audit-events',
      operationId: 'list_audit_events',
      tags: ['operations'],
      summary: 'List audit events, newest first',
      request: { query: PageQuery },
      responses: { 200: { description: 'Success', headers: nextCursorHeader, content: json(z.array(AuditEventSchema)) }, ...errorResponses },
    }),
    (c) => {
      const { cursor, limit } = c.req.valid('query');
      const page = ops.listAuditEvents(actionContext(c), cursor, limit);
      if (page.nextCursor) c.header('X-Next-Cursor', page.nextCursor);
      return c.json(page.items, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/webhooks/events/{event_id}/replay',
      operationId: 'replay_webhook',
      tags: ['operations'],
      summary: 'Replay a stored webhook event',
      request: { params: EventParams, headers: IdempotencyHeaders },
      responses: { 202: ok(JobSchema, 'Accepted'), ...errorResponses },
    }),
    (c) => {
      const { event_id: eventId } = c.req.valid('param');
      return idempotent(c, { eventId }, () => {
        const job = ops.replayWebhook(actionContext(c), eventId);
        return accepted(job, toJob(job));
      });
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/v1/webhooks/{provider}',
      operationId: 'receive_provider_webhook',
      tags: ['webhooks'],
      summary: 'Receive a provider webhook',
      description:
        'Verifies provider-specific authentication on raw bytes before parsing, deduplicates and stores. No application bearer token. ' +
        'Idempotency-Key is honoured when sent; most providers send their own delivery id instead, which is used for deduplication.',
      security: [],
      request: { params: ProviderParams },
      responses: { 202: { description: 'Accepted' }, 401: errorResponses[401], 413: errorResponses[400] },
    }),
    async (c) => {
      const container = c.get('container');
      const rawBody = await c.req.text();
      const key = c.req.header('idempotency-key') ?? null;
      if (key !== null && !IdempotencyKey.safeParse(key).success) throw badRequest('INVALID_REQUEST', 'Idempotency-Key is malformed.');
      const outcome = ops.receiveWebhook(
        container,
        c.req.valid('param').provider,
        { headers: c.req.raw.headers, query: new URL(c.req.url).searchParams, rawBody, receivedAt: container.clock.now() },
        key,
      );
      if (outcome === 'rejected') throw new ApiError(401, 'WEBHOOK_REJECTED', 'Webhook authentication failed.', { retryable: false });
      return c.body(null, 202);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/health/live',
      operationId: 'liveness',
      tags: ['operations'],
      summary: 'Liveness',
      security: [],
      responses: { 200: ok(HealthSchema) },
    }),
    (c) => c.json({ status: 'ok' as const }, 200),
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/health/ready',
      operationId: 'readiness',
      tags: ['operations'],
      summary: 'Readiness: database reachable and worker running',
      security: [],
      responses: { 200: ok(HealthSchema), 503: ok(HealthSchema, 'Not ready') },
    }),
    (c) => {
      const container = c.get('container');
      if (!pingDatabase(container.db)) return c.json({ status: 'unavailable' as const }, 503);
      const workerExpected = container.env.WORKER_ENABLED;
      return c.json({ status: workerExpected && !readiness.workerRunning() ? ('degraded' as const) : ('ok' as const) }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/metrics',
      operationId: 'metrics',
      tags: ['operations'],
      summary: 'Prometheus metrics (operator role)',
      responses: { 200: { description: 'Success', content: { 'text/plain': { schema: z.string() } } }, ...errorResponses },
    }),
    async (c) => {
      requireRole(c.get('principal'), 'operator');
      const { registry } = c.get('container').metrics;
      return c.text(await registry.metrics(), 200, { 'Content-Type': registry.contentType });
    },
  );
}
