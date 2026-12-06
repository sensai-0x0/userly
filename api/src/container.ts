// Composition root. Everything the routes and worker need is created here and passed down
// explicitly, so tests can swap the store, clock, ids, provider adapters and workflow gateway.
// Services receive repositories through `store`, never a database handle (ADR 0004).
import { createSessionResolver, type SessionResolver } from './auth/sessions.ts';
import type { Env } from './config/env.ts';
import { randomId, systemClock, type Clock, type IdGenerator } from './lib/clock.ts';
import { createFieldCipher, type FieldCipher } from './lib/crypto.ts';
import { createLogger, type Logger } from './lib/logger.ts';
import { createMetrics, type Metrics } from './lib/metrics.ts';
import { createProviderRegistry } from './providers/registry.ts';
import type { ProviderRegistry } from './providers/types.ts';
import type { Store } from './repositories/ports.ts';
import { openSqliteStore } from './repositories/sqlite/store.ts';
import type { WorkflowGateway } from './workflow/gateway.ts';
import { createHttpWorkflowGateway } from './workflow/http-gateway.ts';

export interface Container {
  readonly env: Env;
  readonly store: Store;
  readonly workflow: WorkflowGateway;
  readonly sessions: SessionResolver;
  readonly logger: Logger;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly cipher: FieldCipher;
  readonly metrics: Metrics;
  readonly providers: ProviderRegistry;
}

export interface ContainerOverrides {
  readonly store?: Store;
  readonly workflow?: WorkflowGateway;
  readonly logger?: Logger;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly providers?: ProviderRegistry;
}

export function createContainer(env: Env, overrides: ContainerOverrides = {}): Container {
  const clock = overrides.clock ?? systemClock;
  const workflow = overrides.workflow ?? createHttpWorkflowGateway({ baseUrl: env.WORKFLOW_API_URL, timeoutMs: env.WORKFLOW_TIMEOUT_MS });
  return Object.freeze({
    env,
    store: overrides.store ?? openSqliteStore(env.DATABASE_PATH),
    workflow,
    sessions: createSessionResolver(workflow, env.SESSION_CACHE_MS, clock),
    logger: overrides.logger ?? createLogger(env.LOG_LEVEL),
    clock,
    ids: overrides.ids ?? randomId,
    cipher: createFieldCipher(env.PII_ENCRYPTION_KEY),
    metrics: createMetrics(),
    providers: overrides.providers ?? createProviderRegistry({ env, timeoutMs: env.PROVIDER_TIMEOUT_MS }),
  });
}
