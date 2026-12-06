// Bearer authentication against the workflow server's principals (ADR 0004). This service holds
// no credentials of its own: a token is resolved through `GET /api/v1/session`, and the same
// token is forwarded when this service reads or writes workflow-owned records.
//   author   - runs research actions on scoped projects (the only role that creates participant records)
//   reviewer - reads, and reviews workflow artifacts through workflow commands
//   operator - integrations, audit log, metrics, webhook replay, job retry/cancel, participant erasure
import { forbidden, unauthorized } from '../lib/errors.ts';
import type { Role, Session } from '../workflow/gateway.ts';
import type { SessionResolver } from './sessions.ts';

export type { Role };

export interface Principal extends Session {
  /** The caller's bearer token, forwarded to the workflow server. Never log or persist it. */
  readonly token: string;
}

const BEARER = /^Bearer ([A-Za-z0-9._~+/=-]{16,512})$/;

export async function authenticate(header: string | undefined, sessions: SessionResolver): Promise<Principal> {
  const token = BEARER.exec(header ?? '')?.[1];
  if (!token) throw unauthorized();
  const session = await sessions.resolve(token);
  if (!session) throw unauthorized('The bearer token is not recognised.');
  const principal = { id: session.id, role: session.role, projects: session.projects };
  // Non-enumerable, so serialising or logging a principal cannot include the token.
  return Object.freeze(Object.defineProperty(principal, 'token', { value: token, enumerable: false })) as Principal;
}

export function requireRole(principal: Principal, ...allowed: readonly Role[]): void {
  if (!allowed.includes(principal.role)) {
    throw forbidden('ROLE_DENIED', `This action requires the ${allowed.join(' or ')} role.`);
  }
}

/** Scope check for records this service owns (jobs, evidence); workflow records are checked upstream. */
export function canAccessProject(principal: Pick<Session, 'projects'>, projectId: string): boolean {
  return principal.projects === '*' || principal.projects.includes(projectId);
}
