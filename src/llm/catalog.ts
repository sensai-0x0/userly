// Versioned LLM catalogue: providers and models from config/llm/*.yaml, validated
// together so cross-file references cannot drift. Pure and browser-safe; the YAML
// parser stays on the server and in the Vite build, never in the browser bundle.
import { z } from 'zod';
import { catalogId, modelRef, type ModelRef } from './ref.ts';

export const catalogVersion = z.literal(1);
const retrievedAt = z.iso.date();
const knowledgeCutoff = z.string().regex(/^\d{4}-\d{2}(?:-\d{2})?$/);
const environmentName = z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/);
const tokenCount = z.number().int().positive();
const price = z.number().nonnegative();

export const providerRecord = z.strictObject({
  id: catalogId,
  label: z.string().min(1).max(80),
  /** Server adapter key; must be one the running build implements. */
  adapter: catalogId,
  /** Environment variable that supplies the credential. Never a credential itself. */
  environment: environmentName,
  /** Model used when this provider is selected without an explicit model. */
  default_model: catalogId,
  documentation: z.url(),
});
export type ProviderRecord = z.infer<typeof providerRecord>;

export const modelRecord = z.strictObject({
  id: catalogId,
  provider: catalogId,
  label: z.string().min(1).max(80),
  summary: z.string().min(1).max(240),
  context_window: tokenCount,
  max_output_tokens: tokenCount,
  /** Published price in US dollars per million tokens. */
  input_per_mtok: price,
  output_per_mtok: price,
  knowledge_cutoff: knowledgeCutoff,
});
export type ModelRecord = z.infer<typeof modelRecord>;

export const providerCatalog = z.strictObject({
  version: catalogVersion,
  retrieved_at: retrievedAt,
  providers: z.array(providerRecord).min(1),
});
export type ProviderCatalog = z.infer<typeof providerCatalog>;

export const modelCatalog = z.strictObject({
  version: catalogVersion,
  retrieved_at: retrievedAt,
  models: z.array(modelRecord).min(1),
});
export type ModelCatalog = z.infer<typeof modelCatalog>;

/** Public readiness for the catalogue. Credential names and adapter keys stay server-side. */
export const modelAvailability = z.strictObject({
  retrievedAt: retrievedAt,
  default: modelRef.nullable(),
  providers: z.array(z.strictObject({ id: catalogId, available: z.boolean() })),
});
export type ModelAvailability = z.infer<typeof modelAvailability>;

/** The browser-safe projection emitted by the Vite plugin and sent by the API. */
export interface PublicModel {
  readonly id: string;
  readonly provider: string;
  readonly label: string;
  readonly summary: string;
  readonly contextWindow: number;
  readonly maxOutputTokens: number;
  readonly inputPerMtok: number;
  readonly outputPerMtok: number;
  readonly knowledgeCutoff: string;
}

export interface PublicProvider {
  readonly id: string;
  readonly label: string;
  readonly defaultModel: string;
  readonly documentation: string;
}

export interface PublicLlmCatalog {
  readonly version: 1;
  readonly retrievedAt: string;
  readonly providers: readonly PublicProvider[];
  readonly models: readonly PublicModel[];
}

export interface CatalogProvider extends PublicProvider {
  readonly adapter: string;
  readonly environment: string;
}

export interface LlmCatalog extends PublicLlmCatalog {
  readonly providers: readonly CatalogProvider[];
  readonly providerById: ReadonlyMap<string, CatalogProvider>;
  readonly modelById: ReadonlyMap<string, PublicModel>;
  readonly modelsByProvider: ReadonlyMap<string, readonly PublicModel[]>;
}

export class LlmCatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmCatalogError';
  }
}

function parse<T>(contract: z.ZodType<T>, value: unknown, file: string): T {
  const result = contract.safeParse(value);
  if (!result.success) {
    const details = result.error.issues.map((issue) => (issue.path.join('.') || 'document') + ': ' + issue.message);
    throw new LlmCatalogError('The ' + file + ' catalogue is invalid. ' + details.join('; '));
  }
  return result.data;
}

function publicModel(model: ModelRecord): PublicModel {
  return {
    id: model.id,
    provider: model.provider,
    label: model.label,
    summary: model.summary,
    contextWindow: model.context_window,
    maxOutputTokens: model.max_output_tokens,
    inputPerMtok: model.input_per_mtok,
    outputPerMtok: model.output_per_mtok,
    knowledgeCutoff: model.knowledge_cutoff,
  };
}

