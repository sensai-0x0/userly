<<<<<<< HEAD
// Catalog-aware model runtime: resolves the deployment default, validates explicit
// choices against the checked-in catalogue, and constructs one live provider per
// (provider, model) pair. A missing adapter or credential is an explicit
// MODEL_UNAVAILABLE failure; the service never silently substitutes another model.
import { modelRefKey, type ModelRef } from '../src/llm/ref.ts';
import type { LlmCatalog, PublicModel } from '../src/llm/catalog.ts';
import { modelRefLabel } from '../src/llm/catalog.ts';
import { WorkflowError } from './errors.ts';
import type { GenerationProvider } from './generation.ts';
import { defaultAdapters, type AdapterFactory } from './llm/adapters.ts';
=======
// The gateway is the only application boundary for upstream model invocations.
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { backoffMs, ResearchException } from '../src/workflow/exceptions.ts';
import type { LlmAttemptTrace } from '../src/workflow/llm-http-contracts.ts';
import { hashPayload } from './digest.ts';
import { block, parse } from './errors.ts';
import type { GenerationProvider } from './generation.ts';
import { createAnthropicModelAdapter, createMockModelAdapter } from './llm-adapters.ts';
import type { LlmConfiguration } from './llm-config.ts';
import { contextSnapshot, taskKind, type InvocationTask, type ModelProfile } from './llm-domain.ts';
import { modelProfileForTask } from './llm-task-registry.ts';
import {
  llmProviderVersion, priceUsage, providerReceipt, providerRequest, providerResult,
  type ModelAdapter, type ModelDelta, type ProviderFailure, type ProviderRequest, type ProviderResult,
} from './llm-provider-contracts.ts';
import { attemptTrace, type SqliteInvocationStore } from './llm-sqlite-store.ts';
import type { z } from 'zod';
>>>>>>> develop

export interface ProviderEnvironment {
  readonly USERLY_MODEL_PROVIDER?: string;
  readonly USERLY_MODEL_ID?: string;
  readonly USERLY_MODEL_TIMEOUT_MS?: string;
  readonly [name: string]: string | undefined;
}

<<<<<<< HEAD
export interface ProviderStatus {
  readonly id: string;
  readonly available: boolean;
}

export interface ModelRuntime {
  readonly catalog: LlmCatalog;
  /** Deployment default. `null` means deterministic templates unless a command overrides it. */
  readonly default: ModelRef | null;
  readonly status: readonly ProviderStatus[];
  isAvailable(ref: ModelRef): boolean;
  /** Throws a 503 MODEL_UNAVAILABLE WorkflowError when the pair cannot run here. */
  create(ref: ModelRef): GenerationProvider;
  model(ref: ModelRef): PublicModel | null;
  label(ref: ModelRef): string;
}

const defaultTimeoutMs = 120_000;
const minimumTimeoutMs = 5_000;
const maximumTimeoutMs = 600_000;

function timeoutFromEnvironment(environment: ProviderEnvironment): number {
  const raw = environment.USERLY_MODEL_TIMEOUT_MS?.trim();
  if (!raw) return defaultTimeoutMs;
  if (!/^\d{1,7}$/.test(raw)) throw new Error('USERLY_MODEL_TIMEOUT_MS must be whole milliseconds.');
  const value = Number(raw);
  if (value < minimumTimeoutMs || value > maximumTimeoutMs) {
    throw new Error('USERLY_MODEL_TIMEOUT_MS must be between ' + minimumTimeoutMs + ' and ' + maximumTimeoutMs + '.');
  }
  return value;
}

function credential(provider: { environment: string }, environment: ProviderEnvironment): string | null {
  return environment[provider.environment]?.trim() || null;
}

function unavailable(message: string): WorkflowError {
  return new WorkflowError(503, 'MODEL_UNAVAILABLE', message);
}

