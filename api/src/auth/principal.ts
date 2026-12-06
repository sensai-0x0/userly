// Bearer JWT authentication (HS256) and role/project authorisation.
// Claims: sub (principal id), role, projects ('*' or list of project ids), iss, aud, exp.
//   author   - runs research operations on scoped projects
//   reviewer - reads, and approves/rejects findings (must differ from the finding's author)
//   operator - integrations, audit log, metrics, webhook replay, job retry/cancel
import { verify } from 'hono/jwt';
import { z } from 'zod';
import { forbidden, unauthorized } from '../lib/errors.ts';
import type { ProjectRecord } from '../repositories/projects.ts';

export const roles = ['author', 'reviewer', 'operator'] as const;
export type Role = (typeof roles)[number];

const claimsSchema = z.object({
  sub: z.string().min(1).max(128),
  role: z.enum(roles),
  projects: z.union([z.literal('*'), z.array(z.uuid()).max(1000)]),
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
});

export interface Principal {
  readonly id: string;
  readonly role: Role;
  readonly projects: '*' | readonly string[];
}

export interface JwtSettings {
  readonly secret: string;
  readonly issuer: string;
  readonly audience: string;
}

export async function authenticate(header: string | undefined, settings: JwtSettings): Promise<Principal> {
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header ?? '');
  if (!match?.[1]) throw unauthorized();
  let payload: unknown;
  try {
    payload = await verify(match[1], settings.secret, 'HS256');
  } catch {
    throw unauthorized('The bearer token is invalid or expired.');
  }
  const claims = claimsSchema.safeParse(payload);
  if (!claims.success) throw unauthorized('The bearer token is missing required claims.');
  const audiences = Array.isArray(claims.data.aud) ? claims.data.aud : [claims.data.aud];
  if (claims.data.iss !== settings.issuer || !audiences.includes(settings.audience)) {
    throw unauthorized('The bearer token was not issued for this API.');
  }
  return Object.freeze({ id: claims.data.sub, role: claims.data.role, projects: claims.data.projects });
}

export function requireRole(principal: Principal, ...allowed: readonly Role[]): void {
  if (!allowed.includes(principal.role)) {
    throw forbidden('ROLE_DENIED', `This action requires the ${allowed.join(' or ')} role.`);
  }
}

export function canAccessProject(principal: Principal, project: Pick<ProjectRecord, 'id' | 'owner_id'>): boolean {
  return principal.projects === '*' || principal.projects.includes(project.id) || project.owner_id === principal.id;
}
