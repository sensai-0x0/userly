// Cross-cutting HTTP middleware: request ids, structured access logs and metrics, bearer
// authentication, rate limiting, and the error handler that emits the contract's Error schema.
import type { Hook } from '@hono/zod-openapi';
import type { Context, ErrorHandler, MiddlewareHandler, NotFoundHandler } from 'hono';
import { getConnInfo } from 'hono/bun';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { rateLimiter } from 'hono-rate-limiter';
import { authenticate } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import { ApiError, badRequest, unprocessable } from '../lib/errors.ts';
import { createAuthFailureGuard } from './auth-guard.ts';
import type { AppEnv } from './types.ts';

const REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

export const requestContext =
  (container: Container): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const incoming = c.req.header('x-request-id');
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : container.ids();
    c.set('container', container);
    c.set('requestId', requestId);
    c.header('X-Request-Id', requestId);
    c.header('Cache-Control', 'no-store');
    const started = performance.now();
    await next();
    const seconds = (performance.now() - started) / 1000;
    const route = routePath(c) || 'unmatched';
    container.metrics.httpDuration.observe({ method: c.req.method, route, status: String(c.res.status) }, seconds);
    container.logger.info(
      { requestId, method: c.req.method, route, status: c.res.status, ms: Math.round(seconds * 1000) },
      'request',
    );
  };

/**
 * Authenticate the bearer token against the workflow server's principals (ADR 0004). Failed
 * attempts count against the client address, and an address over the limit is refused before
 * any workflow call. Skipped for routes that declare `security: []`.
 */
export const requireAuth = (container: Container): MiddlewareHandler<AppEnv> => {
  const guard = createAuthFailureGuard(container.env.AUTH_FAILURE_LIMIT, container.env.RATE_LIMIT_WINDOW_MS, container.clock);
  return async (c, next) => {
    const address = clientAddress(c, container.env.TRUST_PROXY);
    const wait = guard.retryAfter(address);
    if (wait > 0) {
      throw new ApiError(429, 'AUTH_RATE_LIMITED', 'Too many failed authentications; retry after the indicated delay.', {
        retryable: true,
        headers: { 'Retry-After': String(wait) },
      });
    }
    try {
      c.set('principal', await authenticate(c.req.header('authorization'), container.sessions));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) guard.recordFailure(address);
      throw error;
    }
    await next();
  };
};

/** Client address: the socket peer, or the first X-Forwarded-For hop only behind a trusted proxy. */
export function clientAddress(c: Context<AppEnv>, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    if (forwarded) return forwarded;
  }
  try {
    return getConnInfo(c).remote.address ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Runs after authentication: authenticated requests are limited per principal (so rotating
 * tokens cannot evade the limit), public routes per client address.
 */
export const rateLimit = (container: Container): MiddlewareHandler<AppEnv> =>
  rateLimiter<AppEnv>({
    windowMs: container.env.RATE_LIMIT_WINDOW_MS,
    limit: container.env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    keyGenerator: (c) => {
      const principal = c.get('principal');
      return principal ? `principal:${principal.id}` : `ip:${clientAddress(c, container.env.TRUST_PROXY)}`;
    },
    handler: (c) => {
      throw new ApiError(429, 'RATE_LIMITED', 'Too many requests; retry after the indicated delay.', {
        retryable: true,
        headers: { 'Retry-After': String(Math.ceil(container.env.RATE_LIMIT_WINDOW_MS / 1000)) },
      });
    },
  });

/** Map request validation failures: bodies -> 422, params/query/headers/JSON syntax -> 400. */
export const validationHook: Hook<unknown, AppEnv, string, unknown> = (result) => {
  if (result.success) return;
  const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.') || result.target))];
  const detail = `Check ${result.target} fields: ${fields.slice(0, 20).join(', ')}.`;
  if (result.target === 'json') throw unprocessable('VALIDATION_FAILED', detail);
  if (result.target === 'header' && fields.includes('idempotency-key')) {
    throw badRequest('IDEMPOTENCY_KEY_REQUIRED', 'Send an Idempotency-Key header (1–255 printable ASCII characters).');
  }
  throw badRequest('INVALID_REQUEST', detail);
};

export const errorHandler =
  (container: Container): ErrorHandler<AppEnv> =>
  (error, c) => {
    const requestId = c.get('requestId');
    if (error instanceof ApiError) {
      for (const [name, value] of Object.entries(error.headers)) c.header(name, value);
      return c.json(error.toBody(requestId), error.status);
    }
    if (error instanceof HTTPException) {
      // Raised by Hono itself: malformed JSON (400) and the request timeout (503).
      if (error.status === 503) {
        return c.json({ code: 'REQUEST_TIMEOUT', message: 'The request took too long.', retryable: true, trace_id: requestId }, 503);
      }
      if (error.status === 400) {
        return c.json(badRequest('INVALID_JSON', 'The request body is not valid JSON.').toBody(requestId), 400);
      }
      return c.json({ code: 'HTTP_ERROR', message: 'The request could not be processed.', retryable: false, trace_id: requestId }, error.status);
    }
    container.logger.error({ err: error, requestId }, 'unhandled error');
    return c.json({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.', retryable: true, trace_id: requestId }, 500);
  };

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  c.json({ code: 'ROUTE_NOT_FOUND', message: 'This route does not exist.', retryable: false, trace_id: c.get('requestId') }, 404);
