import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { identifier } from '../src/workflow/artifacts.ts';
import type { ReadinessResponse } from '../src/workflow/http-contracts.ts';
import { modelProfile, profileId, type ModelProfile } from './llm-domain.ts';

const deployment = z.enum(['development', 'test', 'staging', 'production']);
const mode = z.enum(['disabled', 'mock', 'anthropic']);
const toggle = z.enum(['true', 'false', '1', '0']);
const profileSettings = modelProfile.pick({
  revision: true, model: true, capabilities: true, maxInputTokens: true, maxOutputTokens: true, pricing: true,
});
const settings = z.strictObject({
  mode,
  tenantId: identifier,
  timeoutMs: z.int().min(1).max(600_000),
  maxRetries: z.int().min(0).max(5),
  maxConcurrentRequests: z.int().min(1).max(128),
  dailyUsdMicros: z.int().nonnegative(),
  profiles: z.partialRecord(profileId, profileSettings),
});
const fileSchema = z.strictObject({
  shared: settings.partial().optional(),
  environments: z.partialRecord(deployment, settings.partial()).optional(),
});
const configDirectory = fileURLToPath(new URL('../config/llm/', import.meta.url));

type Environment = Readonly<Record<string, string | undefined>>;
type Deployment = z.infer<typeof deployment>;
type Settings = z.infer<typeof settings>;
type ProfileId = z.infer<typeof profileId>;

export class LlmConfigError extends Error {
  readonly fields: readonly string[];

  constructor(fields: readonly string[]) {
    super('Invalid LLM configuration. Check ' + fields.join(', ') + '.');
    this.name = 'LlmConfigError';
    this.fields = fields;
  }
}

function validated<T>(schema: z.ZodType<T>, value: unknown, field: string): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new LlmConfigError([field]);
  return result.data;
}

function readOverrides(env: Environment) {
  if (!env.LLM_CONFIG_PATH) return {};
  try {
    const location = isAbsolute(env.LLM_CONFIG_PATH) ? env.LLM_CONFIG_PATH : resolve(configDirectory, env.LLM_CONFIG_PATH);
    return validated(fileSchema, JSON.parse(readFileSync(location, 'utf8')), 'LLM_CONFIG_PATH');
  } catch {
    throw new LlmConfigError(['LLM_CONFIG_PATH']);
  }
}

function numberOverride(value: string | undefined, field: string, fallback: number, schema: z.ZodType<number>): number {
  if (value === undefined || value === '') return fallback;
  if (!/^(0|[1-9][0-9]{0,15})$/.test(value)) throw new LlmConfigError([field]);
  return validated(schema, Number(value), field);
}

function budgetOverride(value: string | undefined, fallback: number) {
  if (value === undefined || value === '') return fallback;
  if (!/^(0|[1-9][0-9]{0,9})(\.[0-9]{1,6})?$/.test(value)) throw new LlmConfigError(['LLM_DAILY_BUDGET_USD']);
  const [whole, fraction = ''] = value.split('.');
  return validated(z.int().nonnegative(), Number(whole) * 1_000_000 + Number(fraction.padEnd(6, '0')), 'LLM_DAILY_BUDGET_USD');
}

function readBoolean(value: string | undefined, field: string): boolean | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = validated(toggle, value, field);
  return parsed === 'true' || parsed === '1';
}

function readCredential(env: Environment, field: 'ANTHROPIC_API_KEY' | 'LANGSMITH_API_KEY'): string {
  return validated(z.string().trim().min(1).max(512), env[field], field);
}

const modelVariables: Record<ProfileId, string> = {
  fast: 'ANTHROPIC_FAST_MODEL',
  balanced: 'ANTHROPIC_DEFAULT_MODEL',
  reasoning: 'ANTHROPIC_REASONING_MODEL',
};

