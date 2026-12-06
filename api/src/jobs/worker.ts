// In-process job worker. Claims jobs with a lease, runs the handler, and applies the retry
// policy: retryable provider failures back off exponentially with jitter (honouring
// Retry-After), permanent failures move the job to ERROR with a client-safe error.
import type { Container } from '../container.ts';
import { iso } from '../lib/clock.ts';
import type { ErrorBody } from '../lib/errors.ts';
import { ProviderError } from '../lib/errors.ts';
import type { JobRecord } from '../repositories/jobs.ts';
import { outreachHandlers } from './outreach-handlers.ts';
import { researchHandlers } from './research-handlers.ts';
import { JobRejected, type JobHandler } from './types.ts';

export const handlers: Readonly<Record<string, JobHandler>> = { ...outreachHandlers, ...researchHandlers };

const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 15 * 60_000;

export function backoffMs(attempt: number, retryAfterMs: number | null, random = Math.random): number {
  const exponential = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, attempt - 1));
  const jittered = exponential / 2 + random() * (exponential / 2);
  return Math.max(jittered, retryAfterMs ?? 0);
}

function classify(error: unknown): { body: ErrorBody; retryable: boolean; retryAfterMs: number | null } {
  if (error instanceof ProviderError) {
    return { body: { code: error.code, message: error.message, retryable: error.retryable }, retryable: error.retryable, retryAfterMs: error.retryAfterMs };
  }
  if (error instanceof JobRejected) {
    return { body: { code: error.code, message: error.message, retryable: false }, retryable: false, retryAfterMs: null };
  }
  return { body: { code: 'INTERNAL_ERROR', message: 'The job failed unexpectedly.', retryable: false }, retryable: false, retryAfterMs: null };
}

/** Run one claimed job to a terminal or rescheduled state. Exported for tests. */
export async function runJob(container: Container, job: JobRecord, signal: AbortSignal): Promise<void> {
  const { repos, clock, logger, metrics } = container;
  const handler = handlers[job.kind];
  const log = logger.child({ jobId: job.id, kind: job.kind, attempt: job.attempts });
  const stopTimer = metrics.jobDuration.startTimer({ kind: job.kind });
  try {
    if (!handler) throw new JobRejected('UNKNOWN_JOB_KIND', 'No handler is registered for this job.');
    const outcome = await handler({ container, job, signal });
    repos.jobs.complete(job.id, outcome.resultId, iso(clock));
    metrics.jobsTotal.inc({ kind: job.kind, outcome: 'finished' });
    log.info('job finished');
  } catch (error) {
    const failure = classify(error);
    if (failure.retryable && job.attempts < job.max_attempts) {
      const delay = backoffMs(job.attempts, failure.retryAfterMs);
      repos.jobs.reschedule(job.id, new Date(clock.now().getTime() + delay).toISOString(), failure.body, iso(clock));
      metrics.jobsTotal.inc({ kind: job.kind, outcome: 'retried' });
      log.warn({ code: failure.body.code, delayMs: Math.round(delay) }, 'job rescheduled');
    } else {
      repos.jobs.fail(job.id, failure.body, iso(clock));
      metrics.jobsTotal.inc({ kind: job.kind, outcome: 'failed' });
      log.error({ code: failure.body.code, err: error instanceof JobRejected || error instanceof ProviderError ? undefined : error }, 'job failed');
    }
  } finally {
    stopTimer();
  }
}

export interface Worker {
  start(): void;
  stop(): Promise<void>;
  readonly running: boolean;
  /** Claim and run jobs until the queue is empty (tests and one-off drains). */
  drain(): Promise<number>;
}

export function createWorker(container: Container): Worker {
  const { env, repos, clock, metrics, logger } = container;
  const inFlight = new Set<Promise<void>>();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;

  const claim = () => {
    const now = clock.now();
    return repos.jobs.claimNext(now.toISOString(), new Date(now.getTime() + env.JOB_LEASE_MS).toISOString());
  };

  const launch = (job: JobRecord) => {
    metrics.workerActive.inc();
    const task = runJob(container, job, controller.signal).finally(() => {
      metrics.workerActive.dec();
      inFlight.delete(task);
    });
    inFlight.add(task);
  };

  const tick = () => {
    if (!running) return;
    try {
      while (inFlight.size < env.WORKER_CONCURRENCY) {
        const job = claim();
        if (!job) break;
        launch(job);
      }
      repos.ops.purgeExpiredIdempotency(iso(clock));
    } catch (error) {
      logger.error({ err: error }, 'worker tick failed');
    }
    timer = setTimeout(tick, env.WORKER_POLL_MS);
  };

  return {
    get running() {
      return running;
    },
    start() {
      if (running) return;
      running = true;
      tick();
      logger.info({ concurrency: env.WORKER_CONCURRENCY }, 'worker started');
    },
    async stop() {
      running = false;
      if (timer) clearTimeout(timer);
      await Promise.allSettled([...inFlight]);
      controller.abort();
      logger.info('worker stopped');
    },
    async drain() {
      let count = 0;
      for (let job = claim(); job; job = claim()) {
        await runJob(container, job, controller.signal);
        count += 1;
      }
      return count;
    },
  };
}
