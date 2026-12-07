import { ResearchException } from '../src/workflow/exceptions.ts';
import { parseJsonReply } from './generation.ts';

/**
 * The model boundary for section enhancement previews. Narrower than the Studio `GenerationProvider`,
 * whose requests are bound to Studio tasks: a preview is one bounded rewrite that is never stored.
 */
export interface EnhancementProvider {
  readonly name: string;
  readonly source: 'model';
  generate(request: { readonly system: string; readonly user: string; readonly maxOutputTokens: number }, signal: AbortSignal): Promise<unknown>;
}

/** Optional preview provider. The application only calls a local Ollama daemon. */
export function localEnhancementProvider(model: string | undefined): EnhancementProvider | null {
  const name = model?.trim();
  if (!name) return null;
  return {
    name: 'Local Ollama',
    source: 'model',
    async generate(request, signal) {
      const response = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST', redirect: 'error', signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: name, stream: false, format: 'json', think: false,
          options: { num_predict: request.maxOutputTokens, temperature: 0 },
          messages: [{ role: 'system', content: request.system }, { role: 'user', content: request.user }],
        }),
      }).catch(() => {
        signal.throwIfAborted();
        throw new ResearchException('MODEL_UNAVAILABLE');
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new ResearchException('MODEL_UNAVAILABLE');
      }
      const reply: { message?: { content?: unknown } } | null = await response.json().catch(() => null);
      signal.throwIfAborted();
      if (typeof reply?.message?.content !== 'string') throw new ResearchException('INVALID_MODEL_OUTPUT');
      return parseJsonReply(reply.message.content);
    },
  };
}
