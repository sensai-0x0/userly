import type { Principal } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import { iso } from '../lib/clock.ts';
import type { Repositories } from '../repositories/ports.ts';

/** Commits a unit of work. Idempotent routes also store their response inside the same transaction. */
export type Commit = <T>(work: (tx: Repositories) => Promise<T>) => Promise<T>;

/** Per-request context passed to services. Reads use `container.store`; writes go through `commit`. */
export interface ActionContext {
  readonly container: Container;
  readonly principal: Principal;
  readonly traceId: string;
  readonly commit: Commit;
}

/** Record an operation on data this service owns. Workflow actions are journalled upstream. */
export function audit(
  tx: Repositories,
  ctx: ActionContext,
  action: string,
  target: { projectId?: string | null; targetId?: string | null } = {},
): Promise<void> {
  const { container } = ctx;
  return tx.audit.append({
    id: container.ids(),
    action,
    actor_id: ctx.principal.id,
    project_id: target.projectId ?? null,
    target_id: target.targetId ?? null,
    timestamp: iso(container.clock),
    trace_id: ctx.traceId,
  });
}