function deploymentDefault(catalog: LlmCatalog, environment: ProviderEnvironment): ModelRef | null {
  const providerName = environment.USERLY_MODEL_PROVIDER?.trim();
  const modelName = environment.USERLY_MODEL_ID?.trim();
  if (!providerName || providerName === 'none') {
    if (modelName) throw new Error('USERLY_MODEL_ID requires USERLY_MODEL_PROVIDER.');
    return null;
  }
  const provider = catalog.providerById.get(providerName);
  if (!provider) {
    const known = [...catalog.providerById.keys()].join(', ');
    throw new Error('USERLY_MODEL_PROVIDER "' + providerName + '" is not in the catalogue. Use ' + known + ', or "none".');
  }
  const model = modelName || provider.defaultModel;
  const record = catalog.modelById.get(model);
  if (!record || record.provider !== provider.id) {
    const known = (catalog.modelsByProvider.get(provider.id) ?? []).map(({ id }) => id).join(', ');
    throw new Error('USERLY_MODEL_ID "' + model + '" is not one of the ' + provider.label + ' models. Use ' + known + '.');
  }
  if (!credential(provider, environment)) {
    throw new Error('The ' + provider.label + ' default model needs ' + provider.environment + ' at startup.');
  }
  return { provider: provider.id, model };
}

