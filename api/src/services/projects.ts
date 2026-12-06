// Projects and phases belong to the workflow server (ADR 0004). These helpers forward the
// caller's token so scope, role and gate rules are evaluated once, by the owner.
import { canAccessProject } from '../auth/principal.ts';
import { forbidden, notFound } from '../lib/errors.ts';
import type { CommandResult, ProjectInput, WorkflowProject } from '../workflow/gateway.ts';
import type { ActionContext } from './context.ts';

export const createProject = (ctx: ActionContext, input: ProjectInput): Promise<WorkflowProject> =>
  ctx.container.workflow.createProject(ctx.principal.token, input);

/** Load a project through the workflow server, which enforces the caller's scope. */
export const loadProject = (ctx: ActionContext, projectId: string): Promise<WorkflowProject> =>
  ctx.container.workflow.getProject(ctx.principal.token, projectId);

/** Load a project for a research action that changes this service's records (author or operator). */
export async function loadWritableProject(ctx: ActionContext, projectId: string): Promise<WorkflowProject> {
  if (ctx.principal.role === 'reviewer') throw forbidden('ROLE_DENIED', 'Reviewers cannot run research actions.');
  return loadProject(ctx, projectId);
}

/** Forward one gate command. The workflow server validates, applies and journals it. */
export const submitWorkflowCommand = (ctx: ActionContext, projectId: string, command: unknown): Promise<CommandResult> =>
  ctx.container.workflow.submitCommand(ctx.principal.token, projectId, command);

/**
 * Scope check for records this service owns, such as a job looked up by id. Out-of-scope records
 * return 404 so ids cannot be probed.
 */
export function requireScope(ctx: ActionContext, projectId: string, resource: string): void {
  if (!canAccessProject(ctx.principal, projectId)) throw notFound(resource);
}