function profilesFor(config: Settings, env: Environment, provider: ModelProfile['provider']): Record<ProfileId, ModelProfile> {
  const profiles = {} as Record<ProfileId, ModelProfile>;
  for (const id of profileId.options) {
    const variable = modelVariables[id];
    const setting = config.profiles[id];
    if (provider === 'anthropic' && !setting) throw new LlmConfigError(['profiles.' + id]);
    const profile = validated(modelProfile, {
      revision: 1,
      model: 'scripted-v1',
      capabilities: ['structured_output', 'streaming'],
      maxInputTokens: 16_000,
      maxOutputTokens: 4_000,
      pricing: { inputUsdMicrosPerMillion: 0, outputUsdMicrosPerMillion: 0 },
      ...setting,
      ...(provider === 'anthropic' && env[variable] ? { model: env[variable] } : {}),
      ...(provider === 'mock' ? { pricing: { inputUsdMicrosPerMillion: 0, outputUsdMicrosPerMillion: 0 } } : {}),
      id,
      provider,
      timeoutMs: config.timeoutMs,
      dataPolicy: { id: 'synthetic_only', revision: 1 },
    }, provider === 'anthropic' ? variable + ' or profiles.' + id : 'profiles.' + id);
    if (!profile.capabilities.includes('structured_output') || (id === 'balanced' && !profile.capabilities.includes('streaming'))) {
      throw new LlmConfigError(['profiles.' + id + '.capabilities']);
    }
    if (provider === 'anthropic' && (!profile.pricing.inputUsdMicrosPerMillion || !profile.pricing.outputUsdMicrosPerMillion)) {
      throw new LlmConfigError(['profiles.' + id + '.pricing']);
    }
    profiles[id] = profile;
  }
  return profiles;
}

type TraceConfiguration = { enabled: false } | { enabled: true; apiKey: string; project: string; endpoint: string; workspaceId: string | null };
/** LangSmith API hosts (default US plus documented regions). Trace export may target only these. */
export const langSmithHosts = ['api.smith.langchain.com', 'eu.api.smith.langchain.com', 'apac.api.smith.langchain.com', 'aws.api.smith.langchain.com', 'azure.api.smith.langchain.com'] as const;

function langSmithEndpoint(raw: string | undefined): string {
  if (!raw) return 'https://api.smith.langchain.com';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new LlmConfigError(['LANGSMITH_ENDPOINT']);
  }
  if (url.protocol !== 'https:' || !(langSmithHosts as readonly string[]).includes(url.hostname) || url.username || url.password || url.search || url.hash) {
    throw new LlmConfigError(['LANGSMITH_ENDPOINT']);
  }
  return url.origin;
}
/** Bifrost carries requests to the provider and holds provider credentials (RD-03). */
export type BifrostTransport = { kind: 'bifrost'; baseUrl: string; allowedHosts: readonly string[]; virtualKey: string | null };
const transportKind = z.enum(['direct', 'bifrost']);
const loopback = ['localhost', '127.0.0.1', '::1'];

function bifrostTransport(env: Environment, environment: Deployment): BifrostTransport {
  const allowedHosts = (env.BIFROST_ALLOWED_HOSTS || 'localhost,127.0.0.1').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
  let url: URL;
  try {
    url = new URL(env.BIFROST_BASE_URL ?? '');
  } catch {
    throw new LlmConfigError(['BIFROST_BASE_URL']);
  }
  const plainHttpAllowed = environment !== 'production' || loopback.includes(url.hostname);
  if (!(url.protocol === 'https:' || (url.protocol === 'http:' && plainHttpAllowed)) || !allowedHosts.includes(url.hostname)
    || url.username || url.password || url.search || url.hash) {
    throw new LlmConfigError(['BIFROST_BASE_URL']);
  }
  return { kind: 'bifrost', baseUrl: url.origin + url.pathname.replace(/\/+$/, ''), allowedHosts, virtualKey: env.BIFROST_VIRTUAL_KEY?.trim() || null };
}
type SharedConfiguration = {
  environment: Deployment;
  tenantId: string;
  maxRetries: number;
  limits: { maxConcurrentRequests: number; dailyUsdMicros: number };
  tracing: TraceConfiguration;
};
export type LlmConfiguration = SharedConfiguration & (
  | { mode: 'disabled' }
  | { mode: 'mock'; profiles: Record<ProfileId, ModelProfile> }
  | { mode: 'anthropic'; profiles: Record<ProfileId, ModelProfile>; apiKey: string; transport?: undefined }
  | { mode: 'anthropic'; profiles: Record<ProfileId, ModelProfile>; apiKey?: undefined; transport: BifrostTransport }
);