/**
 * Validate both files and build lookup maps. Cross-file invariants:
 * provider IDs are unique, model IDs are globally unique, every model belongs to a
 * declared provider, every default model exists and belongs to its provider, and both
 * files were retrieved on the same date.
 */
export function loadLlmCatalog(providersInput: unknown, modelsInput: unknown): LlmCatalog {
  const providersDocument = parse(providerCatalog, providersInput, 'provider');
  const modelsDocument = parse(modelCatalog, modelsInput, 'model');
  if (providersDocument.retrieved_at !== modelsDocument.retrieved_at) {
    throw new LlmCatalogError('providers.yaml and models.yaml were retrieved on different dates.');
  }

  const providers: CatalogProvider[] = providersDocument.providers.map((provider) => ({
    id: provider.id,
    label: provider.label,
    defaultModel: provider.default_model,
    documentation: provider.documentation,
    adapter: provider.adapter,
    environment: provider.environment,
  }));
  const providerById = new Map(providers.map((provider) => [provider.id, provider]));
  if (providerById.size !== providers.length) throw new LlmCatalogError('Provider ids must be unique.');

  const models: PublicModel[] = [];
  const modelById = new Map<string, PublicModel>();
  const modelsByProvider = new Map<string, PublicModel[]>(providers.map(({ id }) => [id, []]));
  for (const record of modelsDocument.models) {
    if (modelById.has(record.id)) throw new LlmCatalogError('Model id "' + record.id + '" must be globally unique.');
    if (!providerById.has(record.provider)) {
      throw new LlmCatalogError('Model "' + record.id + '" names unknown provider "' + record.provider + '".');
    }
    if (record.max_output_tokens > record.context_window) {
      throw new LlmCatalogError('Model "' + record.id + '" allows more output tokens than its context window.');
    }
    const model = publicModel(record);
    models.push(model);
    modelById.set(model.id, model);
    modelsByProvider.get(model.provider)!.push(model);
  }

  for (const provider of providers) {
    const fallback = modelById.get(provider.defaultModel);
    if (!fallback || fallback.provider !== provider.id) {
      throw new LlmCatalogError('Provider "' + provider.id + '" has no default model "' + provider.defaultModel + '".');
    }
  }

  return {
    version: 1,
    retrievedAt: providersDocument.retrieved_at,
    providers,
    models,
    providerById,
    modelById,
    modelsByProvider,
  };
}

/** Drop server-only adapter and credential names before sending the catalogue to a browser. */
export function publicLlmCatalog(catalog: PublicLlmCatalog): PublicLlmCatalog {
  return {
    version: 1,
    retrievedAt: catalog.retrievedAt,
    providers: catalog.providers.map(({ id, label, defaultModel, documentation }) => ({ id, label, defaultModel, documentation })),
    models: catalog.models.map((model) => ({ ...model })),
  };
}

export function findModel(catalog: Pick<PublicLlmCatalog, 'models'>, ref: ModelRef): PublicModel | null {
  const model = catalog.models.find((item) => item.id === ref.model);
  return model && model.provider === ref.provider ? model : null;
}

export function modelsFor(catalog: Pick<PublicLlmCatalog, 'models'>, provider: string): PublicModel[] {
  return catalog.models.filter((model) => model.provider === provider);
}

export function providerOf(catalog: Pick<PublicLlmCatalog, 'providers'>, id: string): PublicProvider | null {
  return catalog.providers.find((provider) => provider.id === id) ?? null;
}

/** Model reference for a provider's declared default, or null for an unknown provider. */
export function defaultModelFor(catalog: Pick<PublicLlmCatalog, 'providers'>, provider: string): ModelRef | null {
  const record = providerOf(catalog, provider);
  return record ? { provider: record.id, model: record.defaultModel } : null;
}

export function modelRefLabel(catalog: Pick<PublicLlmCatalog, 'models' | 'providers'>, ref: ModelRef): string {
  const model = findModel(catalog, ref);
  const provider = providerOf(catalog, ref.provider);
  if (!model) return ref.model;
  return provider ? provider.label + ' · ' + model.label : model.label;
}
