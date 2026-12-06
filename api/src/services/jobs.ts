// Job lifecycle: accept (202), retry, cancel, and the dependency graph view.
import { iso } from '../lib/clock.ts';
import { conflict, notFound, unavailable } from '../lib/errors.ts';
import type { JobRecord } from '../repositories/jobs.ts';
import type { ProviderId } from '../schemas/common.ts';
import { audit, type ActionContext } from './context.ts';
import { loadProject, loadWritableProject } from './projects.ts';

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

export function enqueue(ctx: ActionContext, input: EnqueueInput): JobRecord {
  const { container } = ctx;
  const now = iso(container.clock);
  const job = container.repos.jobs.create({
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
  audit(ctx, `job.accepted:${input.kind}`, { projectId: input.projectId, targetId: job.id });
  return job;
}

function loadJob(ctx: ActionContext, jobId: string): JobRecord {
  const job = ctx.container.repos.jobs.findById(jobId);
  if (!job) throw notFound('Job');
  loadProject(ctx, job.project_id);
  return job;
}

export const getJob = loadJob;

export function retryJob(ctx: ActionContext, jobId: string): JobRecord {
  const job = loadJob(ctx, jobId);
  loadWritableProject(ctx, job.project_id);
  if (job.state !== 'ERROR') throw conflict('JOB_NOT_RETRYABLE', `Only failed jobs can be retried; this job is ${job.state}.`);
  const updated = ctx.container.repos.jobs.transition(job.id, 'ERROR', 'INACTIVE', iso(ctx.container.clock), null);
  if (!updated) throw conflict('JOB_STATE_CHANGED', 'The job changed state; fetch it and try again.');
  audit(ctx, 'job.retried', { projectId: job.project_id, targetId: job.id });
  return updated;
}

export function cancelJob(ctx: ActionContext, jobId: string): JobRecord {
  const job = loadJob(ctx, jobId);
  loadWritableProject(ctx, job.project_id);
  if (job.state !== 'INACTIVE') {
    throw conflict('JOB_NOT_CANCELLABLE', `Only queued jobs can be cancelled; this job is ${job.state}.`);
  }
  const updated = ctx.container.repos.jobs.transition(job.id, 'INACTIVE', 'ERROR', iso(ctx.container.clock), {
    code: 'JOB_CANCELLED',
    message: 'The job was cancelled before it ran.',
    retryable: true,
  });
  if (!updated) throw conflict('JOB_STATE_CHANGED', 'The job started or changed state; fetch it and try again.');
  audit(ctx, 'job.cancelled', { projectId: job.project_id, targetId: job.id });
  return updated;
}

/** Nodes are the project's jobs; an edge from A to B means B consumed A's output. */
export function dependencyGraph(ctx: ActionContext, projectId: string) {
  loadProject(ctx, projectId);
  const jobs = ctx.container.repos.jobs.listAllByProject(projectId);
  const ids = new Set(jobs.map((job) => job.id));
  return {
    nodes: jobs.map((job) => ({ id: job.id, state: job.state })),
    edges: jobs.flatMap((job) => job.depends_on.filter((from) => ids.has(from)).map((from) => ({ from, to: job.id }))),
  };
}
