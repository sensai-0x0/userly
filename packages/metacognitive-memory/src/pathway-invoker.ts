import { z } from 'zod';
import type { PathwayAction, PathwayCandidate, PathwayEvaluation } from './contracts.ts';

export const HumanApprovalSchema = z.object({
  approverId: z.string().min(1),
  approverKind: z.literal('human'),
  approvedAction: z.string().min(1),
  eventId: z.string().min(1),
  approvedAt: z.string().datetime(),
});
export type HumanApproval = z.infer<typeof HumanApprovalSchema>;

export type GateVerdict = 'PASS' | 'HOLD' | 'BLOCK';

export type PathwayHandler<TContext = unknown, TResult = unknown> = (params: {
  evaluation: PathwayEvaluation;
  candidate: PathwayCandidate;
  context: TContext;
}) => Promise<TResult> | TResult;

export type InvocationOutcome<TResult = unknown> =
  | { verdict: 'PASS'; action: PathwayAction; result: TResult }
  | { verdict: 'HOLD'; action: PathwayAction; reason: string; prerequisites: string[] }
  | { verdict: 'BLOCK'; action: PathwayAction; reason: string };

/**
 * Deterministic pathway invoker with PASS / HOLD / BLOCK gating.
 * Actions marked `requiresHumanApproval` return HOLD unless a valid independent
 * human approval record matching the event and action is supplied.
 */
export function createPathwayInvoker<TContext = unknown, TResult = unknown>(
  handlers: Partial<Record<PathwayAction, PathwayHandler<TContext, TResult>>>,
) {
  return {
    async invoke(params: {
      evaluation: PathwayEvaluation;
      action?: PathwayAction;
      context: TContext;
      humanApproval?: HumanApproval | null;
    }): Promise<InvocationOutcome<TResult>> {
      const targetAction = params.action ?? params.evaluation.recommended;
      const candidate = params.evaluation.alternatives.find((a) => a.action === targetAction);

      if (!candidate) {
        return {
          verdict: 'BLOCK',
          action: targetAction,
          reason: `Action '${targetAction}' is not an evaluated alternative for event ${params.evaluation.eventId}.`,
        };
      }

      if (!candidate.invocable) {
        return {
          verdict: 'BLOCK',
          action: targetAction,
          reason: `Action '${targetAction}' is marked non-invocable.`,
        };
      }

      if (candidate.requiresHumanApproval) {
        const parsed = HumanApprovalSchema.safeParse(params.humanApproval);
        if (
          !parsed.success ||
          parsed.data.eventId !== params.evaluation.eventId ||
          parsed.data.approvedAction !== targetAction
        ) {
          return {
            verdict: 'HOLD',
            action: targetAction,
            reason: `Action '${targetAction}' requires independent human approval.`,
            prerequisites: ['human_approval'],
          };
        }
      }

      const handler = handlers[targetAction];
      if (!handler) {
        return {
          verdict: 'BLOCK',
          action: targetAction,
          reason: `No handler registered for pathway action '${targetAction}'.`,
        };
      }

      const result = await handler({
        evaluation: params.evaluation,
        candidate,
        context: params.context,
      });
      return { verdict: 'PASS', action: targetAction, result };
    },
  };
}
