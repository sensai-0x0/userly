// Live provider adapters. Both vendors return text that must parse as one JSON
// object; the executor validates the object against the document contract before
// anything is persisted. Provider payloads, prompts and credentials never leave
// this module in errors or logs.
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import type { CatalogProvider, PublicModel } from '../../src/llm/catalog.ts';
import { ResearchException } from '../../src/workflow/exceptions.ts';
import { parseJsonReply, type GenerationProvider } from '../generation.ts';

export interface AdapterContext {
  readonly provider: CatalogProvider;
  readonly model: PublicModel;
  readonly apiKey: string;
  readonly timeoutMs: number;
}

export type AdapterFactory = (context: AdapterContext) => GenerationProvider;

/** Map a vendor failure onto the shared exception catalogue without leaking its message. */
function failureOf(error: unknown, signal: AbortSignal): ResearchException {
  if (signal.aborted) return new ResearchException('CANCELLED');
  if (error instanceof ResearchException) return error;
  const record = (error ?? {}) as { status?: unknown; name?: unknown };
  const status = typeof record.status === 'number' ? record.status : null;
  if (status === 401 || status === 403 || status === 404) return new ResearchException('MODEL_UNAVAILABLE');
  if (status === 408) return new ResearchException('MODEL_TIMEOUT');
  if (status === 429) return new ResearchException('RATE_LIMITED');
  if (record.name === 'APIConnectionTimeoutError' || record.name === 'TimeoutError') return new ResearchException('MODEL_TIMEOUT');
  if (record.name === 'APIUserAbortError' || record.name === 'AbortError') return new ResearchException('CANCELLED');
  return new ResearchException('UNEXPECTED_ERROR');
}

function maxTokens(request: { maxOutputTokens: number }, model: PublicModel): number {
  return Math.max(1, Math.min(request.maxOutputTokens, model.maxOutputTokens));
}

export const anthropicAdapter: AdapterFactory = ({ provider, model, apiKey, timeoutMs }) => {
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: timeoutMs });
  return {
    name: provider.label + ' · ' + model.label,
    source: 'model',
    async generate(request, signal) {
      try {
        const response = await client.messages.create({
          model: model.id,
          max_tokens: maxTokens(request, model),
          system: request.system,
          messages: [{ role: 'user', content: request.user }],
        }, { signal });
        const text = response.content
          .map((block) => block.type === 'text' ? block.text : '')
          .filter(Boolean)
          .join('\n');
        return parseJsonReply(text);
      } catch (error) {
        throw failureOf(error, signal);
      }
    },
  };
};

export const openaiAdapter: AdapterFactory = ({ provider, model, apiKey, timeoutMs }) => {
  const client = new OpenAI({ apiKey, maxRetries: 0, timeout: timeoutMs });
  return {
    name: provider.label + ' · ' + model.label,
    source: 'model',
    async generate(request, signal) {
      try {
        const response = await client.responses.create({
          model: model.id,
          instructions: request.system,
          input: request.user,
          max_output_tokens: maxTokens(request, model),
          store: false,
        }, { signal });
        return parseJsonReply(response.output_text ?? '');
      } catch (error) {
        throw failureOf(error, signal);
      }
    },
  };
};

export const defaultAdapters: Readonly<Record<string, AdapterFactory>> = {
  anthropic: anthropicAdapter,
  openai: openaiAdapter,
};
