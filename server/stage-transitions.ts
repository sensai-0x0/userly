// Turn reducer outcomes into store writes or typed HTTP errors, and compute invalidation writes.
import type { DocumentRevision } from '../src/workflow/documents.ts';
import { reduce, type Guards, type RejectionCode } from '../src/workflow/execution-reducer.ts';
import type { ExecutionEvent, StageExecution } from '../src/workflow/execution.ts';
import type { LifecycleStage } from '../src/workflow/lifecycle.ts';
import { findStaleStages } from '../src/workflow/staleness.ts';
import { WorkflowError } from './errors.ts';
import { canonical, type StageSnapshot } from './stage-state.ts';
import type { ExecutionWrite } from './stage-store.ts';

const rejectionStatus: Record<RejectionCode, number> = {
  REVISION_CONFLICT: 409, STALE_RUN: 409, MISSING_CONTEXT: 409, APPROVAL_REQUIRED: 409,
  SCHEMA_VALIDATION_FAILED: 422, ILLEGAL_TRANSITION: 422, RETRY_EXHAUSTED: 422, HOLD_IS_NOT_FAILURE: 422, RUN_REQUIRED: 400,
};

export function transitionWrite(current: StageExecution, event: ExecutionEvent, guards: Guards = {}): ExecutionWrite {
  const result = reduce(current, event, guards);
  if (!result.ok) throw new WorkflowError(rejectionStatus[result.code], result.code, result.message, result.missing);
  const { next } = result;
  return {
    expectedRevision: current.revision,
    next,
    record: {
      projectId: current.projectId, stage: current.stage, sequence: next.revision, event: event.type, runId: event.runId,
      from: { state: current.state, reason: current.reason }, to: { state: next.state, reason: next.reason },
      ...(event.code ? { code: event.code } : {}), at: event.at,
    },
  };
}

/** INVALIDATE writes for every FINISHED stage whose recorded inputs are now outdated. */
export function invalidationWrites(
  snapshot: StageSnapshot, at: string,
  overrides: { executions?: ReadonlyMap<LifecycleStage, StageExecution>; documents?: readonly DocumentRevision[]; contextVersions?: ReadonlyMap<string, number> } = {},
): ExecutionWrite[] {
  const executions = new Map(snapshot.executions);
  for (const [stage, execution] of overrides.executions ?? []) executions.set(stage, execution);
  const latest = new Map<LifecycleStage, DocumentRevision>();
  for (const [stage, documents] of snapshot.documents) {
    const document = canonical([...documents, ...(overrides.documents ?? []).filter((item) => item.stage === stage)]);
    if (document) latest.set(stage, document);
  }
  const contextVersions = new Map(overrides.contextVersions ?? []);
  for (const item of snapshot.context) {
    if ((contextVersions.get(item.key) ?? 0) < item.version) contextVersions.set(item.key, item.version);
  }
  const documentRevisions = new Map([...latest.values()].map((document) => [document.kind, document.revision]));
  return findStaleStages({ executions: [...executions.values()], documents: latest, contextVersions, documentRevisions })
    .map(({ stage, because }) => {
      const current = executions.get(stage)!;
      return transitionWrite(current, { type: 'INVALIDATE', runId: null, expectedRevision: current.revision, at }, { staleBecause: because });
    });
}
