import { z } from 'zod';

export const llmProvidersPath = '/llm/providers';
export const llmProviderId = z.enum(['ollama', 'anthropic', 'openai', 'xai']);
export type LlmProviderId = z.infer<typeof llmProviderId>;

export const llmModel = z.strictObject({
  id: z.string().trim().min(1).max(256),
  label: z.string().trim().min(1).max(256),
});
export type LlmModel = z.infer<typeof llmModel>;

export const llmProvidersResponse = z.array(z.strictObject({
  id: llmProviderId,
  label: z.string().min(1),
}));
export type LlmProvider = z.infer<typeof llmProvidersResponse>[number];

export const llmModelsResponse = z.strictObject({
  provider: llmProviderId,
  source: z.enum(['live', 'reference']),
  models: z.array(llmModel),
  notice: z.string().optional(),
});
export type LlmModelsResponse = z.infer<typeof llmModelsResponse>;
