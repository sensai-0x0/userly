// Model invocation records reference their owning workflow run or research job.
import { z } from 'zod';
import { digest, identifier } from '../src/workflow/artifacts.ts';
import { actorSchema, artifactSchema } from '../src/workflow/contracts.ts';
import { documentRevision, inputRevisions } from '../src/workflow/documents.ts';
import { exceptionCode } from '../src/workflow/exceptions.ts';
import { runIdSchema } from '../src/workflow/execution.ts';
import { lifecycleStage } from '../src/workflow/lifecycle.ts';
import { gatewayFailureCode, instructionText } from '../src/workflow/llm-http-contracts.ts';
import { runOperations } from '../src/workflow/runs.ts';
import { hashPayload } from './digest.ts';

const timestamp = z.iso.datetime();
const count = z.int().nonnegative();
const revision = z.int().positive();
const usdMicros = z.int().nonnegative();

export const invocationScope = z.strictObject({ tenantId: identifier, projectId: identifier });
export type InvocationScope = z.infer<typeof invocationScope>;

export const invocationOwner = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('stage_run'), id: runIdSchema, stage: lifecycleStage }),
  z.strictObject({ kind: z.literal('assistance'), id: z.uuid() }),
  z.strictObject({ kind: z.literal('research_job'), id: z.uuid() }),
  // One agent-interview turn (docs/design/agent-interview). Fixture projects only, behind its own transfer approval.
  z.strictObject({ kind: z.literal('interview'), id: z.uuid(), stage: lifecycleStage }),
]);

const tasksByOwner = {
  stage_run: [...runOperations, 'repair_document_sections'],
  assistance: ['suggest_actions'],
  research_job: ['synthesize_evidence', 'evaluate_synthesis'],
  interview: ['interview_turn'],
} as const;

export const taskKind = z.enum([...tasksByOwner.stage_run, ...tasksByOwner.assistance, ...tasksByOwner.research_job, ...tasksByOwner.interview]);
export type TaskKind = z.infer<typeof taskKind>;

export const versionRef = z.strictObject({ id: identifier, revision });
export const profileId = z.enum(['fast', 'balanced', 'reasoning']);
export const modelProfile = z.strictObject({
  id: profileId,
  revision,
  provider: z.enum(['mock', 'anthropic']),
  model: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/),
  capabilities: z.array(z.enum(['structured_output', 'streaming'])).min(1).max(2)
    .refine((capabilities) => new Set(capabilities).size === capabilities.length, 'Capabilities must be unique'),
  maxInputTokens: revision,
  maxOutputTokens: revision,
  timeoutMs: revision,
  dataPolicy: versionRef,
  pricing: z.strictObject({
    inputUsdMicrosPerMillion: usdMicros,
    outputUsdMicrosPerMillion: usdMicros,
  }),
});
export type ModelProfile = z.infer<typeof modelProfile>;

export const invocationTask = z.strictObject({
  scope: invocationScope,
  actor: actorSchema,
  owner: invocationOwner,
  taskId: z.uuid(),
  kind: taskKind,
  idempotencyKey: identifier,
  contextDigest: digest,
  inputDigest: digest.optional(),
  prompt: versionRef,
  outputSchema: versionRef,
  profile: z.strictObject({ id: profileId, revision }),
  createdAt: timestamp,
  deadline: timestamp,
}).superRefine(({ owner, kind, createdAt, deadline }, context) => {
  const permitted: readonly TaskKind[] = tasksByOwner[owner.kind];
  if (!permitted.includes(kind)) context.addIssue({ code: 'custom', path: ['kind'], message: 'Task does not belong to this run owner' });
  if (Date.parse(deadline) <= Date.parse(createdAt)) {
    context.addIssue({ code: 'custom', path: ['deadline'], message: 'Deadline must follow creation' });
  }
});
export type InvocationTask = z.infer<typeof invocationTask>;

