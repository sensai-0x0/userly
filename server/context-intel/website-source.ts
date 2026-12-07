// Restricted retrieval of a user-supplied public page (RF-08). Guarded URL, no redirects, bounded
// time and size, text content only. The page is untrusted data: it is reduced to plain text and
// never interpreted as instructions.
import { assertFetchableUrl } from './url-guard.ts';

export type CollectFailure = 'URL_NOT_ALLOWED' | 'FETCH_FAILED' | 'UNSUPPORTED_CONTENT' | 'RESPONSE_TOO_LARGE';
export type Collected = { readonly ok: true; readonly text: string; readonly ref: string } | { readonly ok: false; readonly code: CollectFailure };

export interface ContextSource {
  readonly id: 'website';
  collect(url: string): Promise<Collected>;
}

export interface WebsiteSourceOptions {
  readonly allowedHosts: readonly string[];
  readonly fetch?: typeof fetch;
  readonly maxBytes?: number;
  readonly timeoutMs?: number;
}

const toText = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

export function createWebsiteSource({ allowedHosts, fetch: doFetch = fetch, maxBytes = 256_000, timeoutMs = 5_000 }: WebsiteSourceOptions): ContextSource {
  return {
    id: 'website',
    async collect(raw) {
      let url: URL;
      try {
        url = assertFetchableUrl(raw, allowedHosts);
      } catch {
        return { ok: false, code: 'URL_NOT_ALLOWED' };
      }
      let response: Response;
      try {
        response = await doFetch(url.href, { redirect: 'error', signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'text/html, text/plain' } });
      } catch {
        return { ok: false, code: 'FETCH_FAILED' };
      }
      if (!response.ok) return { ok: false, code: 'FETCH_FAILED' };
      if (!/^text\/(html|plain)\b/i.test(response.headers.get('content-type') ?? '')) return { ok: false, code: 'UNSUPPORTED_CONTENT' };
      if (Number(response.headers.get('content-length') ?? 0) > maxBytes) return { ok: false, code: 'RESPONSE_TOO_LARGE' };
      const body = await response.text();
      if (Buffer.byteLength(body) > maxBytes) return { ok: false, code: 'RESPONSE_TOO_LARGE' };
      return { ok: true, text: toText(body), ref: `website:${url.href}` };
    },
  };
}
