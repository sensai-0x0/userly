import { canAccessProject, requireRole } from '../auth/principal.ts';
import { iso } from '../lib/clock.ts';
import { forbidden, notFound } from '../lib/errors.ts';
import type { ProjectRecord } from '../repositories/projects.ts';
import { audit, type ActionContext } from './context.ts';

/** Load a project the principal may access. Unscoped projects return 404 to avoid enumeration. */
export function loadProject(ctx: ActionContext, projectId: string): ProjectRecord {
  const project = ctx.container.repos.projects.findById(projectId);
  if (!project || !canAccessProject(ctx.principal, project)) throw notFound('Project');
  return project;
}

/** Load a project for a state-changing research action (author or operator). */
export function loadWritableProject(ctx: ActionContext, projectId: string): ProjectRecord {
  const project = loadProject(ctx, projectId);
  if (ctx.principal.role === 'reviewer') throw forbidden('ROLE_DENIED', 'Reviewers cannot run research actions.');
  return project;
}

export function createProject(ctx: ActionContext, name: string): ProjectRecord {
  requireRole(ctx.principal, 'author', 'operator');
  const now = iso(ctx.container.clock);
  const project = ctx.container.repos.projects.create({
    id: ctx.container.ids(),
    name,
    phase: 'IDEATION',
    state: 'ACTIVE',
    owner_id: ctx.principal.id,
    created_at: now,
    updated_at: now,
  });
  audit(ctx, 'project.created', { projectId: project.id, targetId: project.id });
  return project;
}
