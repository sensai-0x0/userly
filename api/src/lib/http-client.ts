// Minimal upstream HTTP client for providers without an official SDK. Retries are owned by the
// job worker (durable, with backoff), so this client makes exactly one attempt per call and
// classifies failures. Upstream bodies are never surfaced in error messages.
import { isRetryableStatus, ProviderError } from './errors.ts';

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface HttpClientOptions {
  readonly provider: string;
  readonly baseUrl: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly fetch?: FetchLike;
}

export interface RequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly query?: Readonly<Record<string, string | number | undefined>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

export interface HttpClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
}

export const USER_AGENT = 'sensai-research-api/0.1 (+server-adapter)';

/** Parse Retry-After as seconds or HTTP-date; returns milliseconds or null. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const doFetch = options.fetch ?? fetch;
  return {
    async request<T>(path: string, request: RequestOptions = {}): Promise<T> {
      const url = new URL(path.replace(/^\//, ''), options.baseUrl.endsWith('/') ? options.baseUrl : options.baseUrl + '/');
      for (const [key, value] of Object.entries(request.query ?? {})) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
      const timeout = AbortSignal.timeout(options.timeoutMs);
      const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;
      let response: Response;
      try {
        response = await doFetch(url, {
          method: request.method ?? 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': USER_AGENT,
            ...(request.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers,
            ...request.headers,
          },
          body: request.body !== undefined ? JSON.stringify(request.body) : undefined,
          signal,
        });
      } catch (cause) {
        const timedOut = cause instanceof DOMException && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
        throw new ProviderError(options.provider, timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE', `${options.provider} did not respond.`, {
          retryable: true,
          cause,
        });
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new ProviderError(options.provider, upstreamCode(response.status), `${options.provider} returned HTTP ${response.status}.`, {
          status: response.status,
          retryable: isRetryableStatus(response.status),
          retryAfterMs: parseRetryAfter(response.headers.get('retry-after')),
        });
      }
      if (response.status === 204) return undefined as T;
      const text = await response.text();
      if (!text) return undefined as T;
      try {
        return JSON.parse(text) as T;
      } catch (cause) {
        throw new ProviderError(options.provider, 'UPSTREAM_INVALID_RESPONSE', `${options.provider} returned a non-JSON response.`, {
          status: response.status,
          cause,
        });
      }
    },
  };
}

function upstreamCode(status: number): string {
  if (status === 401 || status === 403) return 'UPSTREAM_AUTH_FAILED';
  if (status === 404) return 'UPSTREAM_NOT_FOUND';
  if (status === 429) return 'UPSTREAM_RATE_LIMITED';
  if (status >= 500) return 'UPSTREAM_UNAVAILABLE';
  return 'UPSTREAM_REJECTED';
}
