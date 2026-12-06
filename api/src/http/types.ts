import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { Principal } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import type { ActionContext } from '../services/context.ts';

export interface AppEnv {
  Variables: {
    container: Container;
    principal: Principal;
    requestId: string;
  };
}

export type App = OpenAPIHono<AppEnv>;
export type AppContext = Context<AppEnv>;

export const actionContext = (c: AppContext): ActionContext => ({
  container: c.get('container'),
  principal: c.get('principal'),
  traceId: c.get('requestId'),
});
