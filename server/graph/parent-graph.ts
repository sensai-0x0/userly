// The deterministic parent graph (RF-06, master prompt "Runtime architecture and authority").
// validate activation -> evaluate policy -> dispatch -> route result -> commit | await decision |
// hold | fail -> publish. Routing is a pure function of validated state; there are no model edges
// and no provider SDKs. The existing runner and G01–G05 gate remain the only commit authority.
import { Annotation, END, interrupt, START, StateGraph, type BaseCheckpointSaver } from '@langchain/langgraph';
import { activation as activationSchema, type Activation, type ExecutionState } from '../../src/workflow/capability-contracts.ts';
import { eventInput } from '../../src/workflow/contracts.ts';
import type { Principal } from '../auth.ts';
import type { EventOutbox } from '../ports/event-outbox.ts';
import type { WorkflowRunner } from '../runner.ts';
import { WorkflowError } from '../errors.ts';

export const graphVersion = 'parent-graph-1';

type ErrorItem = ExecutionState['errors'][number];
type GateSummary = { readonly status: 'PASS' | 'HOLD' | 'BLOCK'; readonly reasons: readonly string[]; readonly stage: string | null };
export type HumanDecision = { readonly approved: boolean; readonly reviewerId: string };
type Decision = 'commit' | 'await_decision' | 'hold' | 'block' | 'deny' | null;

const replace = <T>(fallback: () => T) => Annotation<T>({ reducer: (_current, next) => next, default: fallback });

export const GraphState = Annotation.Root({
  activation: Annotation<Activation>(),
  capabilityId: Annotation<string>(),
  input: Annotation<unknown>(),
  inputDigest: Annotation<string>(),
  gate: replace<GateSummary | null>(() => null),
  decision: replace<Decision>(() => null),
  approval: replace<HumanDecision | null>(() => null),
  committedRevision: replace<number | null>(() => null),
  status: replace<ExecutionState['status']>(() => 'running'),
  recovery: replace<ExecutionState['recovery']>(() => 'none'),
  attempts: replace<number>(() => 0),
  outcomes: replace<string[]>(() => []),
  errors: replace<ErrorItem[]>(() => []),
  path: Annotation<string[]>({ reducer: (current, next) => current.concat(next), default: () => [] }),
});
export type GraphValues = typeof GraphState.State;

export interface ParentGraphDeps {
  readonly runner: WorkflowRunner;
  readonly outbox: EventOutbox;
  readonly principalOf: (id: string) => Principal | null;
  readonly checkpointer: BaseCheckpointSaver;
}

const fail = (code: string, message: string, recovery: ExecutionState['recovery'] = 'none') =>
  ({ status: 'failed' as const, errors: [{ code, message }], recovery });

/** Pure routing: the same validated state always selects the same next step. */
export function routeAfterResult(state: Pick<GraphValues, 'decision'>): 'commit' | 'await_decision' | typeof END {
  if (state.decision === 'commit') return 'commit';
  if (state.decision === 'await_decision') return 'await_decision';
  return END;
}

/** The gate's objection when a non-human actor tries to finalise: a human must decide. */
export const humanApproverRequired = 'HUMAN_APPROVER_REQUIRED';

export function decisionFor(gate: GateSummary, actorKind: Activation['actor']['kind']): Decision {
  // A non-human actor may propose a finalisation, but only an independent human decides. The gate
  // stops at its first failing rule, so the commit step reruns every check as the reviewer.
  const proposal = actorKind !== 'human' && gate.stage === 'finalise';
  const onlyNeedsHuman = gate.status === 'BLOCK' && gate.reasons.length === 1 && gate.reasons[0] === humanApproverRequired;
  if (proposal && onlyNeedsHuman) return 'await_decision';
  if (gate.status === 'BLOCK') return 'block';
  if (gate.status === 'HOLD') return 'hold';
  return proposal ? 'await_decision' : 'commit';
}

/** Graph state for a gate result that does not permit the action. */
function refused(gate: GateSummary, step: string, prior: readonly string[] = []) {
  if (gate.status === 'HOLD') {
    return { path: [step], decision: 'hold' as const, status: 'paused' as const, outcomes: [...prior, `gate:HOLD:${gate.reasons.join(',')}`] };
  }
  return { path: [step], decision: 'block' as const, outcomes: [...prior, 'gate:BLOCK'], ...fail('GATE_BLOCKED', `The gate blocked the action: ${gate.reasons.join(', ')}.`) };
}

const summaryOf = (result: GateSummary): GateSummary => ({ status: result.status, reasons: result.reasons, stage: result.stage });