export function createModelRuntime(
  catalog: LlmCatalog,
  environment: ProviderEnvironment,
  adapters: Readonly<Record<string, AdapterFactory>> = defaultAdapters,
): ModelRuntime {
  const timeoutMs = timeoutFromEnvironment(environment);
  const cache = new Map<string, GenerationProvider>();
  const available = new Map(catalog.providers.map((provider) => [
    provider.id, Boolean(credential(provider, environment) && adapters[provider.adapter]),
  ]));
  const fallback = deploymentDefault(catalog, environment);

  function modelOf(ref: ModelRef): PublicModel | null {
    const record = catalog.modelById.get(ref.model);
    return record && record.provider === ref.provider ? record : null;
  }

  function isAvailable(ref: ModelRef): boolean {
    return Boolean(modelOf(ref) && available.get(ref.provider));
  }

  return {
    catalog,
    default: fallback,
    status: catalog.providers.map(({ id }) => ({ id, available: Boolean(available.get(id)) })),
    isAvailable,
    model: modelOf,
    label: (ref) => modelRefLabel(catalog, ref),
    create(ref) {
      const model = modelOf(ref);
      if (!model) throw unavailable('The selected model is not in this server\u2019s catalogue.');
      const provider = catalog.providerById.get(ref.provider)!;
      if (!available.get(provider.id)) {
        throw unavailable('The selected model is not configured on this server. Choose another model or deterministic templates.');
      }
      const cached = cache.get(modelRefKey(ref));
      if (cached) return cached;
      const apiKey = credential(provider, environment)!;
      const factory = adapters[provider.adapter]!;
      const providerInstance = factory({ provider, model, apiKey, timeoutMs });
      cache.set(modelRefKey(ref), providerInstance);
      return providerInstance;
    },
  };
=======
/** Compatibility for consumers injecting a legacy in-process provider. Startup uses the gateway configuration. */
export function providerFromEnvironment(environment: ProviderEnvironment, registry: Readonly<Record<string, () => GenerationProvider>> = {}):
  GenerationProvider | null {
  const name = environment.USERLY_MODEL_PROVIDER?.trim();
  if (!name || name === 'none') return null;
  if (!Object.hasOwn(registry, name)) throw new Error('The configured USERLY_MODEL_PROVIDER is not available in this build.');
  return registry[name]();
}

const preparation = providerRequest.omit({ attemptId: true });
type EnabledConfiguration = Exclude<LlmConfiguration, { mode: 'disabled' }>;
type GatewayInput = Omit<ProviderRequest, 'task' | 'attemptId' | 'version' | 'traceId'> & {
  task: Omit<InvocationTask, 'profile' | 'inputDigest'>;
  snapshot: z.infer<typeof contextSnapshot>;
};

type Evidence = GatewayInput['snapshot']['evidence'];

function referencesMatch(scoped: Evidence, returned: Evidence): boolean {
  const key = ({ kind, id }: Evidence[number]) => kind + '/' + id;
  const allowed = new Map(scoped.map((reference) => [key(reference), reference.digest]));
  for (const reference of returned) {
    const id = key(reference);
    if (allowed.get(id) !== reference.digest) return false;
    allowed.delete(id);
  }
  return true;
}

interface GatewayDependencies {
  now?: () => number;
  random?: () => number;
  observe?: (trace: LlmAttemptTrace & { runId: string }) => void | Promise<void>;
}

export class ModelGateway {
  readonly #configuration: EnabledConfiguration;
  readonly #store: SqliteInvocationStore;
  readonly #adapter: ModelAdapter;
  readonly #now: () => number;
  readonly #random: () => number;
  readonly #observe?: GatewayDependencies['observe'];

  constructor(configuration: EnabledConfiguration, store: SqliteInvocationStore, adapter: ModelAdapter, deps: GatewayDependencies = {}) {
    if (adapter.provider !== configuration.mode) throw new Error('The model adapter does not match the configured provider.');
    this.#configuration = configuration;
    this.#store = store;
    this.#adapter = adapter;
    this.#now = deps.now ?? Date.now;
    this.#random = deps.random ?? Math.random;
    this.#observe = deps.observe;
  }

  get mode(): EnabledConfiguration['mode'] {
    return this.#configuration.mode;
  }

  async invoke(input: GatewayInput, signal: AbortSignal, onDelta?: ModelDelta, stageInstructions?: readonly number[]): Promise<ProviderResult> {
    if (signal.aborted) throw new ResearchException('CANCELLED');
    const { task: incoming, snapshot: snapshotInput, ...contents } = input;
    const snapshot = parse(contextSnapshot, snapshotInput);
    const profile = this.#configuration.profiles[modelProfileForTask(parse(taskKind, incoming.kind))];
    const task = {
      ...incoming, inputDigest: hashPayload(contents), profile: { id: profile.id, revision: profile.revision },
    };
    const prepared = parse(preparation, { ...contents, task, version: llmProviderVersion, traceId: randomUUID() });
    if (task.scope.tenantId !== this.#configuration.tenantId || prepared.dataClass !== 'synthetic' || profile.dataPolicy.id !== 'synthetic_only') {
      block('DATA_POLICY_DENIED', 'The configured provider cannot process this invocation scope or data class.');
    }
    if ((prepared.output.kind === 'json' && !profile.capabilities.includes('structured_output'))
      || (onDelta && !profile.capabilities.includes('streaming'))) {
      block('UNSUPPORTED_CAPABILITY', 'The profile does not support the requested model output.');
    }
    const schemaBytes = prepared.output.kind === 'json' ? Buffer.byteLength(JSON.stringify(prepared.output.schema)) : 0;
    const inputBudget = Buffer.byteLength(prepared.system) + Buffer.byteLength(prepared.input) + schemaBytes + 256;
    if (inputBudget > profile.maxInputTokens || prepared.maxOutputTokens > profile.maxOutputTokens) {
      block('UNSUPPORTED_CAPABILITY', 'The invocation exceeds the configured model input or output limit.');
    }

    // Reserve against the full supported input limit, including room for upstream accounting variance.
    const reservation = priceUsage(profile, profile.maxInputTokens, prepared.maxOutputTokens);
    const stored = this.#store.saveTask(prepared.task, snapshot, stageInstructions !== undefined);
    this.#store.recoverExpired(new Date(this.#now()).toISOString());
    const deadline = Date.parse(stored.deadline);
    for (let index = 0; ; index += 1) {
      if (signal.aborted) throw new ResearchException('CANCELLED');
      const now = this.#now();
      const remainingMs = deadline - now;
      if (remainingMs <= 0) throw new ResearchException('MODEL_TIMEOUT');
      const attempt = this.#store.reserve(stored.scope, stored.taskId, reservation, new Date(now).toISOString(),
        this.#configuration.limits, stageInstructions, prepared.traceId);
      const request = { ...prepared, task: stored, attemptId: attempt.attemptId };
      let emitted = false;
      const result = await this.#attempt(request, profile, Math.min(remainingMs, profile.timeoutMs), signal, onDelta && ((text) => {
        emitted = true;
        for (let start = 0; start < text.length; start += 4_000) onDelta(text.slice(start, start + 4_000));
      }));
      let outcome = this.#verified(request, profile, result);
      if (outcome.usage.status === 'reported' && outcome.usage.billedUsdMicros > reservation) {
        outcome = { ...providerReceipt(request, profile, outcome.usage), status: 'failed', finishReason: 'error', code: 'BUDGET_EXHAUSTED' };
      }
      if (outcome.status === 'succeeded' && !referencesMatch(snapshot.evidence, outcome.evidence)) {
        outcome = { ...providerReceipt(request, profile, outcome.usage), status: 'failed', finishReason: 'error', code: 'INVALID_MODEL_OUTPUT' };
      }
      const base = { ...attempt, usage: outcome.usage, finishedAt: new Date(Math.max(now, this.#now())).toISOString() };
      const terminal = outcome.status === 'succeeded' ? this.#store.settle({ ...base, status: 'succeeded' })
        : outcome.code === 'CANCELLED' ? this.#store.settle({ ...base, status: 'cancelled' })
          : this.#store.settle({ ...base, status: 'failed', failure: outcome.code });
      const observe = this.#observe;
      if (observe) void Promise.resolve().then(() => observe({ ...attemptTrace(terminal), runId: stored.owner.id })).catch(() => undefined);
      if (outcome.status === 'succeeded') return outcome;

      if (emitted || outcome.code !== 'RATE_LIMITED' || outcome.usage.status !== 'not_incurred' || index >= this.#configuration.maxRetries) {
        return outcome;
      }
      const wait = Math.max(backoffMs(index + 1, this.#random), outcome.retryAfterMs ?? 0);
      if (deadline - this.#now() <= wait) return outcome;
      try {
        await delay(wait, undefined, { signal });
      } catch {
        throw new ResearchException('CANCELLED');
      }
    }
  }

  async #attempt(
    request: ProviderRequest, profile: ModelProfile, timeout: number, caller: AbortSignal, onDelta?: ModelDelta,
  ): Promise<ProviderResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Time limit exceeded', 'TimeoutError')), timeout);
    const signal = AbortSignal.any([caller, controller.signal]);
    const abortResult = (): ProviderFailure => ({
      ...providerReceipt(request, profile, { status: 'unknown' }), status: 'failed',
      code: controller.signal.aborted && !caller.aborted ? 'MODEL_TIMEOUT' : 'CANCELLED',
      finishReason: controller.signal.aborted && !caller.aborted ? 'error' : 'cancelled',
    });
    let cancel = () => {};
    try {
      if (signal.aborted) return abortResult();
      const stopped = new Promise<ProviderFailure>((resolve) => {
        cancel = () => resolve(abortResult());
        signal.addEventListener('abort', cancel, { once: true });
      });
      const consume: ModelDelta | undefined = onDelta && ((text) => {
        if (!signal.aborted) onDelta(text);
      });
      return await Promise.race([this.#adapter.invoke(request, profile, signal, consume), stopped]);
    } catch {
      if (signal.aborted) return abortResult();
      return { ...providerReceipt(request, profile, { status: 'unknown' }), status: 'failed', code: 'MODEL_UNAVAILABLE', finishReason: 'error' };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  #verified(request: ProviderRequest, profile: ModelProfile, result: ProviderResult): ProviderResult {
    const parsed = providerResult.safeParse(result);
    if (parsed.success) {
      const outcome = parsed.data;
      const { runId, taskId, attemptId, traceId, provider, model } = providerReceipt(request, profile, outcome.usage);
      if (outcome.runId === runId && outcome.taskId === taskId && outcome.attemptId === attemptId
        && outcome.traceId === traceId && outcome.provider === provider && outcome.model === model) {
        const usage = outcome.usage;
        try {
          if (usage.status !== 'reported' || usage.billedUsdMicros === priceUsage(profile, usage.inputTokens, usage.outputTokens)) {
            return outcome;
          }
        } catch {
          // Treat an unrepresentable upstream receipt as unknown usage.
        }
      }
    }
    return { ...providerReceipt(request, profile, { status: 'unknown' }), status: 'failed', code: 'INVALID_MODEL_OUTPUT', finishReason: 'error' };
  }
}

export function createModelGateway(configuration: LlmConfiguration, store: SqliteInvocationStore): ModelGateway | null {
  if (configuration.mode === 'disabled') return null;
  const adapter = configuration.mode === 'mock' ? createMockModelAdapter() : createAnthropicModelAdapter(configuration.apiKey);
  return new ModelGateway(configuration, store, adapter);
>>>>>>> develop
}
