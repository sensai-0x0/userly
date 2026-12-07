// Documentation run contract. A run is one bounded attempt to produce or repair a stage document.
import { z } from 'zod';
import { modelRef } from '../llm/ref.ts';
import { inputRevisions } from './documents.ts';
import { runIdSchema } from './execution.ts';
import { lifecycleStage } from './lifecycle.ts';
import { actorSchema } from './contracts.ts';

export const runOperations = ['generate_document', 'regenerate_section'] as const;
export const runStatuses = ['running', 'waiting', 'succeeded', 'failed', 'cancelled', 'interrupted', 'superseded'] as const;

export const runRecord = z.strictObject({
  runId: runIdSchema,
  projectId: z.string(),
  stage: lifecycleStage,
  operation: z.enum(runOperations),
  sectionId: z.string().nullable(),
  status: z.enum(runStatuses),
  attempts: z.number().int().min(1),
  modelCalls: z.number().int().min(0),
  provider: z.string().max(80),
  source: z.enum(['deterministic', 'model']),
  /** The exact catalogue pair this run was allowed to call; null means deterministic templates. */
  model: modelRef.nullable().default(null),
  inputRevisions,
  /** Latest canonical document revision when the run started: the recovery checkpoint. */
  checkpointRevision: z.number().int().min(1).nullable(),
  idempotencyKey: z.string(),
  actor: z.string(),
  actorKind: actorSchema.shape.kind,
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
  error: z.strictObject({ code: z.string(), message: z.string().max(500) }).nullable(),
  /** Steps observed so far, for the activity view. Never contains prompts or model output. */
  steps: z.array(z.strictObject({
    step: z.enum(['checkpoint', 'gather_context', 'generate', 'validate', 'repair', 'persist', 'complete', 'retry_wait']),
    outcome: z.enum(['complete', 'failed', 'skipped']),
    at: z.iso.datetime(),
    durationMs: z.number().int().min(0),
  })).max(60),
});
export type RunRecord = z.infer<typeof runRecord>;
