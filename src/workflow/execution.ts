// Execution-state contract (base.md §5). Every lifecycle stage instance has exactly four primary
// states. A typed status reason refines them without multiplying states by stage.
import { z } from 'zod';
import { lifecycleStage } from './lifecycle.ts';

export const executionStates = ['INACTIVE', 'ACTIVE', 'FINISHED', 'ERROR'] as const;
export const executionState = z.enum(executionStates);
export type ExecutionState = z.infer<typeof executionState>;

export const statusReasons = [
  'NOT_STARTED', 'MISSING_PREREQUISITES', 'QUEUED', 'GATHERING_CONTEXT', 'AWAITING_INPUT', 'GENERATING',
  'VALIDATING', 'AWAITING_REVIEW', 'AWAITING_APPROVAL', 'VALIDATED', 'STALE', 'CANCELLED', 'FAILED', 'INTERRUPTED',
] as const;
export const statusReason = z.enum(statusReasons);
export type StatusReason = z.infer<typeof statusReason>;

/** Which reasons may accompany each primary state. */
export const legalReasons = {
  INACTIVE: ['NOT_STARTED', 'MISSING_PREREQUISITES', 'STALE', 'CANCELLED'],
  ACTIVE: ['QUEUED', 'GATHERING_CONTEXT', 'AWAITING_INPUT', 'GENERATING', 'VALIDATING', 'AWAITING_REVIEW', 'AWAITING_APPROVAL'],
  FINISHED: ['VALIDATED'],
  ERROR: ['FAILED', 'INTERRUPTED'],
} as const satisfies Record<ExecutionState, readonly StatusReason[]>;

export function isLegal(state: ExecutionState, reason: StatusReason): boolean {
  return (legalReasons[state] as readonly StatusReason[]).includes(reason);
}

export const executionEvents = [
  'INITIALISE', 'START', 'AWAIT_INPUT', 'RECEIVE_INPUT', 'BEGIN_GENERATION', 'RECEIVE_OUTPUT', 'VALIDATE_OUTPUT',
  'SAVE_CHECKPOINT', 'REQUEST_REVIEW', 'REQUEST_APPROVAL', 'RECORD_APPROVAL', 'COMPLETE', 'FAIL', 'RETRY', 'CANCEL',
  'RESET', 'REOPEN', 'INVALIDATE',
] as const;
export const executionEventType = z.enum(executionEvents);
export type ExecutionEventType = z.infer<typeof executionEventType>;

/** Primary transitions: the only events that change the primary state (base.md §5 table). */
export const primaryTransitions = [
  { from: 'INACTIVE', event: 'START', to: 'ACTIVE', reason: 'QUEUED', guard: 'prerequisites satisfied' },
  { from: 'ACTIVE', event: 'COMPLETE', to: 'FINISHED', reason: 'VALIDATED', guard: 'document validation passed' },
  { from: 'ACTIVE', event: 'FAIL', to: 'ERROR', reason: 'FAILED', guard: 'execution failure (or INTERRUPTED)' },
  { from: 'ACTIVE', event: 'CANCEL', to: 'INACTIVE', reason: 'CANCELLED', guard: 'none' },
  { from: 'ERROR', event: 'RETRY', to: 'ACTIVE', reason: 'QUEUED', guard: 'recoverable and within attempt budget' },
  { from: 'ERROR', event: 'RESET', to: 'INACTIVE', reason: 'NOT_STARTED', guard: 'none' },
  { from: 'FINISHED', event: 'REOPEN', to: 'ACTIVE', reason: 'AWAITING_INPUT', guard: 'none' },
  { from: 'FINISHED', event: 'INVALIDATE', to: 'INACTIVE', reason: 'STALE', guard: 'a recorded input changed' },
] as const satisfies readonly {
  from: ExecutionState; event: ExecutionEventType; to: ExecutionState; reason: StatusReason; guard: string;
}[];

/** Secondary transitions refine the ACTIVE reason without changing the primary state. */
export const activeTransitions = {
  AWAIT_INPUT: 'AWAITING_INPUT',
  RECEIVE_INPUT: 'GATHERING_CONTEXT',
  BEGIN_GENERATION: 'GENERATING',
  RECEIVE_OUTPUT: 'VALIDATING',
  VALIDATE_OUTPUT: 'VALIDATING',
  SAVE_CHECKPOINT: null,
  REQUEST_REVIEW: 'AWAITING_REVIEW',
  REQUEST_APPROVAL: 'AWAITING_APPROVAL',
  RECORD_APPROVAL: 'VALIDATING',
} as const satisfies Partial<Record<ExecutionEventType, StatusReason | null>>;

const timestamp = z.iso.datetime();
const runId = z.string().regex(/^run_[a-z0-9-]{8,64}$/);
export const runIdSchema = runId;

export const executionEvent = z.strictObject({
  type: executionEventType,
  runId: runId.nullable(),
  expectedRevision: z.number().int().min(0),
  at: timestamp,
  /** Machine-readable exception code for FAIL, from exceptions.ts. */
  code: z.string().regex(/^[A-Z_]{3,40}$/).optional(),
  /** FAIL only: INTERRUPTED distinguishes a lost process from a failed operation. */
  failure: z.enum(['FAILED', 'INTERRUPTED']).optional(),
});
export type ExecutionEvent = z.infer<typeof executionEvent>;

export const stageExecution = z.strictObject({
  projectId: z.string().min(1).max(63),
  stage: lifecycleStage,
  state: executionState,
  reason: statusReason,
  revision: z.number().int().min(0),
  runId: runId.nullable(),
  attempts: z.number().int().min(0),
  documentRevision: z.number().int().min(1).nullable(),
  error: z.strictObject({ code: z.string(), message: z.string().max(500) }).nullable(),
  staleBecause: z.array(z.string().max(200)).max(25),
  updatedAt: timestamp,
}).refine((value) => isLegal(value.state, value.reason), { message: 'Reason is not legal for state', path: ['reason'] });
export type StageExecution = z.infer<typeof stageExecution>;

export const executionRecord = z.strictObject({
  projectId: z.string(), stage: lifecycleStage, sequence: z.number().int().min(1),
  event: executionEventType, runId: runId.nullable(),
  from: z.strictObject({ state: executionState, reason: statusReason }),
  to: z.strictObject({ state: executionState, reason: statusReason }),
  code: z.string().optional(), at: timestamp,
});
export type ExecutionRecord = z.infer<typeof executionRecord>;

export function initialExecution(projectId: string, stage: z.infer<typeof lifecycleStage>, at: string): StageExecution {
  return {
    projectId, stage, state: 'INACTIVE', reason: 'NOT_STARTED', revision: 0, runId: null, attempts: 0,
    documentRevision: null, error: null, staleBecause: [], updatedAt: at,
  };
}
