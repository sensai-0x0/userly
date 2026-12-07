// Versioned capability contracts (RF-02; master prompt "Required capability contracts").
// They describe responsibilities shared by the orchestration graph and conventional services:
// activation, capability definition, processing request/result, change set, execution state,
// intelligence request/result, profile preference and committed event. They are not new tables.
// Every schema is strict, so unknown fields are rejected instead of silently dropped.
import { z } from 'zod';
import { identifier, label, text } from './artifacts.ts';

export const capabilityContractVersion = 'capability-1' as const;

const version = z.literal(capabilityContractVersion);
const timestamp = z.iso.datetime();
/** An opaque, resolvable reference: evidence ID, artifact path, quarantine key or trace ID. */
const ref = z.string().trim().min(1).max(200);
const code = z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/);
const semver = z.string().regex(/^\d+\.\d+\.\d+$/);
const uncertainty = z.enum(['low', 'medium', 'high']);
const errorItem = z.strictObject({ code, message: text });

export const scope = z.strictObject({ tenantId: identifier, projectId: identifier, actorId: identifier });

export const activation = z.strictObject({
  contractVersion: version,
  activationId: identifier,
  source: z.enum(['user', 'event']),
  tenantId: identifier,
  actor: z.strictObject({ id: identifier, kind: z.enum(['human', 'agent', 'system']) }),
  projectId: identifier,
  purpose: label,
  commandId: identifier.nullable(),
  eventId: identifier.nullable(),
  causationId: identifier,
  correlationId: identifier,
  policyVersion: z.string().min(1).max(64),
  requestedAt: timestamp,
}).refine((value) => (value.source === 'user' ? value.commandId !== null : value.eventId !== null), {
  message: 'A user activation needs a command ID and an event activation needs an event ID.',
});

export const capabilityDefinition = z.strictObject({
  capabilityId: identifier,
  version: semver,
  purpose: label,
  inputSchema: identifier.or(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{1,63}$/)),
  outputSchema: identifier.or(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{1,63}$/)),
  preconditions: z.array(z.string().min(1).max(120)),
  dependencies: z.array(identifier),
  authority: z.enum(['read', 'propose', 'commit']),
  effects: z.array(z.enum(['none', 'proposal', 'domain_write', 'external_call'])).min(1),
  failureModes: z.array(code),
  budget: z.strictObject({
    maxModelCalls: z.number().int().min(0),
    deadlineMs: z.number().int().positive(),
    maxRetries: z.number().int().min(0).max(5),
  }),
  evaluation: z.array(z.string().min(1).max(40)),
  usesModel: z.boolean(),
}).refine((value) => value.usesModel || value.budget.maxModelCalls === 0, {
  message: 'A capability that uses no model must have no model-call budget.',
});

export const processingRequest = z.strictObject({
  contractVersion: version,
  requestId: identifier,
  capabilityId: identifier,
  capabilityVersion: semver,
  scope,
  inputs: z.array(z.strictObject({ ref, kind: identifier.or(z.string().regex(/^[a-z][a-z_]{1,63}$/)) })).min(1),
  schemaVersion: z.string().min(1).max(40),
  mappingVersion: z.string().min(1).max(40),
  expectedResult: z.enum(['change_set', 'validation_only', 'read_model']),
  deadline: timestamp,
  idempotencyKey: z.string().min(1).max(128),
});

export const fieldDispositions = ['mapped', 'transformed', 'preserved_raw', 'quarantined', 'excluded_prohibited', 'unmapped'] as const;

export const fieldDisposition = z.strictObject({
  source: z.string().min(1).max(200),
  target: z.string().min(1).max(200).nullable(),
  transformation: z.string().min(1).max(80),
  disposition: z.enum(fieldDispositions),
  rawRef: ref.nullable(),
  owner: z.string().min(1).max(120),
}).superRefine((value, context) => {
  const issue = (message: string) => context.addIssue({ code: 'custom', message });
  const targeted = value.disposition === 'mapped' || value.disposition === 'transformed';
  if (targeted && value.target === null) issue('Mapped and transformed fields need a target.');
  if (!targeted && value.disposition !== 'preserved_raw' && value.target !== null) issue('Only mapped or preserved fields may have a target.');
  if (value.disposition === 'quarantined' && value.rawRef === null) issue('A quarantined field keeps a reference to its original content.');
  if (value.disposition === 'excluded_prohibited' && value.rawRef !== null) issue('A prohibited field must not be retained.');
});

export const changeSet = z.strictObject({
  changeSetId: identifier,
  targets: z.array(z.strictObject({ entity: identifier, id: identifier, expectedVersion: z.number().int().min(0) })).min(1),
  operations: z.array(z.strictObject({
    op: z.enum(['create', 'update', 'supersede', 'link']),
    targetId: identifier,
    fields: z.record(z.string().min(1).max(200), z.unknown()),
  })).min(1),
  fieldMappings: z.array(fieldDisposition),
  evidenceRefs: z.array(ref),
  reason: text,
  approvalRequired: z.boolean(),
  idempotencyKey: z.string().min(1).max(128),
}).refine((value) => value.operations.every((operation) => value.targets.some((target) => target.id === operation.targetId)), {
  message: 'Every operation must act on a declared target.',
});

