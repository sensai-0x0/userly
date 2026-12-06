// Pure execution reducer (base.md §5). Given the current stage execution, an event and the guard
// facts computed by the application, it returns the next execution and the effects to perform —
// or a deterministic rejection. It never performs I/O and never mutates its inputs.
import {
  activeTransitions, primaryTransitions,
  type ExecutionEvent, type ExecutionEventType, type ExecutionState, type StageExecution, type StatusReason,
} from './execution.ts';
import { entersError, exceptionCode, mayRetry, type ExceptionCode } from './exceptions.ts';

export interface Guards {
  readonly prerequisitesMet?: boolean;
  readonly missingPrerequisites?: readonly string[];
  readonly documentValidation?: 'not_validated' | 'passed' | 'failed';
  readonly documentRevision?: number | null;
  readonly staleBecause?: readonly string[];
  readonly failureMessage?: string;
}

export type Effect =
  | { readonly type: 'persistCheckpoint' }
  | { readonly type: 'gatherContext' }
  | { readonly type: 'invokeProvider' }
  | { readonly type: 'validateDocument' }
  | { readonly type: 'abortRun'; readonly runId: string }
  | { readonly type: 'announce'; readonly state: ExecutionState; readonly reason: StatusReason };

export type RejectionCode =
  | 'ILLEGAL_TRANSITION' | 'REVISION_CONFLICT' | 'STALE_RUN' | 'MISSING_CONTEXT' | 'SCHEMA_VALIDATION_FAILED'
  | 'APPROVAL_REQUIRED' | 'RETRY_EXHAUSTED' | 'RUN_REQUIRED' | 'HOLD_IS_NOT_FAILURE';

export type Reduction =
  | { readonly ok: true; readonly next: StageExecution; readonly effects: readonly Effect[] }
  | { readonly ok: false; readonly code: RejectionCode; readonly message: string; readonly missing: readonly string[] };

const reject = (code: RejectionCode, message: string, missing: readonly string[] = []): Reduction =>
  ({ ok: false, code, message, missing });

const runBoundEvents = new Set<ExecutionEventType>([...Object.keys(activeTransitions) as ExecutionEventType[], 'COMPLETE', 'FAIL']);

function primary(state: ExecutionState, event: ExecutionEventType) {
  return primaryTransitions.find((row) => row.from === state && row.event === event);
}

function advance(current: StageExecution, event: ExecutionEvent, changes: Partial<StageExecution>, extra: Effect[] = []): Reduction {
  const next: StageExecution = { ...current, ...changes, revision: current.revision + 1, updatedAt: event.at };
  const announce: Effect[] = next.state !== current.state || next.reason !== current.reason
    ? [{ type: 'announce', state: next.state, reason: next.reason }] : [];
  return { ok: true, next, effects: [...extra, ...announce] };
}

function failureCode(event: ExecutionEvent): ExceptionCode {
  const parsed = exceptionCode.safeParse(event.code);
  return parsed.success ? parsed.data : 'UNEXPECTED_ERROR';
}

