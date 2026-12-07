// HTTP contracts for the stage documentation API (base.md §14). Every mutation carries an
// idempotency key or an expected revision; every response is validated by the client.
import { z } from 'zod';
import { modelRef, modelSelection } from '../llm/ref.ts';
import { contextInput, contextItem } from './context.ts';
import { documentRevision, stageReadiness } from './documents.ts';
import { executionRecord, stageExecution } from './execution.ts';
import { exceptionCode } from './exceptions.ts';
import { modelDocumentOutput } from './instructions.ts';
import { lifecycleStage, lifecycleStages } from './lifecycle.ts';
import { gateIds, phaseId } from './machine.ts';
import { runRecord } from './runs.ts';

const key = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);
const revision = z.number().int().min(0);
const documentRev = z.number().int().min(1);

export const stageCommandInput = z.strictObject({ key, expectedRevision: revision });
/** Omitted model = deployment default; null = deterministic templates; a pair = that exact model. */
export const startRunInput = stageCommandInput.extend({ model: modelSelection.optional() });
export const provideInputInput = stageCommandInput.extend({ answers: z.array(contextInput).min(1).max(10) });
export const editSectionInput = z.strictObject({ expectedDocumentRevision: documentRev, body: z.string().max(12_000) });
export const regenerateSectionInput = z.strictObject({ key, expectedDocumentRevision: documentRev, model: modelSelection.optional() });
export const enhancementInput = z.strictObject({ documentRevision: documentRev });
export const enhancementOutput = z.strictObject({ sections: modelDocumentOutput.shape.sections });
export const enhancementResponse = enhancementOutput.extend({ documentRevision: documentRev });
export type EnhancementResponse = z.infer<typeof enhancementResponse>;
export const resolveConflictInput = z.strictObject({ keepRevision: documentRev });
export const contextUpdateInput = z.strictObject({ items: z.array(contextInput).min(1).max(20) });
export const approvalInput = z.strictObject({ documentRevision: documentRev });

export const question = z.strictObject({ key: z.string(), prompt: z.string(), required: z.boolean() });

export const stageView = z.strictObject({
  stage: lifecycleStage,
  label: z.string(),
  summary: z.string(),
  phases: z.array(phaseId),
  gates: z.array(z.enum(gateIds)),
  execution: stageExecution,
  readiness: stageReadiness,
  prerequisites: z.strictObject({ met: z.boolean(), missing: z.array(lifecycleStage) }),
  collaborator: z.strictObject({
    role: z.string(), objective: z.string(), interactionStyle: z.string(), expectedArtifacts: z.array(z.string()),
  }),
  document: z.strictObject({
    kind: z.string(), title: z.string(), revision: documentRev, validation: z.enum(['passed', 'failed']),
    reason: z.string(), createdAt: z.iso.datetime(), hasConflict: z.boolean(),
  }).nullable(),
  questions: z.array(question),
  generation: z.strictObject({ provider: z.string(), source: z.enum(['deterministic', 'model']), model: modelRef.nullable() }),
});
export type StageView = z.infer<typeof stageView>;

export const workspaceResponse = z.strictObject({
  projectId: key,
  stages: z.array(stageView).length(lifecycleStages.length),
  contextVersion: z.number().int().min(0),
});
export type WorkspaceResponse = z.infer<typeof workspaceResponse>;

export const runResponse = z.strictObject({ run: runRecord, stage: stageView, replayed: z.boolean().optional() });
export const stageActionResponse = z.strictObject({ stage: stageView, replayed: z.boolean() });
export const documentResponse = z.strictObject({
  title: z.string(),
  document: documentRevision,
  history: z.array(z.strictObject({
    revision: documentRev, reason: z.string(), author: z.string(), createdAt: z.iso.datetime(),
    validation: z.enum(['passed', 'failed']),
  })),
});
export type DocumentResponse = z.infer<typeof documentResponse>;
export const contextResponse = z.strictObject({ items: z.array(contextItem), version: z.number().int().min(0) });
export const activityResponse = z.strictObject({ items: z.array(executionRecord), runs: z.array(runRecord) });
export const stageError = z.strictObject({
  code: z.union([exceptionCode, z.string()]), message: z.string(), missing: z.array(z.string()),
});

export function stageHttpContract() {
  return {
    requests: {
      start: z.toJSONSchema(startRunInput), input: z.toJSONSchema(provideInputInput),
      stageCommand: z.toJSONSchema(stageCommandInput), editSection: z.toJSONSchema(editSectionInput),
      regenerateSection: z.toJSONSchema(regenerateSectionInput), enhance: z.toJSONSchema(enhancementInput), resolveConflict: z.toJSONSchema(resolveConflictInput),
      context: z.toJSONSchema(contextUpdateInput), approval: z.toJSONSchema(approvalInput),
    },
    responses: {
      workspace: z.toJSONSchema(workspaceResponse), stage: z.toJSONSchema(stageActionResponse),
      run: z.toJSONSchema(runResponse), enhancement: z.toJSONSchema(enhancementResponse), document: z.toJSONSchema(documentResponse),
      context: z.toJSONSchema(contextResponse), activity: z.toJSONSchema(activityResponse),
      error: z.toJSONSchema(stageError),
    },
    routes: {
      'GET /projects/:id/workspace': 'Stage views for all six lifecycle stages; no model call.',
      'GET /projects/:id/stages/:stage': 'One stage view; no model call.',
      'POST /projects/:id/stages/:stage/start': 'Start a documentation run (202).',
      'POST /projects/:id/stages/:stage/input': 'Provide decision-critical answers.',
      'POST /projects/:id/stages/:stage/cancel': 'Cancel the active run; keeps the last checkpoint.',
      'POST /projects/:id/stages/:stage/retry': 'Retry a recoverable failure within its attempt budget.',
      'POST /projects/:id/stages/:stage/reset': 'Return an ERROR stage to INACTIVE.',
      'POST /projects/:id/stages/:stage/reopen': 'Reopen a FINISHED stage for revision.',
      'POST /projects/:id/stages/:stage/complete': 'Finish a reopened stage once its edited document validates.',
      'POST /projects/:id/stages/:stage/approve': 'Reviewer approval of a document revision (research readiness only).',
      'GET /projects/:id/stages/:stage/document': 'Latest document revision with history.',
      'GET /projects/:id/stages/:stage/document/:revision': 'A specific document revision.',
      'GET /projects/:id/stages/:stage/export': 'Markdown export of the latest revision.',
      'PUT /projects/:id/stages/:stage/sections/:section': 'Edit one section (revision-checked).',
      'POST /projects/:id/stages/:stage/sections/:section/regenerate': 'Regenerate one section.',
      'POST /projects/:id/stages/:stage/enhancement': 'Preview a revision with the configured local model. No document or stage changes.',
      'POST /projects/:id/stages/:stage/conflicts/resolve': 'Keep one of two conflicting revisions.',
      'GET /projects/:id/runs/:runId': 'Run status and observed steps.',
      'GET /projects/:id/context': 'Authoritative project context with provenance.',
      'POST /projects/:id/context': 'Update user facts; stale dependants are marked, never regenerated.',
      'GET /projects/:id/activity': 'Execution history and runs.',
    },
  };
}
