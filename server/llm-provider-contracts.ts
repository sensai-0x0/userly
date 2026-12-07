import { z } from 'zod';
import { runIdSchema } from '../src/workflow/execution.ts';
import { llmFailureCode } from '../src/workflow/llm-http-contracts.ts';
import { evidenceReference, invocationTask, invocationUsage, modelProfile, type ModelProfile } from './llm-domain.ts';

export const llmProviderVersion = 'llm-provider-1';

export const providerRequest = z.strictObject({
  version: z.literal(llmProviderVersion),
  task: invocationTask,
  attemptId: z.uuid(),
  traceId: z.uuid(),
  system: z.string().min(1).max(20_000),
  input: z.string().min(1).max(120_000),
  dataClass: z.enum(['synthetic', 'approved_summary']),
  maxOutputTokens: z.int().positive(),
  output: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('json'), schema: z.record(z.string(), z.json()) }),
    z.strictObject({ kind: z.literal('text') }),
  ]),
});
export type ProviderRequest = z.infer<typeof providerRequest>;

const receipt = z.strictObject({
  version: z.literal(llmProviderVersion),
  runId: z.union([runIdSchema, z.uuid()]),
  taskId: z.uuid(),
  attemptId: z.uuid(),
  traceId: z.uuid(),
  provider: modelProfile.shape.provider,
  model: modelProfile.shape.model,
  usage: invocationUsage,
});

export const providerResult = z.discriminatedUnion('status', [
  receipt.extend({
    status: z.literal('succeeded'),
    finishReason: z.literal('stop'),
    evidence: z.array(evidenceReference).max(100),
    output: z.json(),
  }),
  receipt.extend({
    status: z.literal('failed'),
    finishReason: z.enum(['error', 'length', 'refusal', 'cancelled']),
    code: llmFailureCode,
    retryAfterMs: z.int().nonnegative().optional(),
    upstreamStatus: z.int().min(400).max(599).optional(),
    upstreamProblem: z.enum(['billing', 'api_version', 'model', 'workspace', 'schema', 'invalid_request', 'authentication']).optional(),
  }),
]);
export type ProviderResult = z.infer<typeof providerResult>;

export type ModelDelta = (text: string) => void;

/** A single upstream attempt. The gateway owns routing, admission, timing and accounting. */
export interface ModelAdapter {
  readonly provider: ModelProfile['provider'];
  /** How the request reaches the provider; reported in telemetry. Defaults to direct. */
  readonly transport?: 'direct' | 'bifrost' | 'mock';
  invoke(request: ProviderRequest, profile: ModelProfile, signal: AbortSignal, onDelta?: ModelDelta): Promise<ProviderResult>;
}

export type InvocationUsage = z.infer<typeof invocationUsage>;
export type ProviderFailure = Extract<ProviderResult, { status: 'failed' }>;

export function priceUsage(profile: ModelProfile, inputTokens: number, outputTokens: number): number {
  const rate = profile.pricing;
  const microsPerMillion = BigInt(inputTokens) * BigInt(rate.inputUsdMicrosPerMillion)
    + BigInt(outputTokens) * BigInt(rate.outputUsdMicrosPerMillion);
  const rounded = (microsPerMillion + 999_999n) / 1_000_000n;
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('The invocation price exceeds accounting precision.');
  return Number(rounded);
}

export function providerReceipt(request: ProviderRequest, profile: ModelProfile, usage: InvocationUsage) {
  return {
    version: llmProviderVersion, runId: request.task.owner.id, taskId: request.task.taskId,
    attemptId: request.attemptId, traceId: request.traceId, provider: profile.provider, model: profile.model, usage,
  } as const;
}
