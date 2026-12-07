// Job lifecycle: accept (202), retry, cancel, and the dependency graph view.
import { iso } from '../lib/clock.ts';
import { conflict, notFound, unavailable } from '../lib/errors.ts';
import type { JobRecord, Repositories } from '../repositories/ports.ts';
import type { ProviderId } from '../schemas/common.ts';
import { audit, type ActionContext } from './context.ts';
import { loadOperableProject, loadProject, requireScope } from './projects.ts';

export interface EnqueueInput {
  readonly projectId: string;
  readonly kind: string;
  readonly provider: ProviderId | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly dependsOn?: readonly string[];
}

/** Fail fast when a provider is not configured rather than accepting a job that cannot run. */
export function requireProvider(ctx: ActionContext, provider: ProviderId): void {
  if (!ctx.container.providers[provider].enabled) {
    throw unavailable('PROVIDER_DISABLED', `The ${provider} integration is not configured.`);
  }
}

/** Write a queued job and its audit record inside the caller's unit of work. */
export async function enqueue(tx: Repositories, ctx: ActionContext, input: EnqueueInput): Promise<JobRecord> {
  const { container } = ctx;
  const now = iso(container.clock);
  const job = await tx.jobs.create({
    id: container.ids(),
    project_id: input.projectId,
    kind: input.kind,
    provider: input.provider,
    state: 'INACTIVE',
    payload: input.payload,
    depends_on: [...new Set(input.dependsOn ?? [])],
    attempts: 0,
    max_attempts: container.env.JOB_MAX_ATTEMPTS,
    run_after: now,
    lease_until: null,
    error: null,
    result_id: null,
    actor_id: ctx.principal.id,
    created_at: now,
    updated_at: now,
  });
  await audit(tx, ctx, `job.accepted:${input.kind}`, { projectId: input.projectId, targetId: job.id });
  return job;
}

/** Validate, then enqueue in one transaction. */
export const enqueueJob = (ctx: ActionContext, input: EnqueueInput): Promise<JobRecord> =>
  ctx.commit((tx) => enqueue(tx, ctx, input));

export async function getJob(ctx: ActionContext, jobId: string): Promise<JobRecord> {
  const job = await ctx.container.store.jobs.findById(jobId);
  if (!job) throw notFound('Job');
  await requireScope(ctx, job.project_id, 'Job');
  return job;
}

async function changeState(
  ctx: ActionContext,
  jobId: string,
  change: (job: JobRecord) => { from: JobRecord['state']; to: JobRecord['state']; error: JobRecord['error']; action: string },
): Promise<JobRecord> {
  const job = await getJob(ctx, jobId);
  await loadOperableProject(ctx, job.project_id);
  const { from, to, error, action } = change(job);
  return ctx.commit(async (tx) => {
    const updated = await tx.jobs.transition(job.id, from, to, iso(ctx.container.clock), error);
    if (!updated) throw conflict('JOB_STATE_CHANGED', 'The job changed state; fetch it and try again.');
    await audit(tx, ctx, action, { projectId: job.project_id, targetId: job.id });
    return updated;
  });
}

export const retryJob = (ctx: ActionContext, jobId: string) =>
  changeState(ctx, jobId, (job) => {
    if (job.state !== 'ERROR') throw conflict('JOB_NOT_RETRYABLE', `Only failed jobs can be retried; this job is ${job.state}.`);
    return { from: 'ERROR', to: 'INACTIVE', error: null, action: 'job.retried' };
  });

export const cancelJob = (ctx: ActionContext, jobId: string) =>
  changeState(ctx, jobId, (job) => {
    if (job.state !== 'INACTIVE') throw conflict('JOB_NOT_CANCELLABLE', `Only queued jobs can be cancelled; this job is ${job.state}.`);
    return {
      from: 'INACTIVE',
      to: 'ERROR',
      error: { code: 'JOB_CANCELLED', message: 'The job was cancelled before it ran.', retryable: true },
      action: 'job.cancelled',
    };
  });

/** Nodes are the project's jobs; an edge from A to B means B consumed A's output. */
export async function dependencyGraph(ctx: ActionContext, projectId: string) {
  await loadProject(ctx, projectId);
  const jobs = await ctx.container.store.jobs.listAllByProject(projectId);
  const ids = new Set(jobs.map((job) => job.id));
  return {
    nodes: jobs.map((job) => ({ id: job.id, state: job.state })),
    edges: jobs.flatMap((job) => job.depends_on.filter((from) => ids.has(from)).map((from) => ({ from, to: job.id }))),
  };
}
