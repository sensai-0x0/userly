// Orchestration port (RF-03). Callers activate a registered capability with a validated activation;
// the implementation behind the port may be the legacy stage executor (this adapter) or the
// deterministic graph (RF-06). The port returns execution state, never domain records.
import { z } from 'zod';
import { activation as activationSchema, type Activation, type ExecutionState } from '../../src/workflow/capability-contracts.ts';
import { lifecycleStage } from '../../src/workflow/lifecycle.ts';
import type { RunRecord } from '../../src/workflow/runs.ts';
import { runResponse } from '../../src/workflow/stage-http-contracts.ts';
import type { Principal } from './../auth.ts';
import type { StageService } from './../stage-service.ts';

export interface OrchestrationRequest {
  readonly activation: Activation;
  readonly capabilityId: string;
  readonly input: unknown;
}

export interface OrchestrationPort {
  activate(request: OrchestrationRequest): Promise<ExecutionState>;
  state(activation: Activation, runId: string): Promise<ExecutionState>;
}

export const legacyGraphVersion = 'legacy-stage-executor';

const documentationInput = z.strictObject({ stage: lifecycleStage, expectedRevision: z.number().int().min(0) });

const statusOf: Record<RunRecord['status'], ExecutionState['status']> = {
  running: 'running', waiting: 'paused', succeeded: 'succeeded', failed: 'failed',
  cancelled: 'cancelled', interrupted: 'failed', superseded: 'cancelled',
};

export function executionStateOf(run: RunRecord, activation: Activation): ExecutionState {
  const status = statusOf[run.status];
  const fallbackError = run.status === 'interrupted' ? { code: 'RUN_INTERRUPTED', message: 'The run was interrupted and can be retried.' } : null;
  const error = run.error ? { code: run.error.code.replace(/[^A-Z0-9_]/g, '_').slice(0, 64) || 'RUN_FAILED', message: run.error.message || 'The run failed.' } : fallbackError;
  return {
    contractVersion: 'capability-1', runId: run.runId, threadId: `${run.projectId}-${run.stage}`, graphVersion: legacyGraphVersion,
    policyVersion: activation.policyVersion, status, currentStep: run.operation, inputRefs: [activation.activationId],
    attempts: run.attempts, checkpointId: null,
    recovery: run.status === 'interrupted' ? 'recoverable' : 'none',
    outcomes: [`run:${run.status}`],
    errors: status === 'failed' ? [error ?? { code: 'RUN_FAILED', message: 'The run failed.' }] : [],
  };
}

export interface LegacyOrchestratorDeps {
  readonly stages: StageService;
  readonly principalOf: (activation: Activation) => Principal;
}

function parseActivation(value: Activation): Activation {
  const parsed = activationSchema.safeParse(value);
  if (!parsed.success) throw new Error('ACTIVATION_INVALID: the activation does not match its contract.');
  return parsed.data;
}

export function createLegacyOrchestrator({ stages, principalOf }: LegacyOrchestratorDeps): OrchestrationPort {
  return {
    async activate({ activation, capabilityId, input }) {
      const valid = parseActivation(activation);
      if (capabilityId !== 'stage.documentation') throw new Error(`CAPABILITY_UNKNOWN: "${capabilityId}" is not registered with the legacy runtime.`);
      const parsed = documentationInput.safeParse(input);
      if (!parsed.success) throw new Error('INPUT_INVALID: documentation activations need a lifecycle stage and expected revision.');
      // The activation ID is the idempotency key: replaying an activation returns the original run.
      const response = await stages.start(principalOf(valid), valid.projectId, parsed.data.stage,
        { key: valid.activationId, expectedRevision: parsed.data.expectedRevision });
      return executionStateOf(runResponse.parse(response).run, valid);
    },
    async state(activation, runId) {
      const valid = parseActivation(activation);
      await stages.project(principalOf(valid), valid.projectId);
      const run = await stages.store.getRun(valid.projectId, runId);
      if (run === null) throw new Error('RUN_NOT_FOUND: no run has this ID in the project.');
      return executionStateOf(run, valid);
    },
  };
}
