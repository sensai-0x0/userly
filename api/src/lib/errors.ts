// Error model. Every failure leaves the API as the contract's Error schema:
// { code, message, retryable, trace_id }. Messages are safe for clients and never carry
// upstream payloads, secrets, or participant data.
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export interface ErrorBody {
  readonly code: string;
  readonly message: string;
  readonly retryable: boolean;
  readonly trace_id?: string;
  /** Prerequisites a HOLD is waiting for, passed through from the workflow gate. */
  readonly missing?: readonly string[];
}

export class ApiError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;
  readonly retryable: boolean;
  readonly headers: Readonly<Record<string, string>>;
  readonly missing: readonly string[];

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    options: { retryable?: boolean; headers?: Record<string, string>; cause?: unknown; missing?: readonly string[] } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryable = options.retryable ?? (status === 429 || status === 503);
    this.headers = Object.freeze({ ...(options.headers ?? {}) });
    this.missing = Object.freeze([...(options.missing ?? [])]);
  }

  toBody(traceId?: string): ErrorBody {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      ...(traceId ? { trace_id: traceId } : {}),
      ...(this.missing.length > 0 ? { missing: [...this.missing] } : {}),
    };
  }
}

export const badRequest = (code: string, message: string) => new ApiError(400, code, message, { retryable: false });
export const unauthorized = (message = 'A valid bearer token is required.') =>
  new ApiError(401, 'UNAUTHENTICATED', message, { retryable: false, headers: { 'WWW-Authenticate': 'Bearer' } });
export const forbidden = (code: string, message: string) => new ApiError(403, code, message, { retryable: false });
export const notFound = (resource: string) =>
  new ApiError(404, 'NOT_FOUND', `${resource} was not found.`, { retryable: false });
export const conflict = (code: string, message: string) => new ApiError(409, code, message, { retryable: false });
export const unprocessable = (code: string, message: string) => new ApiError(422, code, message, { retryable: false });
export const unavailable = (code: string, message: string, retryAfterSeconds?: number) =>
  new ApiError(503, code, message, {
    retryable: true,
    headers: retryAfterSeconds ? { 'Retry-After': String(retryAfterSeconds) } : {},
  });

/** A failed upstream provider call, classified for the job worker's retry policy. */
export class ProviderError extends Error {
  readonly provider: string;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly retryAfterMs: number | null;
  readonly code: string;

  constructor(
    provider: string,
    code: string,
    message: string,
    options: { status?: number | null; retryable?: boolean; retryAfterMs?: number | null; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ProviderError';
    this.provider = provider;
    this.code = code;
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs ?? null;
  }
}

/** Classify an upstream HTTP status into retryable or permanent failure. */
export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}
