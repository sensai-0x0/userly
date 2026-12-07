// The live model data flow for Studio runs. One place decides how catalogue calls travel: through
// Bifrost when LLM_TRANSPORT=bifrost (ADR 0009, credentials held by Bifrost), otherwise directly via
// the provider SDK adapters. Either way every call is reported to telemetry as metadata (ADR 0010).
import { randomUUID } from 'node:crypto';
import type { LlmCatalog } from '../../src/llm/catalog.ts';
import { classifyFailure } from '../generation.ts';
import type { BifrostTransport } from '../llm-config.ts';
import { catalogueCallKind, type ObservedAttempt } from '../model-gateway.ts';
import { createModelRuntime, type ModelRuntime } from '../model-provider.ts';
import { defaultAdapters, type AdapterFactory } from './adapters.ts';
import { createBifrostCatalogAdapters } from './bifrost-catalog.ts';

export interface CatalogRuntimeOptions {
  readonly catalog: LlmCatalog;
  readonly environment: Readonly<Record<string, string | undefined>>;
  readonly transport: BifrostTransport | undefined;
  readonly observe: ((attempt: ObservedAttempt) => void | Promise<void>) | undefined;
  readonly adapters?: Readonly<Record<string, AdapterFactory>>;
  readonly fetch?: typeof fetch;
}

/** Wrap direct adapters so each call reports its route and outcome; content is never observed. */
function withTelemetry(adapters: Readonly<Record<string, AdapterFactory>>, observe: CatalogRuntimeOptions['observe']): Record<string, AdapterFactory> {
  if (!observe) return { ...adapters };
  return Object.fromEntries(Object.entries(adapters).map(([name, factory]) => [name, ((context) => {
    const provider = factory(context);
    const report = (started: number, status: ObservedAttempt['status'], failure: ObservedAttempt['failure']) => {
      const attempt: ObservedAttempt = {
        taskId: randomUUID(), attemptId: randomUUID(), traceId: randomUUID(), runId: 'catalogue', taskKind: catalogueCallKind, status,
        durationMs: Math.max(0, Date.now() - started), usageStatus: 'unknown', failure,
        route: { provider: context.provider.id, model: context.model.id, profileId: 'catalogue', transport: 'direct' },
      };
      void Promise.resolve().then(() => observe(attempt)).catch(() => undefined);
    };
    return {
      ...provider,
      async generate(request, signal) {
        const started = Date.now();
        try {
          const value = await provider.generate(request, signal);
          report(started, 'succeeded', null);
          return value;
        } catch (error) {
          const code = classifyFailure(error, signal);
          report(started, code === 'CANCELLED' ? 'cancelled' : 'failed', code);
          throw error;
        }
      },
    };
  }) as AdapterFactory]));
}

export function createCatalogRuntime(options: CatalogRuntimeOptions): ModelRuntime {
  if (options.transport) {
    const adapters = createBifrostCatalogAdapters(options.transport, { fetch: options.fetch, observe: options.observe });
    return createModelRuntime(options.catalog, options.environment, adapters, { credentialsHeldBy: 'bifrost' });
  }
  return createModelRuntime(options.catalog, options.environment, withTelemetry(options.adapters ?? defaultAdapters, options.observe));
}
