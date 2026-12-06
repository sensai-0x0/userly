// HTTP application assembly. Order: request context -> security headers/CORS -> body limit ->
// timeout -> authentication with a failed-attempt limit per client address (except public
// routes) -> per-principal rate limit -> routes -> error handling.
import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { timeout } from 'hono/timeout';
import type { Container } from './container.ts';
import { ApiError } from './lib/errors.ts';
import { errorHandler, notFoundHandler, rateLimit, requestContext, requireAuth, validationHook } from './http/middleware.ts';
import type { App, AppEnv } from './http/types.ts';
import { registerOperationRoutes, type Readiness } from './routes/operations.ts';
import { registerProviderRoutes } from './routes/providers.ts';
import { registerResearchRoutes } from './routes/research.ts';

const PUBLIC_PATHS = [/^\/health\/(live|ready)$/, /^\/v1\/webhooks\/[a-z-]+$/, /^\/openapi\.json$/, /^\/docs$/];

export function createApp(container: Container, readiness: Readiness = { workerRunning: () => false }): App {
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook });
  const { env } = container;

  app.use('*', requestContext(container));
  app.use('*', secureHeaders());
  if (env.CORS_ORIGINS.length > 0) {
    app.use('*', cors({ origin: env.CORS_ORIGINS, allowHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key', 'X-Request-Id'], exposeHeaders: ['Location', 'X-Next-Cursor', 'X-Request-Id', 'Retry-After'], maxAge: 600 }));
  }
  app.use(
    '*',
    bodyLimit({
      maxSize: env.MAX_BODY_BYTES,
      onError: () => {
        throw new ApiError(413, 'BODY_TOO_LARGE', 'The request body is too large.', { retryable: false });
      },
    }),
  );
  app.use('*', timeout(env.REQUEST_TIMEOUT_MS, () => new HTTPException(503, { message: 'REQUEST_TIMEOUT' })));
  const authenticate = requireAuth(container);
  app.use('*', async (c, next) => {
    if (PUBLIC_PATHS.some((pattern) => pattern.test(c.req.path))) return next();
    return authenticate(c, next);
  });
  app.use('/v1/*', rateLimit(container));

  registerResearchRoutes(app);
  registerProviderRoutes(app);
  registerOperationRoutes(app, readiness);

  app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    description: 'A workflow server bearer token, resolved through GET /api/v1/session (ADR 0004).',
  });
  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'SensAI UX Researcher API',
      version: '0.1.0',
      description: 'Internal facade over research providers. Generated from the runtime route definitions.',
    },
    servers: [{ url: `http://${env.HOST}:${env.PORT}`, description: env.NODE_ENV }],
    security: [{ bearerAuth: [] }],
  });
  if (env.NODE_ENV !== 'production') app.get('/docs', Scalar({ url: '/openapi.json' }));

  app.notFound(notFoundHandler);
  app.onError(errorHandler(container));
  return app;
}
