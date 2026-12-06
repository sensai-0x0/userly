import type { Principal } from '../auth/principal.ts';
import type { Container } from '../container.ts';
import { iso } from '../lib/clock.ts';

/** Per-request context passed to services. */
export interface ActionContext {
  readonly container: Container;
  readonly principal: Principal;
  readonly traceId: string;
}

export function audit(
  ctx: ActionContext,
  action: string,
  target: { projectId?: string | null; targetId?: string | null } = {},
): void {
  const { container } = ctx;
  container.repos.ops.audit({
    id: container.ids(),
    action,
    actor_id: ctx.principal.id,
    project_id: target.projectId ?? null,
    target_id: target.targetId ?? null,
    timestamp: iso(container.clock),
    trace_id: ctx.traceId,
  });
}
