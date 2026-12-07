import {
  type ExecutionPhase,
  type MetacognitiveState,
  MetacognitiveStateSchema,
  SCHEMA_VERSION,
  type StateCommand,
  StateCommandSchema,
} from './contracts.ts';

export const LEGAL_PHASE_TRANSITIONS: Record<ExecutionPhase, readonly ExecutionPhase[]> = {
  idle: ['monitoring', 'halted'],
  monitoring: ['evaluating', 'escalated', 'halted'],
  evaluating: ['monitoring', 'pivoting', 'escalated', 'halted'],
  pivoting: ['monitoring', 'escalated', 'halted'],
  escalated: ['monitoring', 'halted'],
  halted: ['idle'],
};

export type ReduceResult =
  | { ok: true; replayed: boolean; state: MetacognitiveState }
  | {
      ok: false;
      code: 'REVISION_CONFLICT' | 'ILLEGAL_TRANSITION' | 'INVALID_COMMAND';
      message: string;
    };

export function createInitialState(params: {
  scope: string;
  sessionId: string;
  epochId: string;
}): MetacognitiveState {
  return MetacognitiveStateSchema.parse({
    schemaVersion: SCHEMA_VERSION,
    scope: params.scope,
    sessionId: params.sessionId,
    epochId: params.epochId,
    revision: 0,
    phase: 'idle',
    activePathway: 'continue',
    sunkCostSteps: 0,
    consecutiveFailures: 0,
    pivotCount: 0,
    appliedKeys: [],
    audit: [],
  });
}

export function reduceMetacognitiveState(
  current: MetacognitiveState,
  rawCommand: StateCommand,
): ReduceResult {
  const parsed = StateCommandSchema.safeParse(rawCommand);
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_COMMAND', message: parsed.error.message };
  }
  const cmd = parsed.data;

  if (current.appliedKeys.includes(cmd.idempotencyKey)) {
    return { ok: true, replayed: true, state: current };
  }

  if (cmd.expectedRevision !== current.revision) {
    return {
      ok: false,
      code: 'REVISION_CONFLICT',
      message: `Expected revision ${cmd.expectedRevision}, actual revision ${current.revision}`,
    };
  }

  const allowed = LEGAL_PHASE_TRANSITIONS[current.phase];
  if (cmd.targetPhase !== current.phase && !allowed.includes(cmd.targetPhase)) {
    return {
      ok: false,
      code: 'ILLEGAL_TRANSITION',
      message: `Transition ${current.phase} -> ${cmd.targetPhase} is not permitted`,
    };
  }

  const isPivot = cmd.action === 'pivot' || cmd.action === 'rollback';
  const nextRevision = current.revision + 1;

  const nextState: MetacognitiveState = MetacognitiveStateSchema.parse({
    ...current,
    revision: nextRevision,
    phase: cmd.targetPhase,
    activePathway: cmd.action,
    sunkCostSteps: isPivot ? 0 : current.sunkCostSteps + 1,
    consecutiveFailures: isPivot
      ? 0
      : cmd.failureObserved
        ? current.consecutiveFailures + 1
        : 0,
    pivotCount: isPivot ? current.pivotCount + 1 : current.pivotCount,
    appliedKeys: [...current.appliedKeys, cmd.idempotencyKey],
    audit: [
      ...current.audit,
      {
        revision: nextRevision,
        idempotencyKey: cmd.idempotencyKey,
        fromPhase: current.phase,
        toPhase: cmd.targetPhase,
        action: cmd.action,
        eventId: cmd.eventId,
        reason: cmd.reason,
        at: cmd.at,
      },
    ],
  });

  return { ok: true, replayed: false, state: nextState };
}