export const evidenceReference = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('reviewed_readout'), id: identifier, digest }),
  z.strictObject({ kind: z.literal('evidence_segment'), id: z.uuid(), digest }),
]);

const contextSnapshotInputs = z.strictObject({
  scope: invocationScope,
  projectRevision: count,
  inputRevisions,
  evidence: z.array(evidenceReference).max(100).refine(
    (references) => new Set(references.map(({ kind, id }) => kind + '/' + id)).size === references.length,
    'Evidence references must be unique',
  ),
});

export const contextSnapshot = contextSnapshotInputs.extend({ digest }).refine(
  ({ digest: recorded, ...inputs }) => recorded === hashPayload(inputs),
  { path: ['digest'], message: 'Digest does not match the snapshot inputs' },
);

export function snapshotContext(inputs: z.input<typeof contextSnapshotInputs>): z.infer<typeof contextSnapshot> {
  const validated = contextSnapshotInputs.parse(inputs);
  return { ...validated, digest: hashPayload(validated) };
}

const documentVersionRef = z.strictObject({
  kind: z.literal('document_revision'), stage: documentRevision.shape.stage, revision: documentRevision.shape.revision,
});

const workflowArtifactVersionRef = z.strictObject({
  kind: z.literal('workflow_artifact'), id: artifactSchema.shape.id, revision: artifactSchema.shape.revision, digest: artifactSchema.shape.digest,
});

export const artifactVersionRef = z.discriminatedUnion('kind', [
  documentVersionRef,
  workflowArtifactVersionRef,
  z.strictObject({ kind: z.literal('synthesis_draft'), id: z.uuid() }),
]);

// The owning store resolves this target. An invocation cannot issue approval.
export const approvalTarget = z.discriminatedUnion('kind', [documentVersionRef, workflowArtifactVersionRef]);

const instructionBase = z.strictObject({
  scope: invocationScope,
  runId: runIdSchema,
  instructionId: z.uuid(),
  sequence: revision,
  author: identifier,
  text: instructionText,
  queuedAt: timestamp,
});

export const queuedInstruction = z.discriminatedUnion('status', [
  instructionBase.extend({ status: z.literal('queued') }),
  instructionBase.extend({ status: z.literal('applied'), taskId: z.uuid() }),
  instructionBase.extend({ status: z.literal('discarded') }),
]);

// Missing usage after a dispatched request is unknown. Only a request that incurred no usage
// may release the full reservation. Amounts are integer millionths of a US dollar.
export const invocationUsage = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('unknown') }),
  z.strictObject({ status: z.literal('not_incurred') }),
  z.strictObject({ status: z.literal('reported'), inputTokens: count, outputTokens: count, billedUsdMicros: usdMicros }),
]);

export const budgetLimits = z.strictObject({
  dailyUsdMicros: usdMicros,
  maxConcurrentRequests: revision,
});

const attemptBase = z.strictObject({
  scope: invocationScope,
  taskId: z.uuid(),
  attemptId: z.uuid(),
  traceId: z.uuid().optional(),
  sequence: revision,
  reservedUsdMicros: usdMicros,
  startedAt: timestamp,
});

const finishedAttempt = attemptBase.extend({ finishedAt: timestamp, usage: invocationUsage });

export const invocationAttempt = z.discriminatedUnion('status', [
  attemptBase.extend({ status: z.literal('reserved') }),
  finishedAttempt.extend({ status: z.literal('succeeded') }),
  finishedAttempt.extend({ status: z.literal('failed'), failure: z.union([exceptionCode.exclude(['CANCELLED']), gatewayFailureCode]) }),
  finishedAttempt.extend({ status: z.literal('cancelled') }),
]).refine(
  (attempt) => attempt.status === 'reserved' || Date.parse(attempt.finishedAt) >= Date.parse(attempt.startedAt),
  { path: ['finishedAt'], message: 'Attempt cannot finish before it starts' },
);
export type InvocationAttempt = z.infer<typeof invocationAttempt>;
