// Projects and phases belong to the workflow server (ADR 0004). These helpers forward the
// caller's token so scope, role and gate rules are evaluated once, by the owner.
import { canAccessProject, requireRole, type Role } from '../auth/principal.ts';
import { ApiError, notFound } from '../lib/errors.ts';
import type { CommandResult, ProjectInput, WorkflowProject } from '../workflow/gateway.ts';
import type { ActionContext } from './context.ts';

export const createProject = (ctx: ActionContext, input: ProjectInput): Promise<WorkflowProject> =>
  ctx.container.workflow.createProject(ctx.principal.token, input);

/** Load a project through the workflow server, which enforces the caller's scope. */
export const loadProject = (ctx: ActionContext, projectId: string): Promise<WorkflowProject> =>
  ctx.container.workflow.getProject(ctx.principal.token, projectId);

/** Load a project after checking that the caller holds one of `roles` (checked before any upstream call). */
export async function loadProjectAs(ctx: ActionContext, projectId: string, roles: readonly Role[]): Promise<WorkflowProject> {
  requireRole(ctx.principal, ...roles);
  return loadProject(ctx, projectId);
}

/**
 * Least privilege: research actions that create records about participants (consent, contact
 * details, invitations, bookings, imports, synthesis, publication) are author-only. Operators
 * keep job operations and erasure; reviewers review through workflow commands.
 */
export const loadWritableProject = (ctx: ActionContext, projectId: string): Promise<WorkflowProject> =>
  loadProjectAs(ctx, projectId, ['author']);

/** Job retry and cancel are operational: authors and operators. */
export const loadOperableProject = (ctx: ActionContext, projectId: string): Promise<WorkflowProject> =>
  loadProjectAs(ctx, projectId, ['author', 'operator']);

/** Forward one gate command. The workflow server validates, applies and journals it. */
export const submitWorkflowCommand = (ctx: ActionContext, projectId: string, command: unknown): Promise<CommandResult> =>
  ctx.container.workflow.submitCommand(ctx.principal.token, projectId, command);

/**
 * Scope check for records this service owns, such as a job looked up by id. Out-of-scope records
 * return 404 so ids cannot be probed.
 */
export async function requireScope(ctx: ActionContext, projectId: string, resource: string): Promise<void> {
  if (!canAccessProject(ctx.principal, projectId)) throw notFound(resource);
  try {
    await loadProject(ctx, projectId);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) throw notFound(resource);
    throw error;
  }
}
