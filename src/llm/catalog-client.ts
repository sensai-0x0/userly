// Read-only model availability from the workflow service. The catalogue itself is
// bundled; this endpoint only says which providers have an adapter and credential.
import { apiPrefix } from '@src/workflow/http-contracts';
import { modelAvailability, type ModelAvailability } from './catalog.ts';

export type { ModelAvailability };

export async function fetchModelAvailability(signal?: AbortSignal): Promise<ModelAvailability> {
  const timeout = AbortSignal.timeout(8_000);
  const response = await fetch(apiPrefix + '/models', {
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  }).catch(() => {
    throw new Error('Could not reach the workflow service.');
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error('The workflow service does not expose model availability.');
  const parsed = modelAvailability.safeParse(body);
  if (!parsed.success) throw new Error('The workflow service returned an unexpected model response.');
  return parsed.data;
}