export function loadLlmConfiguration(env: Environment = process.env): LlmConfiguration {
  const environment = validated(deployment, env.APP_ENV || env.NODE_ENV || 'development', env.APP_ENV ? 'APP_ENV' : 'NODE_ENV');
  for (const secret of ['ANTHROPIC_API_KEY', 'LANGSMITH_API_KEY', 'BIFROST_VIRTUAL_KEY']) {
    if (env['VITE_' + secret]) throw new LlmConfigError(['VITE_' + secret]);
  }
  const file = readOverrides(env);
  const layer = file.environments?.[environment];
  const legacy = env.USERLY_MODEL_PROVIDER?.trim();
  const selected = legacy === 'none' ? 'disabled' : legacy;
  const defaults: Settings = {
    mode: environment === 'test' ? 'mock' : 'disabled',
    tenantId: 'local',
    timeoutMs: 20_000,
    maxRetries: 0,
    maxConcurrentRequests: 2,
    dailyUsdMicros: 0,
    profiles: {},
  };
  const layered = { ...defaults, ...file.shared, ...layer, profiles: { ...file.shared?.profiles, ...layer?.profiles } };
  const enabled = readBoolean(env.LLM_ENABLED, 'LLM_ENABLED');
  const selection = enabled === false ? 'disabled' : validated(
    mode, env.LLM_MODE || selected || layered.mode, env.LLM_MODE ? 'LLM_MODE' : selected ? 'USERLY_MODEL_PROVIDER' : 'mode',
  );
  if (enabled && selection === 'disabled') throw new LlmConfigError(['LLM_MODE']);
  const transport = validated(transportKind, env.LLM_TRANSPORT || 'direct', 'LLM_TRANSPORT');
  if (transport === 'bifrost' && selection !== 'anthropic') throw new LlmConfigError(['LLM_TRANSPORT']);
  if ((environment === 'production' || env.NODE_ENV === 'production') && selection === 'mock') {
    throw new LlmConfigError(['LLM_MODE']);
  }
  const config = validated(settings, {
    ...layered,
    mode: selection,
    tenantId: env.LLM_TENANT_ID || layered.tenantId,
    timeoutMs: numberOverride(env.LLM_TIMEOUT_MS, 'LLM_TIMEOUT_MS', layered.timeoutMs, settings.shape.timeoutMs),
    maxRetries: numberOverride(env.LLM_MAX_RETRIES, 'LLM_MAX_RETRIES', layered.maxRetries, settings.shape.maxRetries),
    maxConcurrentRequests: numberOverride(env.LLM_MAX_CONCURRENT_REQUESTS, 'LLM_MAX_CONCURRENT_REQUESTS', layered.maxConcurrentRequests, settings.shape.maxConcurrentRequests),
    dailyUsdMicros: budgetOverride(env.LLM_DAILY_BUDGET_USD, layered.dailyUsdMicros),
  }, 'LLM settings');

  const tracesEnabled = readBoolean(env.LANGSMITH_TRACING, 'LANGSMITH_TRACING') === true && selection !== 'disabled';
  const common: SharedConfiguration = {
    environment, tenantId: config.tenantId, maxRetries: config.maxRetries,
    limits: { maxConcurrentRequests: config.maxConcurrentRequests, dailyUsdMicros: config.dailyUsdMicros },
    tracing: tracesEnabled
      ? {
        enabled: true, apiKey: readCredential(env, 'LANGSMITH_API_KEY'), project: validated(identifier, env.LANGSMITH_PROJECT, 'LANGSMITH_PROJECT'),
        endpoint: langSmithEndpoint(env.LANGSMITH_ENDPOINT),
        workspaceId: env.LANGSMITH_WORKSPACE_ID ? validated(z.string().trim().min(1).max(64), env.LANGSMITH_WORKSPACE_ID, 'LANGSMITH_WORKSPACE_ID') : null,
      }
      : { enabled: false },
  };
  // RD-04: trace export leaves the deployment only with an explicit, separate approval.
  if (tracesEnabled && readBoolean(env.USERLY_TRACE_EXPORT_APPROVED, 'USERLY_TRACE_EXPORT_APPROVED') !== true) {
    throw new LlmConfigError(['USERLY_TRACE_EXPORT_APPROVED']);
  }
  if (selection === 'disabled') return { ...common, mode: selection };
  if (selection === 'mock') return { ...common, mode: selection, profiles: profilesFor(config, env, selection) };
  if (config.dailyUsdMicros <= 0) throw new LlmConfigError(['LLM_DAILY_BUDGET_USD']);
  if (transport === 'bifrost') {
    return { ...common, mode: selection, transport: bifrostTransport(env, environment), profiles: profilesFor(config, env, selection) };
  }
  return { ...common, mode: selection, apiKey: readCredential(env, 'ANTHROPIC_API_KEY'), profiles: profilesFor(config, env, selection) };
}

export function modelReadiness(configuration: LlmConfiguration, adapterAvailable: boolean): ReadinessResponse {
  if (configuration.mode === 'disabled') return { status: 'ready', model: 'disabled' };
  if (adapterAvailable) return { status: 'ready', model: 'available' };
  return { status: 'unavailable', model: 'adapter_unavailable' };
}