function reducePrimary(current: StageExecution, event: ExecutionEvent, guards: Guards): Reduction {
  const row = primary(current.state, event.type)!;
  const base = { state: row.to, reason: row.reason } as const;
  switch (event.type) {
    case 'START': {
      if (guards.prerequisitesMet === false) {
        return reject('MISSING_CONTEXT', 'Finish the prerequisite stages first.', guards.missingPrerequisites ?? []);
      }
      if (!event.runId) return reject('RUN_REQUIRED', 'Starting a stage requires a run ID.');
      return advance(current, event, { ...base, runId: event.runId, attempts: 1, error: null, staleBecause: [] },
        [{ type: 'persistCheckpoint' }, { type: 'gatherContext' }]);
    }
    case 'COMPLETE': {
      if (current.reason === 'AWAITING_APPROVAL') return reject('APPROVAL_REQUIRED', 'This stage is waiting for approval.');
      if (guards.documentValidation !== 'passed') {
        return reject('SCHEMA_VALIDATION_FAILED', 'The document must pass validation before the stage can finish.');
      }
      return advance(current, event, { ...base, runId: null, error: null, documentRevision: guards.documentRevision ?? current.documentRevision },
        [{ type: 'persistCheckpoint' }]);
    }
    case 'FAIL': {
      const code = failureCode(event);
      if (!entersError(code)) return reject('HOLD_IS_NOT_FAILURE', code + ' is a workflow hold or cancellation, not a failure.');
      return advance(current, event, {
        ...base, reason: event.failure ?? 'FAILED',
        error: { code, message: (guards.failureMessage ?? code).slice(0, 500) },
      });
    }
    case 'CANCEL':
      return advance(current, event, { ...base, runId: null, error: null },
        current.runId ? [{ type: 'abortRun', runId: current.runId }] : []);
    case 'RETRY': {
      const code = (current.error?.code ?? 'UNEXPECTED_ERROR') as ExceptionCode;
      const allowed = current.reason === 'INTERRUPTED' ? current.attempts < 3 : mayRetry(code, current.attempts);
      if (!allowed) return reject('RETRY_EXHAUSTED', 'This failure cannot be retried automatically. Reset the stage instead.');
      if (!event.runId) return reject('RUN_REQUIRED', 'Retrying requires a new run ID.');
      return advance(current, event, { ...base, runId: event.runId, attempts: current.attempts + 1, error: null },
        [{ type: 'persistCheckpoint' }, { type: 'gatherContext' }]);
    }
    case 'RESET':
      return advance(current, event, { ...base, runId: null, attempts: 0, error: null });
    case 'REOPEN':
      return advance(current, event, { ...base, runId: null, error: null });
    case 'INVALIDATE':
      return advance(current, event, { ...base, runId: null, staleBecause: [...(guards.staleBecause ?? [])].slice(0, 25) });
    default:
      return reject('ILLEGAL_TRANSITION', event.type + ' is not allowed from ' + current.state + '.');
  }
}

const secondaryEffects: Partial<Record<ExecutionEventType, Effect[]>> = {
  BEGIN_GENERATION: [{ type: 'invokeProvider' }],
  RECEIVE_OUTPUT: [{ type: 'validateDocument' }],
  SAVE_CHECKPOINT: [{ type: 'persistCheckpoint' }],
};

/** Apply one event. Rejections are deterministic and leave `current` untouched. */
export function reduce(current: StageExecution, event: ExecutionEvent, guards: Guards = {}): Reduction {
  if (event.expectedRevision !== current.revision) {
    return reject('REVISION_CONFLICT', 'The stage changed. Reload it and retry with the current revision.');
  }
  if (event.type === 'INITIALISE') {
    return current.revision === 0 && current.state === 'INACTIVE'
      ? { ok: true, next: current, effects: [] }
      : reject('ILLEGAL_TRANSITION', 'The stage is already initialised.');
  }
  const claimsRun = event.type === 'BEGIN_GENERATION' && current.state === 'ACTIVE' && current.runId === null && event.runId !== null;
  if (claimsRun) return advance(current, event, { reason: 'GENERATING', runId: event.runId, attempts: 1 }, [{ type: 'invokeProvider' }]);
  if (runBoundEvents.has(event.type) && current.state === 'ACTIVE' && event.runId !== current.runId) {
    return reject('STALE_RUN', 'This result belongs to a cancelled or superseded run.');
  }
  if (event.type === 'CANCEL' && event.runId !== null && event.runId !== current.runId) {
    return reject('STALE_RUN', 'This cancellation refers to a run that is no longer active.');
  }
  if (primary(current.state, event.type)) return reducePrimary(current, event, guards);
  if (current.state === 'ACTIVE' && Object.hasOwn(activeTransitions, event.type)) {
    const reason = activeTransitions[event.type as keyof typeof activeTransitions];
    return advance(current, event, reason ? { reason } : {}, secondaryEffects[event.type] ?? []);
  }
  return reject('ILLEGAL_TRANSITION', event.type + ' is not allowed from ' + current.state + '.');
}
