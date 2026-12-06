// Route definition helpers so every operation declares the same responses, security and
// parameters as external_openapi.yaml.
import { createRoute, z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { JobSchema } from '../schemas/common.ts';
import { errorResponses, IdempotencyHeaders, json, ProjectParams } from '../schemas/params.ts';

interface JobRouteOptions<Body extends z.ZodType> {
  readonly path: string;
  readonly operationId: string;
  readonly tag: string;
  readonly summary: string;
  readonly body: Body;
  readonly provider?: string;
  readonly description?: string;
}

/** POST that accepts an asynchronous job: Idempotency-Key required, 202 + Job. */
export function jobRoute<Body extends z.ZodType>(options: JobRouteOptions<Body>) {
  return createRoute({
    method: 'post',
    path: options.path,
    operationId: options.operationId,
    tags: [options.tag],
    summary: options.summary,
    description:
      options.description ??
      (options.provider ? 'Internal adapter operation; not an upstream provider URL. Poll the returned job.' : undefined),
    ...(options.provider ? { 'x-provider': options.provider } : {}),
    request: {
      params: ProjectParams,
      headers: IdempotencyHeaders,
      body: { required: true, content: json(options.body) },
    },
    responses: {
      202: {
        description: 'Accepted',
        headers: {
          Location: { schema: { type: 'string' }, description: 'URL of the job resource.' },
          'Retry-After': { schema: { type: 'string' }, description: 'Suggested polling delay in seconds.' },
        },
        content: json(JobSchema),
      },
      ...errorResponses,
    },
  });
}

/**
 * Read validated input from a context whose route type is generic (the factory's body type
 * parameter hides the computed input from TypeScript). Validation has already run.
 */
export function validated<T>(c: Context, target: 'json' | 'param'): T {
  return (c.req.valid as unknown as (key: string) => T)(target);
}

export const ok =<T extends z.ZodType>(schema: T, description = 'Success') => ({ description, content: json(schema) });
