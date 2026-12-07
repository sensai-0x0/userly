import { z } from 'zod';
import { identifier } from '../src/workflow/contracts.ts';
import { apiPrefix } from '../src/workflow/http-contracts.ts';
import {
  experimentInput, projectMembershipInput, userProfileInput,
} from '../src/workflow/project-catalog.ts';
import { canCreateCatalogProject, isAccount, requireProjectScope, type Principal } from './auth.ts';
import { block, notFound, parse } from './errors.ts';
import type { WorkflowRunner } from './runner.ts';
import type { SqliteProjectCatalog } from './sqlite-project-catalog.ts';

const pageQuery = z.strictObject({
  after: identifier.optional(),
  limit: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
});

interface CatalogRequest {
  method: string;
  url: URL;
  principal: Principal;
  principals: readonly Principal[];
  readJson: () => Promise<unknown>;
}

export function isCatalogPath(path: string) {
  return path === apiPrefix + '/profile' || path === apiPrefix + '/project-catalog' ||
    path.startsWith(apiPrefix + '/project-catalog/');
}

export async function routeProjectCatalog(catalog: SqliteProjectCatalog, runner: WorkflowRunner, request: CatalogRequest) {
  const { method, url, principal, principals, readJson } = request;
  if (!isAccount(principal)) block('ACCOUNT_REQUIRED', 'This action requires a personal credential.');
  const userId = principal.id;
  const now = () => new Date().toISOString();
  const profile = () => ({
    userId, role: principal.role, canCreateProject: canCreateCatalogProject(principal), profile: catalog.profile(userId),
  });
  if (url.pathname === apiPrefix + '/profile') {
    if (method === 'GET') return { status: 200, body: profile() };
    if (method === 'PUT') {
      catalog.updateProfile(userId, parse(userProfileInput, await readJson()), now());
      return { status: 200, body: profile() };
    }
  }
  if (url.pathname === apiPrefix + '/project-catalog') {
    if (method === 'GET') {
      const query = parse(pageQuery, Object.fromEntries(url.searchParams));
      return { status: 200, body: catalog.list(userId, principal.projects, query.after ?? '', query.limit ?? 50) };
    }
    if (method === 'POST') {
      const result = runner.createCatalogProject(principal, await readJson());
      return { status: result.replayed ? 200 : 201, body: result.project };
    }
  }
  if (url.pathname.startsWith(apiPrefix + '/project-catalog/')) {
    const [id, resource, ...extra] = url.pathname.slice((apiPrefix + '/project-catalog/').length).split('/');
    if (extra.length) return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
    const projectId = parse(identifier, id);
    const authorize = () => {
      requireProjectScope(principal, projectId);
      if (!catalog.hasAccess(projectId, userId)) {
        block('PROJECT_MEMBERSHIP_REQUIRED', 'This project is only available to its owner and members.');
      }
      return catalog.project(projectId) ?? notFound('PROJECT_NOT_FOUND', 'No catalog project has this ID.');
    };
    if (method === 'GET' && resource === undefined) {
      const project = authorize();
      return { status: 200, body: { project, members: catalog.members(projectId), experiments: catalog.experiments(projectId) } };
    }
    if (method === 'PUT' && resource === 'members') {
      const input = parse(projectMembershipInput, await readJson());
      const project = authorize();
      if (project.ownerId !== userId) block('OWNER_REQUIRED', 'Only the project owner can manage membership.');
      if (project.ownerId === input.userId) block('OWNER_MEMBERSHIP', 'The project owner already has access.');
      if (input.active && !principals.some((account) => account.id === input.userId && isAccount(account) &&
        (account.projects === '*' || account.projects.includes(projectId)))) {
        notFound('ACCOUNT_NOT_AVAILABLE', 'Use the ID of an existing personal account with credential scope for this project.');
      }
      return { status: 200, body: catalog.setMember(projectId, input.userId, userId, input.active, now()) };
    }
    if (method === 'POST' && resource === 'experiments') {
      const input = parse(experimentInput, await readJson());
      authorize();
      if (principal.role !== 'author') block('ROLE_DENIED', 'Creating an experiment requires an author credential.');
      const result = catalog.createExperiment(projectId, userId, input, now());
      return { status: result.replayed ? 200 : 201, body: result.experiment };
    }
  }
  return notFound('ROUTE_NOT_FOUND', 'This API route does not exist.');
}
