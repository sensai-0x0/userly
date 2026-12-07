// Graph orchestrator (RF-06): the deterministic parent graph behind the orchestration port.
// Thread ID derives from the activation ID, so replaying an activation never starts a second run.
// LangChain's environment-driven auto-tracing is suppressed per call by a silent tracer: trace
// export goes only through the approved, metadata-only exporter (RD-04).
import { createHash } from 'node:crypto';
import { LangChainTracer } from '@langchain/core/tracers/tracer_langchain';
import { Command } from '@langchain/langgraph';
import { activation as activationSchema, type Activation, type ExecutionState } from '../../src/workflow/capability-contracts.ts';
import type { OrchestrationPort, OrchestrationRequest } from '../ports/orchestration.ts';
import { CapabilityRegistry } from './capabilities.ts';
import { workflowCommandCapability } from './capability-workflow.ts';
import { buildParentGraph, graphVersion, type GraphValues, type HumanDecision, type ParentGraphDeps } from './parent-graph.ts';


/**
 * LangChain adds an environment-driven LangSmith tracer only when no tracer is present. A real
 * LangChainTracer bound to a client whose every method is a no-op occupies that slot and is
 * inherited by every node run, so the graph cannot transmit run data whatever the environment
 * says, and the process environment is never modified. Approved export uses server/llm/tracing.ts.
 */
const inertClient = new Proxy({}, { get: () => async () => undefined });
const silentTracer = () => new LangChainTracer({ client: inertClient as never, projectName: 'userly-graph-local' });


export interface GraphOrchestrator extends OrchestrationPort {
  resume(activation: Activation, runId: string, decision: HumanDecision): Promise<ExecutionState>;
  cancel(activation: Activation, runId: string): Promise<ExecutionState>;
  retry(activation: Activation, runId: string): Promise<ExecutionState>;
  path(activation: Activation, runId: string): Promise<string[]>;
  /** Capability IDs this graph serves. */
  capabilities(): string[];
}

export interface GraphOrchestratorDeps extends ParentGraphDeps {
  /** Registered capabilities; defaults to the workflow command capability only. */
  readonly capabilities?: CapabilityRegistry;
}

const digestOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function valid(activation: Activation): Activation {
  const parsed = activationSchema.safeParse(activation);
  if (!parsed.success) throw new Error('ACTIVATION_INVALID: the activation does not match its contract.');
  return parsed.data;
}

export function createGraphOrchestrator(deps: GraphOrchestratorDeps): GraphOrchestrator {
  const capabilities = deps.capabilities ?? new CapabilityRegistry([workflowCommandCapability(deps.runner)]);
  const graph = buildParentGraph({ ...deps, capabilities });
  const configFor = (runId: string) => ({ configurable: { thread_id: 'graph-' + runId }, callbacks: [silentTracer()] });

  async function snapshot(activation: Activation, runId: string) {
    const current = await graph.getState(configFor(runId));
    const values = current.values as Partial<GraphValues>;
    if (!values.activation) throw new Error('RUN_NOT_FOUND: no graph run has this ID.');
    if (values.activation.projectId !== activation.projectId || values.activation.tenantId !== activation.tenantId) {
      throw new Error('RUN_NOT_FOUND: no graph run has this ID in this scope.');
    }
    return { current, values: values as GraphValues };
  }

  async function state(activation: Activation, runId: string): Promise<ExecutionState> {
    const { current, values } = await snapshot(valid(activation), runId);
    const paused = current.tasks.some((task) => task.interrupts.length > 0);
    return {
      contractVersion: 'capability-1', runId, threadId: 'graph-' + runId, graphVersion, policyVersion: values.activation.policyVersion,
      status: paused ? 'awaiting_approval' : values.status, currentStep: current.next[0] ?? values.path.at(-1) ?? null,
      inputRefs: [values.activation.activationId], attempts: Math.max(values.attempts, 1),
      checkpointId: (current.config.configurable?.checkpoint_id as string | undefined) ?? null,
      recovery: values.recovery, outcomes: values.outcomes, errors: values.errors,
    };
  }

  return {
    async activate({ activation, capabilityId, input }: OrchestrationRequest) {
      const checked = valid(activation);
      if (capabilities.get(capabilityId) === null) {
        throw new Error(`CAPABILITY_UNKNOWN: "${capabilityId}" is not registered with the graph runtime.`);
      }
      const runId = checked.activationId;
      const inputDigest = digestOf({ capabilityId, input });
      const existing = (await graph.getState(configFor(runId))).values as Partial<GraphValues>;
      if (existing.activation) {
        if (existing.inputDigest !== inputDigest) throw new Error('ACTIVATION_CONFLICT: this activation ID was used with different input.');
        return state(checked, runId);
      }
      await graph.invoke({ activation: checked, capabilityId, input, inputDigest }, configFor(runId));
      return state(checked, runId);
    },
    state,
    async resume(activation, runId, decision) {
      const checked = valid(activation);
      const { current, values } = await snapshot(checked, runId);
      if (!current.tasks.some((task) => task.interrupts.length > 0)) throw new Error('RUN_NOT_PAUSED: the run is not waiting for a decision.');
      const reviewer = deps.principalOf(decision.reviewerId);
      const independent = reviewer !== null && (reviewer.kind ?? 'human') === 'human' && reviewer.role === 'reviewer'
        && reviewer.id !== values.activation.actor.id && (reviewer.projects === '*' || reviewer.projects.includes(checked.projectId));
      if (!independent) throw new Error('HUMAN_REVIEWER_REQUIRED: an independent, scoped human reviewer must decide.');
      await graph.invoke(new Command({ resume: decision }), configFor(runId));
      return state(checked, runId);
    },
    async cancel(activation, runId) {
      const checked = valid(activation);
      const { current, values } = await snapshot(checked, runId);
      if (!current.tasks.some((task) => task.interrupts.length > 0)) throw new Error('RUN_NOT_PAUSED: only a waiting run can be cancelled.');
      await graph.updateState(configFor(runId), { status: 'cancelled', outcomes: [...values.outcomes, 'cancelled'], path: ['cancelled'] }, 'await_decision');
      return state(checked, runId);
    },
    async retry(activation, runId) {
      const checked = valid(activation);
      const { values } = await snapshot(checked, runId);
      if (values.status !== 'failed' || values.recovery !== 'recoverable') throw new Error('RUN_NOT_RECOVERABLE: only a recoverable failure can be retried.');
      // Re-enter just before the failed step: a failed assessment re-runs dispatch; a failed commit
      // re-runs commit (idempotent by key in the runner journal and the change-set store).
      const resumeAfter = values.errors[0]?.code === 'ASSESS_FAILED' ? 'evaluate_policy' : 'route_result';
      await graph.updateState(configFor(runId), { status: 'running', errors: [], recovery: 'none' }, resumeAfter);
      await graph.invoke(null, configFor(runId));
      return state(checked, runId);
    },
    capabilities: () => capabilities.ids(),
    async path(activation, runId) {
      return (await snapshot(valid(activation), runId)).values.path;
    },
  };
}
