import type { Container } from '../container.ts';
import { iso } from '../lib/clock.ts';
import { ApiError, ProviderError } from '../lib/errors.ts';
import type { JobRecord, Repositories } from '../repositories/ports.ts';
import type { ProviderId } from '../schemas/common.ts';

export interface JobOutcome {
  readonly resultId: string | null;
}

export interface HandlerContext {
  readonly container: Container;
  readonly job: JobRecord;
  readonly signal: AbortSignal;
}

export type JobHandler = (context: HandlerContext) => Promise<JobOutcome>;

/** Permanent, non-retryable failure detected by a handler (for example, consent withdrawn). */
export class JobRejected extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'JobRejected';
    this.code = code;
  }
}

/**
 * Re-run a gate at execution time. A gate denial becomes a permanent job failure; an unavailable
 * dependency (for example the workflow server) stays retryable.
 */
export async function gate<T>(check: () => Promise<T>): Promise<T> {
  try {
    return await check();
  } catch (error) {
    if (error instanceof ApiError && !error.retryable) throw new JobRejected(error.code, error.message);
    if (error instanceof ApiError) {
      throw new ProviderError('workflow', error.code, error.message, { retryable: true, status: error.status });
    }
    throw error;
  }
}

export async function recordResource(
  { container, job }: HandlerContext,
  provider: ProviderId,
  kind: string,
  externalId: string | null,
  participantId: string | null = null,
  repos: Pick<Repositories, 'resources'> = container.store,
): Promise<string> {
  const id = container.ids();
  await repos.resources.create({
    id,
    project_id: job.project_id,
    provider,
    kind,
    external_id: externalId,
    participant_id: participantId,
    job_id: job.id,
    created_at: iso(container.clock),
  });
  return id;
}

/** Decrypt a participant's contact details for the duration of one upstream call. */
export async function contactOf(container: Container, projectId: string, participantId: string) {
  const participant = await container.store.participants.findById(projectId, participantId);
  if (!participant || participant.deleted_at || !participant.email_encrypted) {
    throw new JobRejected('PARTICIPANT_UNAVAILABLE', 'The participant no longer exists or has been erased.');
  }
  return {
    email: container.cipher.decrypt(participant.email_encrypted),
    name: participant.name_encrypted ? container.cipher.decrypt(participant.name_encrypted) : undefined,
  };
}

export const notReady = (provider: string, message: string) =>
  new ProviderError(provider, 'UPSTREAM_NOT_READY', message, { retryable: true });