export function buildParentGraph({ runner, outbox, principalOf, checkpointer }: ParentGraphDeps) {
  const actorOf = (state: GraphValues) => principalOf(state.activation.actor.id);

  return new StateGraph(GraphState)
    .addNode('validate_activation', (state) => {
      const valid = activationSchema.safeParse(state.activation).success && eventInput.safeParse(state.input).success;
      return valid ? { path: ['validate_activation'] } : { path: ['validate_activation'], decision: 'deny' as const, ...fail('INPUT_INVALID', 'The activation or command does not match its contract.') };
    })
    .addNode('evaluate_policy', (state) => {
      const principal = actorOf(state);
      const allowed = principal !== null && (principal.kind ?? 'human') === state.activation.actor.kind
        && (principal.projects === '*' || principal.projects.includes(state.activation.projectId));
      return allowed ? { path: ['evaluate_policy'] } : { path: ['evaluate_policy'], decision: 'deny' as const, ...fail('POLICY_DENIED', 'The actor is not authorised for this project.') };
    })
    .addNode('dispatch', async (state) => {
      const result = await runner.assess(actorOf(state)!, state.activation.projectId, state.input);
      return { path: ['dispatch'], gate: summaryOf(result) };
    })
    .addNode('route_result', (state) => {
      const gate = state.gate!;
      const decision = decisionFor(gate, state.activation.actor.kind);
      if (decision === 'hold' || decision === 'block') return refused(gate, 'route_result');
      if (decision === 'await_decision') {
        return { path: ['route_result'], decision, status: 'awaiting_approval' as const, outcomes: ['proposal:awaiting_decision'] };
      }
      return { path: ['route_result'], decision, outcomes: ['gate:PASS'] };
    })
    .addNode('await_decision', (state) => {
      const decision = interrupt({ kind: 'human_decision', projectId: state.activation.projectId, stage: state.gate?.stage }) as HumanDecision;
      if (!decision.approved) return { path: ['await_decision'], approval: decision, decision: null, status: 'cancelled' as const, outcomes: [...state.outcomes, 'decision:rejected'] };
      return { path: ['await_decision'], approval: decision, status: 'running' as const, outcomes: [...state.outcomes, 'decision:approved'] };
    })
    .addNode('commit', async (state) => {
      const committer = state.approval ? principalOf(state.approval.reviewerId) : actorOf(state);
      if (!committer) return { path: ['commit'], ...fail('POLICY_DENIED', 'The committing principal is no longer authorised.') };
      if (state.approval) {
        // A human decision is not an authorisation: the gate assesses the action again as the reviewer.
        const gate = summaryOf(await runner.assess(committer, state.activation.projectId, state.input));
        if (gate.status !== 'PASS') return { ...refused(gate, 'commit', state.outcomes), gate };
      }
      try {
        const executed = await runner.execute(committer, state.activation.projectId, state.input);
        const outcomes = state.approval && !state.outcomes.includes('gate:PASS') ? [...state.outcomes, 'gate:PASS'] : state.outcomes;
        return { path: ['commit'], attempts: state.attempts + 1, committedRevision: executed.project.revision, status: 'running' as const, outcomes, errors: [], recovery: 'none' as const };
      } catch (error) {
        // A workflow denial is deterministic: record it as the gate outcome, never as retryable.
        if (error instanceof WorkflowError) {
          return { ...refused({ status: error.gate, reasons: [error.code], stage: state.gate?.stage ?? null }, 'commit', state.outcomes), attempts: state.attempts + 1 };
        }
        // Upstream detail may be sensitive; the run records a stable code and stays recoverable.
        return { path: ['commit'], attempts: state.attempts + 1, ...fail('COMMIT_FAILED', 'The commit could not be completed; retry the run.', 'recoverable') };
      }
    })
    .addNode('publish', async (state) => {
      const revision = state.committedRevision!;
      const { activation } = state;
      await outbox.append({
        contractVersion: 'capability-1', eventId: `evt-${activation.activationId}`.slice(0, 63),
        scope: { tenantId: activation.tenantId, projectId: activation.projectId, actorId: activation.actor.id },
        type: 'workflow.committed', typeVersion: 1, changeRef: { entity: 'project', id: activation.projectId, revision },
        causationId: activation.causationId, correlationId: activation.correlationId, committedAt: activation.requestedAt,
        delivery: 'at_least_once', dedupeKey: `workflow.committed:${activation.tenantId}:${activation.projectId}:${revision}`,
      });
      return { path: ['publish'], status: 'succeeded' as const, outcomes: [...state.outcomes, `committed:revision:${revision}`] };
    })
    .addEdge(START, 'validate_activation')
    .addConditionalEdges('validate_activation', (state) => (state.decision === 'deny' ? END : 'evaluate_policy'), ['evaluate_policy', END])
    .addConditionalEdges('evaluate_policy', (state) => (state.decision === 'deny' ? END : 'dispatch'), ['dispatch', END])
    .addEdge('dispatch', 'route_result')
    .addConditionalEdges('route_result', routeAfterResult, ['commit', 'await_decision', END])
    .addConditionalEdges('await_decision', (state) => (state.status === 'cancelled' ? END : 'commit'), ['commit', END])
    .addConditionalEdges('commit', (state) => (state.status === 'running' && state.committedRevision !== null ? 'publish' : END), ['publish', END])
    .addEdge('publish', END)
    .compile({ checkpointer });
}
