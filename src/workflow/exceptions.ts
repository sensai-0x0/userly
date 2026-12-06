// Typed exception catalogue (base.md §13). Classified by recoverability and required action.
// Holds are normal workflow conditions: they never move a stage to ERROR.
import { z } from 'zod';

export const exceptionKinds = ['hold', 'cancel', 'transient', 'repairable', 'fatal'] as const;
export type ExceptionKind = (typeof exceptionKinds)[number];

export interface ExceptionPolicy {
  readonly kind: ExceptionKind;
  readonly httpStatus: number;
  /** Whether the runner may retry automatically. */
  readonly retryable: boolean;
  /** Upper bound on automatic attempts, including the first. 1 means never retry. */
  readonly maxAttempts: number;
  readonly userMessage: string;
  readonly action: string;
}

export const exceptionCatalogue = {
  MISSING_CONTEXT: {
    kind: 'hold', httpStatus: 409, retryable: false, maxAttempts: 1,
    userMessage: 'A decision-critical detail is missing.', action: 'Answer the listed question, or continue with it recorded as unknown.',
  },
  APPROVAL_REQUIRED: {
    kind: 'hold', httpStatus: 409, retryable: false, maxAttempts: 1,
    userMessage: 'This action is waiting for an independent reviewer.', action: 'Ask a reviewer to approve it.',
  },
  MODEL_UNAVAILABLE: {
    kind: 'fatal', httpStatus: 503, retryable: false, maxAttempts: 1,
    userMessage: 'No language model is configured, so only template sections can be prepared.',
    action: 'Continue with the template draft, or configure a model provider on the server.',
  },
  MODEL_TIMEOUT: {
    kind: 'transient', httpStatus: 504, retryable: true, maxAttempts: 3,
    userMessage: 'The model took too long to respond. Saved work is safe.', action: 'Retry the generation.',
  },
  RATE_LIMITED: {
    kind: 'transient', httpStatus: 429, retryable: true, maxAttempts: 3,
    userMessage: 'The model provider is busy. Saved work is safe.', action: 'Wait briefly, then retry.',
  },
  INVALID_MODEL_OUTPUT: {
    kind: 'repairable', httpStatus: 422, retryable: true, maxAttempts: 2,
    userMessage: 'The generated draft did not match the document structure.', action: 'Retry; only the invalid sections are repaired.',
  },
  SCHEMA_VALIDATION_FAILED: {
    kind: 'repairable', httpStatus: 422, retryable: true, maxAttempts: 2,
    userMessage: 'The draft is missing required sections.', action: 'Regenerate or edit the listed sections.',
  },
  TOOL_UNAVAILABLE: {
    kind: 'fatal', httpStatus: 503, retryable: false, maxAttempts: 1,
    userMessage: 'An optional integration is unavailable.', action: 'Use the template fallback or try again later.',
  },
  AUTHORIZATION_DENIED: {
    kind: 'fatal', httpStatus: 403, retryable: false, maxAttempts: 1,
    userMessage: 'You do not have permission for this action.', action: 'Ask the project owner for access.',
  },
  REVISION_CONFLICT: {
    kind: 'hold', httpStatus: 409, retryable: false, maxAttempts: 1,
    userMessage: 'Someone changed this since you loaded it. Both versions are kept.', action: 'Reload and choose which version to keep.',
  },
  PERSISTENCE_FAILURE: {
    kind: 'transient', httpStatus: 503, retryable: true, maxAttempts: 2,
    userMessage: 'Your work could not be saved.', action: 'Keep this page open and retry saving.',
  },
  CANCELLED: {
    kind: 'cancel', httpStatus: 409, retryable: false, maxAttempts: 1,
    userMessage: 'The operation was cancelled. The last saved checkpoint is kept.', action: 'Start again when ready.',
  },
  UNEXPECTED_ERROR: {
    kind: 'fatal', httpStatus: 500, retryable: false, maxAttempts: 1,
    userMessage: 'Something unexpected went wrong. Saved work is safe.', action: 'Reset the stage and try again.',
  },
} as const satisfies Record<string, ExceptionPolicy>;

export type ExceptionCode = keyof typeof exceptionCatalogue;
export const exceptionCodes = Object.keys(exceptionCatalogue) as ExceptionCode[];
export const exceptionCode = z.enum(exceptionCodes as [ExceptionCode, ...ExceptionCode[]]);

export function policyOf(code: ExceptionCode): ExceptionPolicy {
  return exceptionCatalogue[code];
}

/** Whether an exception moves the stage to ERROR. Holds and cancellation never do. */
export function entersError(code: ExceptionCode): boolean {
  const { kind } = exceptionCatalogue[code];
  return kind !== 'hold' && kind !== 'cancel';
}

/** Whether another attempt is permitted after `attempts` attempts have been made. */
export function mayRetry(code: ExceptionCode, attempts: number): boolean {
  const policy = exceptionCatalogue[code];
  return policy.retryable && attempts < policy.maxAttempts;
}

/** Bounded exponential backoff with full jitter. `random` is injectable for deterministic tests. */
export function backoffMs(attempt: number, random: () => number = Math.random, baseMs = 500, capMs = 8_000): number {
  const ceiling = Math.min(capMs, baseMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(random() * ceiling);
}

/** A typed, user-presentable exception. Never carries prompts, payloads or stack traces outward. */
export class ResearchException extends Error {
  readonly code: ExceptionCode;
  readonly missing: readonly string[];

  constructor(code: ExceptionCode, detail?: string, missing: readonly string[] = []) {
    super(detail ?? exceptionCatalogue[code].userMessage);
    this.name = 'ResearchException';
    this.code = code;
    this.missing = missing;
  }
}