export const processingResult = z.strictObject({
  contractVersion: version,
  requestId: identifier,
  outcome: z.enum(['success', 'partial', 'rejected', 'quarantined']),
  reasonCodes: z.array(code),
  evidenceRefs: z.array(ref),
  changeSet: changeSet.nullable(),
  unmappedFields: z.array(z.string().min(1).max(200)),
  conflicts: z.array(z.strictObject({ field: z.string().min(1).max(200), values: z.array(z.unknown()).min(2), sources: z.array(ref).min(2) })),
  uncertainty: uncertainty.nullable(),
  errors: z.array(errorItem),
  traceRefs: z.array(ref),
}).superRefine((value, context) => {
  const issue = (message: string) => context.addIssue({ code: 'custom', message });
  if (value.outcome === 'success' && value.errors.length > 0) issue('A successful result has no errors.');
  if (value.outcome !== 'success' && value.reasonCodes.length === 0) issue('A partial, rejected or quarantined result states its reasons.');
  if ((value.outcome === 'rejected' || value.outcome === 'quarantined') && value.changeSet !== null) issue('A rejected or quarantined result proposes no changes.');
});

export const executionStatuses = ['pending', 'running', 'paused', 'awaiting_approval', 'succeeded', 'failed', 'cancelled'] as const;

export const executionState = z.strictObject({
  contractVersion: version,
  runId: identifier,
  threadId: identifier,
  graphVersion: z.string().min(1).max(40),
  policyVersion: z.string().min(1).max(64),
  status: z.enum(executionStatuses),
  currentStep: identifier.nullable(),
  inputRefs: z.array(ref),
  attempts: z.number().int().min(0),
  checkpointId: identifier.nullable(),
  recovery: z.enum(['none', 'recoverable', 'recovered', 'unrecoverable']),
  outcomes: z.array(z.string().min(1).max(120)),
  errors: z.array(errorItem),
}).refine((value) => value.status !== 'failed' || value.errors.length > 0, { message: 'A failed run records its errors.' });

export const intelligenceRequest = z.strictObject({
  contractVersion: version,
  requestId: identifier,
  capabilityProfile: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/),
  purpose: label,
  scope,
  allowedContext: z.array(ref),
  outputSchema: z.string().min(1).max(64),
  constraints: z.strictObject({ maxOutputTokens: z.number().int().positive().max(32_000), deadlineMs: z.number().int().positive() }),
});

export const intelligenceResult = z.strictObject({
  contractVersion: version,
  requestId: identifier,
  status: z.enum(['validated', 'invalid', 'unavailable']),
  result: z.unknown(),
  uncertainty: uncertainty.nullable(),
  trace: z.strictObject({ traceId: ref, provider: z.string().min(1).max(64), model: z.string().min(1).max(120) }),
});

export const preference = z.strictObject({
  contractVersion: version,
  subjectId: identifier,
  tenantId: identifier,
  origin: z.enum(['declared', 'inferred']),
  purpose: label,
  value: z.record(z.string().min(1).max(64), z.unknown()),
  sourceRefs: z.array(ref),
  evidenceRefs: z.array(ref),
  freshness: z.strictObject({ observedAt: timestamp, expiresAt: timestamp.nullable() }),
  reviewState: z.enum(['tentative', 'confirmed', 'rejected']),
  revision: z.number().int().min(1),
  consentRef: ref.nullable(),
}).superRefine((value, context) => {
  if (value.origin !== 'inferred') return;
  if (value.evidenceRefs.length === 0) context.addIssue({ code: 'custom', message: 'An inferred preference cites its evidence.' });
  if (value.consentRef === null) context.addIssue({ code: 'custom', message: 'An inferred preference needs a consent reference.' });
});

export const domainEvent = z.strictObject({
  contractVersion: version,
  eventId: identifier,
  scope,
  type: z.string().regex(/^[a-z][a-z_]*\.[a-z][a-z_]*$/),
  typeVersion: z.number().int().positive(),
  changeRef: z.strictObject({ entity: identifier, id: identifier, revision: z.number().int().min(0) }),
  causationId: identifier,
  correlationId: identifier,
  committedAt: timestamp,
  delivery: z.literal('at_least_once'),
  dedupeKey: z.string().min(1).max(200),
});

export type Activation = z.infer<typeof activation>;
export type CapabilityDefinition = z.infer<typeof capabilityDefinition>;
export type ProcessingRequest = z.infer<typeof processingRequest>;
export type ProcessingResult = z.infer<typeof processingResult>;
export type ChangeSet = z.infer<typeof changeSet>;
export type FieldDisposition = z.infer<typeof fieldDisposition>;
export type ExecutionState = z.infer<typeof executionState>;
export type IntelligenceRequest = z.infer<typeof intelligenceRequest>;
export type IntelligenceResult = z.infer<typeof intelligenceResult>;
export type Preference = z.infer<typeof preference>;
export type DomainEvent = z.infer<typeof domainEvent>;

/** The catalogue exported by `bun run contracts`. */
export function capabilityContracts() {
  const schemas = {
    activation, capabilityDefinition, processingRequest, processingResult, changeSet, fieldDisposition,
    executionState, intelligenceRequest, intelligenceResult, preference, domainEvent,
  };
  return {
    version: capabilityContractVersion,
    schemas: Object.fromEntries(Object.entries(schemas).map(([name, schema]) => [name, z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })])),
  };
}
