// Shared component schemas from external_openapi.yaml (components/schemas). Field names and
// required sets must stay identical to the contract; scripts/check-contract.ts verifies this.
import { z } from '@hono/zod-openapi';

export const providers = [
  'tally', 'attio', 'brevo', 'make', 'cal', 'koji', 'tldv', 'google-meet', 'notion', 'claude', 'posthog',
] as const;
export const states = ['INACTIVE', 'ACTIVE', 'FINISHED', 'ERROR'] as const;
export const consentPurposes = ['contact', 'interview', 'recording', 'transcription', 'ai_analysis'] as const;

export type ProviderId = (typeof providers)[number];
export type JobState = (typeof states)[number];
export type ConsentPurpose = (typeof consentPurposes)[number];

export const Uuid = z.uuid();
/** Workflow identifier: projects, artifacts and findings are named by the workflow server (ADR 0004). */
export const Identifier = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,62}$/, 'Use lowercase letters, digits, dash or underscore (max 63).')
  .openapi('ProjectId', { description: 'Workflow identifier.' });
export const Text = z.string().min(1).max(10_000);
export const ShortText = z.string().min(1).max(500);
export const DateTime = z.iso.datetime({ offset: true });

export const Provider = z.enum(providers).openapi('Provider');
export const State = z.enum(states).openapi('State');

export const ErrorSchema = z
  .strictObject({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
    trace_id: z.string().optional(),
    missing: z.array(z.string()).optional().openapi({ description: 'Prerequisites a HOLD (409) is waiting for.' }),
  })
  .openapi('Error');

export const JobSchema = z
  .strictObject({
    id: Uuid,
    state: State,
    project_id: Identifier,
    created_at: DateTime,
    error: ErrorSchema.optional(),
    result_id: Uuid.optional(),
  })
  .openapi('Job');

export const ResourceSchema = z
  .strictObject({
    id: Uuid,
    project_id: Identifier,
    provider: Provider.optional(),
    external_id: z.string().optional(),
    created_at: DateTime.optional(),
  })
  .openapi('Resource');

export const ProjectPhaseSchema = z
  .strictObject({ phase: z.string(), label: z.string(), state: z.string(), status: z.string(), stale: z.boolean() })
  .openapi('ProjectPhase');

/** A workflow project, read from the workflow server; phases are its gated research phases. */
export const ProjectSchema = z
  .strictObject({
    id: Identifier,
    name: z.string(),
    mode: z.enum(['fixture', 'research']),
    revision: z.number().int().min(0),
    phases: z.array(ProjectPhaseSchema),
  })
  .openapi('Project');

export const WorkflowCommandResultSchema = z
  .strictObject({
    project: ProjectSchema,
    entry: z.strictObject({ revision: z.number().int(), phase: z.string(), action: z.string(), actor: z.string(), at: DateTime }),
    replayed: z.boolean(),
  })
  .openapi('WorkflowCommandResult');

export const EvidenceSchema = z
  .strictObject({
    id: Uuid,
    project_id: Identifier,
    source_id: z.string(),
    provider: Provider,
    participant_id: Uuid.optional(),
    content: z.string(),
    consent_id: Uuid,
    captured_at: DateTime,
  })
  .openapi('Evidence');

export const HealthSchema = z
  .strictObject({ status: z.enum(['ok', 'degraded', 'unavailable']) })
  .openapi('Health');

export const IntegrationSchema = z
  .strictObject({
    provider: Provider,
    enabled: z.boolean(),
    status: z.enum(['connected', 'disconnected', 'degraded', 'unknown']),
    capabilities: z.array(z.string()),
  })
  .openapi('Integration');

/**
 * A finding of an active ux_report artifact. `approved` only when reviewed at the artifact's current digest
 * with every upstream input still usable; `blocked` when reviewed but an input was superseded or its consent lapsed.
 */
export const FindingSchema = z
  .strictObject({
    id: Identifier,
    artifact_id: Identifier,
    artifact_digest: z.string().regex(/^[a-f0-9]{64}$/),
    observation: z.string(),
    interpretation: z.string(),
    confidence: z.enum(['low', 'medium', 'high']),
    evidence_ids: z.array(z.string()).min(1).openapi({ description: 'Reviewed readout artifact IDs or scoped Sensai evidence IDs the finding cites.' }),
    status: z.enum(['draft', 'approved', 'blocked']),
  })
  .openapi('Finding');

/** Untrusted model output. It is not a finding until an author submits it as a workflow ux_report. */
export const SynthesisSchema = z
  .strictObject({
    id: Uuid,
    project_id: Identifier,
    research_question: z.string(),
    findings: z.array(z.strictObject({ claim: z.string(), evidence_ids: z.array(Uuid) })),
    created_at: DateTime,
  })
  .openapi('Synthesis');

export const ConsentSchema = z
  .strictObject({
    participant_id: Uuid,
    purposes: z.array(z.enum(consentPurposes)).min(1),
    granted: z.boolean(),
    recorded_at: DateTime,
  })
  .openapi('Consent');

export const AuditEventSchema = z.strictObject({
  id: Uuid,
  action: z.string(),
  actor_id: z.string(),
  timestamp: DateTime,
  trace_id: z.string().optional(),
});

export const DependencyGraphSchema = z.strictObject({
  nodes: z.array(z.strictObject({ id: Uuid, state: State })),
  edges: z.array(z.strictObject({ from: Uuid, to: Uuid })),
});

export type Job = z.infer<typeof JobSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Synthesis = z.infer<typeof SynthesisSchema>;
export type Consent = z.infer<typeof ConsentSchema>;
export type Integration = z.infer<typeof IntegrationSchema>;
export type Resource = z.infer<typeof ResourceSchema>;
