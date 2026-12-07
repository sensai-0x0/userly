// Generation provider boundary (ADR 0003, D-6). One model interface; the deterministic template
// path needs no provider at all. Providers receive composed instructions and return untrusted
// JSON that the executor validates before anything is stored.
import type { studioTaskFor } from './llm-task-registry.ts';
import { ResearchException, type ExceptionCode } from '../src/workflow/exceptions.ts';

export interface GenerationRequest {
  readonly system: string;
  readonly user: string;
  readonly maxOutputTokens: number;
  readonly task: ReturnType<typeof studioTaskFor>;
  readonly sectionIds: readonly string[];
  readonly includedCorrections: number;
}

export interface GenerationProvider {
  readonly name: string;
  readonly source: 'model';
  readonly ownsRetries?: boolean;
  generate(request: GenerationRequest, signal: AbortSignal): Promise<unknown>;
}

/** Classify any provider failure into the exception catalogue. Never leaks provider payloads. */
export function classifyFailure(error: unknown, signal?: AbortSignal): ExceptionCode {
  if (signal?.aborted) return 'CANCELLED';
  if (error instanceof ResearchException) return error.code;
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'MODEL_TIMEOUT';
  if (error instanceof Error && error.name === 'AbortError') return 'CANCELLED';
  return 'UNEXPECTED_ERROR';
}

/** Parse the first JSON object in a model's text reply. */
export function parseJsonReply(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new ResearchException('INVALID_MODEL_OUTPUT', 'The model reply contained no JSON object.');
  try {
    return JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch {
    throw new ResearchException('INVALID_MODEL_OUTPUT', 'The model reply was not valid JSON.');
  }
}
