import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { Principal } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import type { ActionContext, Commit } from '../services/context.ts';

export interface AppEnv {
  Variables: {
    container: Container;
    principal: Principal;
    requestId: string;
  };
}

export type App = OpenAPIHono<AppEnv>;
export type AppContext = Context<AppEnv>;

/** Service context for a request. Writes commit in their own transaction unless `commit` is supplied. */
export const actionContext = (c: AppContext, commit?: Commit): ActionContext => {
  const container = c.get('container');
  return {
    container,
    principal: c.get('principal'),
    traceId: c.get('requestId'),
    commit: commit ?? ((work) => container.store.transaction(work)),
  };
};
