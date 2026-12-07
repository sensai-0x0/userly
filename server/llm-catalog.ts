import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { llmModel, llmProviderId, type LlmModel, type LlmModelsResponse, type LlmProviderId } from '../src/research/llm-catalog-contracts.ts';
import { readProviderKey } from './llm-credentials.ts';

const label = llmModel.shape.label;
const modelId = llmModel.shape.id;
const cloudProvider = (hostname: RegExp, apiKeyEnv: string) => z.strictObject({
  label, modelsUrl: z.url({ protocol: /^https$/, hostname }), apiKeyEnv: z.literal(apiKeyEnv),
});
const providersFile = z.strictObject({
  version: z.literal(1),
  providers: z.strictObject({
    ollama: z.strictObject({ label, modelsUrl: z.url({ protocol: /^http$/, hostname: /^127\.0\.0\.1$/ }) }),
    anthropic: cloudProvider(/^api\.anthropic\.com$/, 'ANTHROPIC_API_KEY'),
    openai: cloudProvider(/^api\.openai\.com$/, 'OPENAI_API_KEY'),
    xai: cloudProvider(/^api\.x\.ai$/, 'XAI_API_KEY'),
  }),
});
const modelsFile = z.strictObject({ version: z.literal(1), models: z.record(llmProviderId, z.array(llmModel)) });
const idList = z.array(z.object({ id: modelId }));
const ollamaList = z.object({ models: z.array(z.object({
  name: modelId, remote_host: z.string().optional(), remote_model: z.string().optional(),
})) });
const openAiList = z.object({ data: idList });
const xaiList = z.object({ models: idList });
const anthropicPage = z.object({
  data: z.array(z.object({ id: modelId, display_name: label })),
  has_more: z.boolean(),
  last_id: modelId.nullable(),
});

function readConfig<T>(name: string, schema: z.ZodType<T>): T {
  try {
    return schema.parse(parseYaml(readFileSync(new URL('../config/llm/' + name, import.meta.url), 'utf8')));
  } catch {
    throw new Error('Invalid LLM catalog configuration in config/llm/' + name + '.');
  }
}

export function createLlmCatalog(env: Readonly<Record<string, string | undefined>> = process.env, fetchModels = fetch) {
  const { providers } = readConfig('providers.yaml', providersFile);
  const { models: referenceModels } = readConfig('models.yaml', modelsFile);

  return {
    providers: llmProviderId.options.map((id) => ({ id, label: providers[id].label })),
    async models(provider: LlmProviderId): Promise<LlmModelsResponse> {
      const config = providers[provider];
      const reference = (notice: string): LlmModelsResponse => ({ provider, source: 'reference', models: referenceModels[provider], notice });
      const headers = new Headers({ Accept: 'application/json' });
      let key: string | undefined;
      if ('apiKeyEnv' in config) {
        try {
          key = readProviderKey(env, config.apiKeyEnv);
        } catch {
          return reference(`Check the ${config.apiKeyEnv} or ${config.apiKeyEnv}_FILE configuration on the workflow service.`);
        }
        if (!key) return reference(`Set ${config.apiKeyEnv}_FILE or inject ${config.apiKeyEnv} on the workflow service to check live availability.`);
        headers.set('Authorization', 'Bearer ' + key);
      }

      try {
        const url = new URL(config.modelsUrl);
        const signal = AbortSignal.timeout(5_000);
        async function read(): Promise<unknown> {
          const response = await fetchModels(url, { headers, signal, redirect: 'error' });
          if (!response.ok) throw new Error('Model discovery failed.');
          return response.json();
        }

        let models: LlmModel[];
        if (provider === 'anthropic') {
          headers.set('anthropic-version', '2026-10-21');
          if (env.ANTHROPIC_WORKSPACE_ID) headers.set('anthropic-workspace-id', env.ANTHROPIC_WORKSPACE_ID);
          url.searchParams.set('limit', '1000');
          models = [];
          const cursors = new Set<string>();
          for (;;) {
            const page = anthropicPage.parse(await read());
            models.push(...page.data.map(({ id, display_name }) => ({ id, label: display_name })));
            if (!page.has_more) break;
            if (!page.last_id || cursors.has(page.last_id)) throw new Error('Invalid model list cursor.');
            cursors.add(page.last_id);
            url.searchParams.set('after_id', page.last_id);
          }
        } else if (provider === 'ollama') {
          models = ollamaList.parse(await read()).models
            .filter(({ remote_host, remote_model }) => !remote_host && !remote_model)
            .map(({ name }) => ({ id: name, label: name }));
        } else {
          const result = await read();
          const entries = provider === 'openai' ? openAiList.parse(result).data : xaiList.parse(result).models;
          models = entries.map(({ id }) => ({ id, label: id }));
        }
        if (key && models.some(({ id, label }) => id.includes(key) || label.includes(key))) {
          throw new Error('Unexpected credential in provider model list.');
        }
        const labels = new Map(referenceModels[provider].map(({ id, label }) => [id, label]));
        const unique = new Map(models.map(({ id, label }) => [id, { id, label: labels.get(id) ?? label }]));
        return { provider, source: 'live', models: [...unique.values()] };
      } catch {
        return reference(provider === 'ollama'
          ? 'Could not read installed models. Check that Ollama is running locally.'
          : `Could not load live models from ${config.label}. Check the service’s provider credential and try again.`);
      }
    },
  };
}

export type LlmCatalog = ReturnType<typeof createLlmCatalog>;
