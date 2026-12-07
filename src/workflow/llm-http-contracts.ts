import { z } from 'zod';
import { identifier } from './artifacts.ts';
import { runIdSchema } from './execution.ts';
import { exceptionCode } from './exceptions.ts';
import { lifecycleStage } from './lifecycle.ts';

export const llmEventVersion = 'llm-event-1';
export const readinessResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ready'), model: z.enum(['disabled', 'available']) }),
  z.strictObject({ status: z.literal('unavailable'), model: z.literal('adapter_unavailable') }),
]);
export const gatewayFailureCode = z.enum([
  'BUDGET_EXHAUSTED', 'CONCURRENCY_LIMIT', 'DATA_POLICY_DENIED', 'UNSUPPORTED_CAPABILITY', 'PROVIDER_REJECTED',
]);
export const llmFailureCode = z.union([exceptionCode, gatewayFailureCode]);

const eventEnvelope = z.strictObject({
  schemaVersion: z.literal(llmEventVersion),
  runId: runIdSchema,
  sequence: z.int().positive(),
  at: z.iso.datetime(),
});

function durable<Type extends string, Data extends z.ZodType>(type: Type, data: Data) {
  return eventEnvelope.extend({ type: z.literal(type), durability: z.literal('durable'), data });
}

const validatedDocument = z.strictObject({ stage: lifecycleStage, revision: z.int().positive() });
const usageStatus = z.enum(['reported', 'unknown', 'not_incurred']);
const textDelta = eventEnvelope.extend({
  type: z.literal('text.delta'),
  durability: z.literal('provisional'),
  data: z.strictObject({ taskId: z.uuid(), text: z.string().min(1).max(4_000) }),
});

export const llmEvent = z.discriminatedUnion('type', [
  durable('run.started', z.strictObject({ stage: lifecycleStage })),
  durable('context.prepared', z.strictObject({ referenceCount: z.int().nonnegative() })),
  durable('task.started', z.strictObject({ taskId: z.uuid() })),
  textDelta,
  durable('artifact.created', validatedDocument),
  durable('artifact.updated', validatedDocument),
  durable('evidence.linked', z.strictObject({ referenceCount: z.int().nonnegative() })),
  durable('approval.required', validatedDocument),
  durable('usage.updated', z.strictObject({ taskId: z.uuid(), status: usageStatus })),
  durable('run.completed', validatedDocument),
  durable('run.failed', z.strictObject({ code: llmFailureCode, recoverable: z.boolean() })),
  durable('run.cancelled', z.strictObject({ checkpointRevision: z.int().positive().nullable() })),
]);
export type LlmEvent = z.infer<typeof llmEvent>;
export type DurableLlmEvent = Extract<LlmEvent, { durability: 'durable' }>;

export const lastEventId = z.string().regex(/^(0|[1-9][0-9]*)$/).transform(Number).pipe(z.int().nonnegative());
export const instructionText = z.string().trim().min(1).max(4_000);
export const queueInstructionInput = z.strictObject({ key: identifier, text: instructionText });
export const queuedInstructionResponse = z.strictObject({
  instructionId: z.uuid(), sequence: z.int().positive(),
  status: z.enum(['queued', 'applied', 'discarded']), replayed: z.boolean(),
});

export const llmCapabilities = z.strictObject({
  mode: z.enum(['disabled', 'mock', 'live']),
  streaming: z.boolean(),
  queuedInstructions: z.boolean(),
});
export const llmUsage = z.strictObject({
  windowStart: z.iso.datetime(),
  windowEnd: z.iso.datetime(),
  billedUsdMicros: z.int().nonnegative(),
  reservedUsdMicros: z.int().nonnegative(),
  unknownAttempts: z.int().nonnegative(),
});
export const llmDiagnostics = z.strictObject({
  schemaVersion: z.literal(llmEventVersion), readiness: readinessResponse,
  statusPath: z.literal('/api/v1/health/ready'),
});
export const llmAttemptTrace = z.strictObject({
  taskId: z.uuid(), attemptId: z.uuid(), traceId: z.uuid().nullable(),
  status: z.enum(['reserved', 'succeeded', 'failed', 'cancelled']),
  durationMs: z.int().nonnegative().nullable(),
  usageStatus: usageStatus.nullable(), failure: llmFailureCode.nullable(),
});
export type LlmAttemptTrace = z.infer<typeof llmAttemptTrace>;
export const llmRunTrace = z.strictObject({ runId: runIdSchema, attempts: z.array(llmAttemptTrace).max(100) });
export const llmOperationalMetrics = llmUsage.extend({
  attempts: z.strictObject({
    reserved: z.int().nonnegative(), succeeded: z.int().nonnegative(),
    failed: z.int().nonnegative(), cancelled: z.int().nonnegative(),
  }),
  latency: z.strictObject({ count: z.int().nonnegative(), totalMs: z.int().nonnegative(), maxMs: z.int().nonnegative() }),
  failures: z.array(z.strictObject({ code: llmFailureCode, count: z.int().positive() })),
});

export function llmHttpContract() {
  const routes = {
    'GET /projects/:id/runs/:runId/events': 'Read the authorised run event stream with Last-Event-ID replay.',
    'POST /projects/:id/runs/:runId/instructions': 'Queue one instruction for an authorised run and key.',
    'GET /projects/:id/llm/capabilities': 'Read safe capability flags for a scoped project.',
    'GET /projects/:id/llm/usage': 'Read usage totals for a scoped project.',
  };
  return {
    version: llmEventVersion,
    routes: {
      ...routes,
      'GET /projects/:id/llm/diagnostics': 'Read metadata-only readiness as a scoped operator.',
      'GET /projects/:id/llm/metrics': 'Read usage, latency and outcomes as a scoped operator.',
      'GET /projects/:id/runs/:runId/trace': 'Read scoped task and attempt correlation metadata as an operator.',
    },
    plannedRoutes: routes, // Compatibility with the Phase 02 export. Use routes for active operations.
    existingRoutes: {
      start: 'POST /projects/:id/stages/:stage/start',
      status: 'GET /projects/:id/runs/:runId',
      cancel: 'POST /projects/:id/stages/:stage/cancel',
      resume: 'POST /projects/:id/stages/:stage/retry',
      refine: 'POST /projects/:id/stages/:stage/sections/:section/regenerate',
      approve: 'POST /projects/:id/stages/:stage/approve',
    },
    schemas: {
      event: z.toJSONSchema(llmEvent),
      instruction: z.toJSONSchema(queueInstructionInput),
      queuedInstruction: z.toJSONSchema(queuedInstructionResponse),
      capabilities: z.toJSONSchema(llmCapabilities),
      usage: z.toJSONSchema(llmUsage),
      diagnostics: z.toJSONSchema(llmDiagnostics),
      runTrace: z.toJSONSchema(llmRunTrace),
      metrics: z.toJSONSchema(llmOperationalMetrics),
    },
  };
}
