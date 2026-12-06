// Bearer-token principals. Only SHA-256 digests of tokens are configured; plaintext tokens never
// reach configuration or logs. A principal is scoped to explicit project IDs or '*'.
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { actorRoles, digest, identifier, type Actor } from '../src/workflow/contracts.ts';
import { block } from './errors.ts';

export const principalConfig = z.strictObject({
  tokenSha256: digest, id: identifier, role: z.enum(actorRoles),
  projects: z.union([z.literal('*'), z.array(identifier).min(1)]),
});
export const principalsConfig = z.array(principalConfig).min(1).superRefine((principals, context) => {
  const tokens = new Set(principals.map((item) => item.tokenSha256));
  if (tokens.size !== principals.length) context.addIssue({ code: 'custom', message: 'Token digests must be unique.' });
});

export type Principal = z.infer<typeof principalConfig>;

export function tokenDigest(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Resolve an Authorization header to a principal, comparing digests in constant time. */
export function authenticate(principals: readonly Principal[], header: string | undefined): Principal | null {
  const match = /^Bearer ([A-Za-z0-9._~+/=-]{16,512})$/.exec(header ?? '');
  if (!match) return null;
  const presented = Buffer.from(tokenDigest(match[1]), 'hex');
  let found: Principal | null = null;
  for (const principal of principals) {
    if (timingSafeEqual(presented, Buffer.from(principal.tokenSha256, 'hex'))) found = principal;
  }
  return found;
}

export function toActor(principal: Principal): Actor {
  return { id: principal.id, role: principal.role };
}

export function requireProjectScope(principal: Principal, projectId: string): void {
  if (principal.projects !== '*' && !principal.projects.includes(projectId)) {
    block('SCOPE_DENIED', 'This credential is not scoped to the project.');
  }
}
