// Shared component schemas from external_openapi.yaml (components/schemas). Field names and
// required sets must stay identical to the contract; scripts/check-contract.ts verifies this.
import { z } from '@hono/zod-openapi';

export const providers = [
  'tally', 'attio', 'brevo', 'make', 'cal', 'koji', 'tldv', 'google-meet', 'notion', 'claude', 'posthog',
] as const;
export const states = ['INACTIVE', 'ACTIVE', 'FINISHED', 'ERROR'] as const;
export const phases = ['IDEATION', 'DISCOVERY', 'POC', 'MVP', 'BETA', 'LIVE'] as const;
export const consentPurposes = ['contact', 'interview', 'recording', 'transcription', 'ai_analysis'] as const;

export type ProviderId = (typeof providers)[number];
export type JobState = (typeof states)[number];
export type Phase = (typeof phases)[number];
export type ConsentPurpose = (typeof consentPurposes)[number];

export const Uuid = z.uuid();
export const Text = z.string().min(1).max(10_000);
export const ShortText = z.string().min(1).max(500);
export const DateTime = z.iso.datetime({ offset: true });

export const Provider = z.enum(providers).openapi('Provider');
export const State = z.enum(states).openapi('State');
export const PhaseSchema = z.enum(phases);

export const ErrorSchema = z
  .strictObject({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
    trace_id: z.string().optional(),
  })
  .openapi('Error');

export const JobSchema = z
  .strictObject({
    id: Uuid,
    state: State,
    project_id: Uuid,
    created_at: DateTime,
    error: ErrorSchema.optional(),
    result_id: Uuid.optional(),
  })
  .openapi('Job');

export const ResourceSchema = z
  .strictObject({
    id: Uuid,
    project_id: Uuid,
    provider: Provider.optional(),
    external_id: z.string().optional(),
    created_at: DateTime.optional(),
  })
  .openapi('Resource');

export const ProjectSchema = z
  .strictObject({ id: Uuid, name: z.string(), phase: PhaseSchema, state: State })
  .openapi('Project');

export const EvidenceSchema = z
  .strictObject({
    id: Uuid,
    project_id: Uuid,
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

export const FindingSchema = z
  .strictObject({
    id: Uuid,
    claim: z.string(),
    evidence_ids: z.array(Uuid).min(1),
    status: z.enum(['draft', 'approved', 'rejected']),
  })
  .openapi('Finding');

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
export type Consent = z.infer<typeof ConsentSchema>;
export type Integration = z.infer<typeof IntegrationSchema>;
export type Resource = z.infer<typeof ResourceSchema>;
