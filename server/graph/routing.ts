// Per-run routing between the deterministic graph and the legacy runtime (RF-06). The switch
// applies to new runs only: a run already in the graph stays readable and resumable after the
// graph is switched off. Each activation takes exactly one route, so there are no shadow writes.
import { activation as activationSchema, type Activation, type ExecutionState } from '../../src/workflow/capability-contracts.ts';
import type { Principal } from '../auth.ts';
import { WorkflowError } from '../errors.ts';
import type { OrchestrationPort, OrchestrationRequest } from '../ports/orchestration.ts';
import type { WorkflowRunner } from '../runner.ts';
import type { GraphOrchestrator } from './orchestrator.ts';
import type { HumanDecision } from './parent-graph.ts';

export const legacyRunnerVersion = 'legacy-runner';
const legacyCommandCapability = 'workflow.command';

export interface RoutingDeps {
  readonly graph: GraphOrchestrator;
  readonly legacy: OrchestrationPort;
  readonly runner: WorkflowRunner;
  readonly principalOf: (id: string) => Principal | null;
  /** Read per activation, so switching it changes only runs started afterwards. */
  readonly graphEnabled: () => boolean;
}

export interface RoutingOrchestrator extends OrchestrationPort {
  resume(activation: Activation, runId: string, decision: HumanDecision): Promise<ExecutionState>;
}

function legacyState(activation: Activation, status: ExecutionState['status'], outcomes: string[], errors: ExecutionState['errors'] = []): ExecutionState {
  return {
    contractVersion: 'capability-1', runId: activation.activationId, threadId: 'legacy-' + activation.activationId,
    graphVersion: legacyRunnerVersion, policyVersion: activation.policyVersion, status, currentStep: null,
    inputRefs: [activation.activationId], attempts: 1, checkpointId: null, recovery: 'none', outcomes, errors,
  };
}

/** The pre-graph path: the runner and its gate execute the command directly. */
async function runLegacyCommand(deps: RoutingDeps, activation: Activation, input: unknown): Promise<ExecutionState> {
  const principal = deps.principalOf(activation.actor.id);
  if (!principal) return legacyState(activation, 'failed', [], [{ code: 'POLICY_DENIED', message: 'The actor is not authorised for this project.' }]);
  try {
    const executed = await deps.runner.execute(principal, activation.projectId, input);
    return legacyState(activation, 'succeeded', [`committed:revision:${executed.project.revision}`]);
  } catch (error) {
    if (!(error instanceof WorkflowError)) throw error;
    return error.gate === 'HOLD'
      ? legacyState(activation, 'paused', [`gate:HOLD:${error.code}`])
      : legacyState(activation, 'failed', ['gate:BLOCK'], [{ code: 'GATE_BLOCKED', message: error.message }]);
  }
}

export function createRoutingOrchestrator(deps: RoutingDeps): RoutingOrchestrator {
  return {
    async activate(request: OrchestrationRequest) {
      if (!activationSchema.safeParse(request.activation).success) throw new Error('ACTIVATION_INVALID: the activation does not match its contract.');
      if (!deps.graph.capabilities().includes(request.capabilityId)) return deps.legacy.activate(request);
      if (deps.graphEnabled()) return deps.graph.activate(request);
      // Only the workflow command predates the graph; newer capabilities have no legacy path.
      if (request.capabilityId !== legacyCommandCapability) {
        throw new Error(`GRAPH_DISABLED: "${request.capabilityId}" runs only in the graph, which is switched off.`);
      }
      return runLegacyCommand(deps, request.activation, request.input);
    },
    async state(activation, runId) {
      try {
        return await deps.graph.state(activation, runId);
      } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('RUN_NOT_FOUND')) throw error;
        return deps.legacy.state(activation, runId);
      }
    },
    // Decisions continue runs that are already in the graph, whatever the switch says now.
    resume: (activation, runId, decision) => deps.graph.resume(activation, runId, decision),
  };
}
