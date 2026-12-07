import { z } from 'zod';
import type { PrincipalRole } from '../workflow/machine.ts';
import { apiError, apiPrefix } from '../workflow/http-contracts.ts';

export interface RuntimeSession {
  token: string;
  projectId: string;
  /** Stable local principal identity, used for in-browser preferences such as the model choice. */
  userId: string;
  role: PrincipalRole;
  mode: 'fixture' | 'research';
  /** One in-memory identity per credential connection. Never use the token as a React key. */
  connectionId: string;
}

type ApiOptions = { token: string; signal?: AbortSignal; body?: unknown };

export function projectPath(session: Pick<RuntimeSession, 'projectId'>) {
  return '/projects/' + encodeURIComponent(session.projectId);
}

export async function queryApi<T>(path: string, schema: z.ZodType<T>, options: ApiOptions): Promise<T> {
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)])
    : AbortSignal.timeout(15_000);
  let response: Response;
  try {
    response = await fetch(apiPrefix + path, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: 'Bearer ' + options.token,
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      signal,
    });
  } catch {
    throw new Error('Could not reach the local workflow API. Check that the service is running and try again.');
  }

  const json: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = apiError.safeParse(json);
    throw new Error(error.success ? error.data.message : 'The local workflow service is unavailable.');
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new Error('The workflow API returned an unexpected response.');
  return parsed.data;
}
