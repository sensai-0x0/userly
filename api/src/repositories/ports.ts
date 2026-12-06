// Repository ports (ADR 0004). Services and job handlers depend only on these asynchronous
// interfaces; storage adapters (today `sqlite/`) implement them. Moving to another database
// means writing a new adapter that passes tests/repositories/conformance.ts, nothing else.
//
// Ownership: this service stores only what no other service owns. Projects, phases, findings,
// reviews and principals belong to the workflow server and are never persisted here.
import type { ErrorBody } from '../lib/errors.ts';
import type { Page } from '../lib/pagination.ts';
import type { ConsentPurpose, JobState, ProviderId } from '../schemas/common.ts';

export interface ConsentRecord {
  readonly id: string;
  readonly project_id: string;
  readonly participant_id: string;
  readonly purposes: readonly ConsentPurpose[];
  readonly granted: boolean;
  readonly recorded_at: string;
  readonly recorded_by: string;
  readonly created_at: string;
}

export interface ParticipantRecord {
  readonly id: string;
  readonly project_id: string;
  readonly email_hash: string | null;
  readonly email_encrypted: string | null;
  readonly name_encrypted: string | null;
  readonly consent_id: string;
  readonly deleted_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface EvidenceRecord {
  readonly id: string;
  readonly project_id: string;
  readonly source_id: string;
  readonly provider: ProviderId;
  readonly participant_id: string | null;
  readonly content: string;
  readonly consent_id: string;
  readonly captured_at: string;
  readonly job_id: string | null;
  readonly redacted_at: string | null;
  readonly created_at: string;
}

/** Untrusted model output. It never becomes a finding until an author submits it to the workflow. */
export interface SynthesisRecord {
  readonly id: string;
  readonly project_id: string;
  readonly job_id: string;
  readonly research_question: string;
  readonly findings: readonly { readonly claim: string; readonly evidence_ids: readonly string[] }[];
  readonly actor_id: string;
  readonly created_at: string;
}

export interface EvaluationRecord {
  readonly id: string;
  readonly project_id: string;
  readonly synthesis_id: string;
  readonly job_id: string;
  readonly verdicts: readonly { readonly findingId: string; readonly supported: boolean; readonly rationale: string }[];
  readonly created_at: string;
}

export interface JobRecord {
  readonly id: string;
  readonly project_id: string;
  readonly kind: string;
  readonly provider: ProviderId | null;
  readonly state: JobState;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly depends_on: readonly string[];
  readonly attempts: number;
  readonly max_attempts: number;
  readonly run_after: string;
  readonly lease_until: string | null;
  readonly error: ErrorBody | null;
  readonly result_id: string | null;
  readonly actor_id: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ResourceRecord {
  readonly id: string;
  readonly project_id: string;
  readonly provider: ProviderId;
  readonly kind: string;
  readonly external_id: string | null;
  readonly participant_id: string | null;
  readonly job_id: string | null;
  readonly created_at: string;
}

export interface IdempotencyRecord {
  readonly scope: string;
  readonly key: string;
  readonly request_hash: string;
  readonly status: number | null;
  readonly response_body: string | null;
  readonly response_headers: string | null;
  readonly created_at: string;
  readonly expires_at: string;
}

export interface WebhookEventRecord {
  readonly id: string;
  readonly provider: ProviderId;
  readonly dedupe_key: string;
  readonly event_type: string | null;
  readonly external_id: string | null;
  readonly project_id: string | null;
  readonly payload: string;
  readonly status: 'received' | 'processed' | 'unmatched' | 'failed';
  readonly received_at: string;
  readonly processed_at: string | null;
}

/** Audit of operations on data this service owns. Workflow actions are journalled by the workflow server. */
export interface AuditRecord {
  readonly id: string;
  readonly action: string;
  readonly actor_id: string;
  readonly project_id: string | null;
  readonly target_id: string | null;
  readonly timestamp: string;
  readonly trace_id: string | null;
}

export interface TimeCursor {
  readonly t: string;
  readonly i: string;
}

export interface ConsentRepository {
  create(record: ConsentRecord): Promise<ConsentRecord>;
  findById(projectId: string, id: string): Promise<ConsentRecord | null>;
  latestForParticipant(projectId: string, participantId: string): Promise<ConsentRecord | null>;
}

export interface ParticipantRepository {
  /** Insert or refresh contact details; clears any earlier erasure. */
  upsert(record: ParticipantRecord): Promise<ParticipantRecord>;
  findById(projectId: string, id: string): Promise<ParticipantRecord | null>;
  erase(projectId: string, id: string, at: string): Promise<void>;
}

export interface EvidenceRepository {
  /** Insert or return the existing row for the same (project, provider, source_id). */
  insertIfAbsent(record: EvidenceRecord): Promise<EvidenceRecord>;
  findMany(projectId: string, ids: readonly string[]): Promise<readonly EvidenceRecord[]>;
  list(projectId: string, cursor: string | undefined, limit: number): Promise<Page<EvidenceRecord>>;
  redactForParticipant(projectId: string, participantId: string, at: string): Promise<number>;
}

export interface SynthesisRepository {
  create(record: SynthesisRecord): Promise<SynthesisRecord>;
  findById(projectId: string, id: string): Promise<SynthesisRecord | null>;
}

export interface EvaluationRepository {
  create(record: EvaluationRecord): Promise<EvaluationRecord>;
  findById(projectId: string, id: string): Promise<EvaluationRecord | null>;
}

export interface JobRepository {
  create(record: JobRecord): Promise<JobRecord>;
  findById(id: string): Promise<JobRecord | null>;
  listByProject(projectId: string, cursor: string | undefined, limit: number): Promise<Page<JobRecord>>;
  listAllByProject(projectId: string): Promise<readonly JobRecord[]>;
  /** Atomically lease the next runnable job (queued and due, or active with an expired lease). */
  claimNext(now: string, leaseUntil: string): Promise<JobRecord | null>;
  complete(id: string, resultId: string | null, at: string): Promise<void>;
  fail(id: string, error: ErrorBody, at: string): Promise<void>;
  reschedule(id: string, runAfter: string, error: ErrorBody, at: string): Promise<void>;
  /** Conditional state change; returns the updated job or null when `from` did not match. */
  transition(id: string, from: JobState, to: JobState, at: string, error?: ErrorBody | null): Promise<JobRecord | null>;
}

export interface ResourceRepository {
  create(record: ResourceRecord): Promise<ResourceRecord>;
  findByExternal(provider: ProviderId, externalId: string): Promise<ResourceRecord | null>;
  find(projectId: string, id: string): Promise<ResourceRecord | null>;
  listForParticipant(projectId: string, participantId: string): Promise<readonly ResourceRecord[]>;
}

/**
 * Idempotency keys. Reserve and complete a key inside the same transaction as the action it
 * guards, so a key is never left reserved without its stored response.
 */
export interface IdempotencyRepository {
  find(scope: string, key: string): Promise<IdempotencyRecord | null>;
  /** Reserve a key. Returns the existing record when the key is already taken. */
  reserve(record: IdempotencyRecord): Promise<{ readonly reserved: boolean; readonly existing: IdempotencyRecord | null }>;
  complete(scope: string, key: string, status: number, body: string, headers: string): Promise<void>;
  purgeExpired(now: string): Promise<number>;
}

export interface WebhookRepository {
  insert(record: WebhookEventRecord): Promise<{ readonly inserted: boolean; readonly event: WebhookEventRecord }>;
  findById(id: string): Promise<WebhookEventRecord | null>;
  mark(id: string, status: WebhookEventRecord['status'], projectId: string | null, at: string): Promise<void>;
}

export interface AuditRepository {
  append(record: AuditRecord): Promise<void>;
  /** Newest first; returns up to `limit + 1` rows so callers can detect a further page. */
  list(cursor: TimeCursor | null, limit: number): Promise<readonly AuditRecord[]>;
}

export interface IntegrationRepository {
  setStatus(provider: ProviderId, status: string, at: string): Promise<void>;
  statuses(): Promise<ReadonlyMap<ProviderId, string>>;
}

export interface Repositories {
  readonly consents: ConsentRepository;
  readonly participants: ParticipantRepository;
  readonly evidence: EvidenceRepository;
  readonly syntheses: SynthesisRepository;
  readonly evaluations: EvaluationRepository;
  readonly jobs: JobRepository;
  readonly resources: ResourceRepository;
  readonly idempotency: IdempotencyRepository;
  readonly webhooks: WebhookRepository;
  readonly audit: AuditRepository;
  readonly integrations: IntegrationRepository;
}

/** Unit of work: every write inside `transaction` commits or rolls back together. */
export interface Store extends Repositories {
  /**
   * Run `work` atomically. Inside it, use only the `tx` repositories; using the outer store
   * from inside a transaction fails fast instead of deadlocking.
   */
  transaction<T>(work: (tx: Repositories) => Promise<T>): Promise<T>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
