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

export interface ProviderEnvironment {
  readonly USERLY_MODEL_PROVIDER?: string;
  readonly USERLY_MODEL_ID?: string;
  readonly USERLY_MODEL_TIMEOUT_MS?: string;
  readonly [name: string]: string | undefined;
}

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

/** The invocation gateway lives in its own module so catalogue selection and gateway calls stay separable. */
export { ModelGateway, createModelGateway, providerFromEnvironment } from './model-gateway.ts';

export interface ModelRuntimeOptions {
  /** `bifrost`: provider credentials live in the Bifrost gateway, so Userly needs none of its own. */
  readonly credentialsHeldBy?: 'userly' | 'bifrost';
}

export function createModelRuntime(
  catalog: LlmCatalog,
  environment: ProviderEnvironment,
  adapters: Readonly<Record<string, AdapterFactory>> = defaultAdapters,
  options: ModelRuntimeOptions = {},
): ModelRuntime {
  const heldByGateway = options.credentialsHeldBy === 'bifrost';
  const timeoutMs = timeoutFromEnvironment(environment);
  const cache = new Map<string, GenerationProvider>();
  const available = new Map(catalog.providers.map((provider) => [
    provider.id, Boolean((heldByGateway || credential(provider, environment)) && adapters[provider.adapter]),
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
      const apiKey = heldByGateway ? '' : credential(provider, environment)!;
      const factory = adapters[provider.adapter]!;
      const providerInstance = factory({ provider, model, apiKey, timeoutMs });
      cache.set(modelRefKey(ref), providerInstance);
      return providerInstance;
    },
  };
}
