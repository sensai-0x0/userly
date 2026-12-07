import { and, desc, eq, lt } from 'drizzle-orm';
import type { DbConnection } from '../client.ts';
import { ingestQuarantine, rawWebhookReceipts } from '../schema/raw.ts';

export type QuarantineDisposition = 'quarantined' | 'partial' | 'rejected' | 'resolved';

export interface QuarantineRecordInput {
  readonly id: string;
  readonly tenantId: string;
  readonly projectId?: string | null;
  readonly sourceSystem: string;
  readonly sourceSchemaVersion: string;
  readonly sourceRef: string;
  readonly disposition: QuarantineDisposition;
  readonly reasonCode: string;
  readonly payloadDigest: string;
  readonly unmappedFields?: Record<string, unknown>;
  readonly rawPayload: Record<string, unknown>;
  readonly acquiredAt: string;
  readonly expiresAt?: string | null;
}

export interface WebhookReceiptInput {
  readonly id: string;
  readonly provider: string;
  readonly dedupeKey: string;
  readonly eventType?: string | null;
  readonly headersRedacted?: Record<string, string>;
  readonly payload: Record<string, unknown>;
}

/**
 * Bronze / Raw staging repository (`raw.*`).
 * Deduplicates by `(tenant_id, source_system, payload_digest)` and `(provider, dedupe_key)`.
 */
export class DrizzleQuarantineStore {
  readonly #conn: DbConnection;

  constructor(conn: DbConnection) {
    this.#conn = conn;
  }

  /** Insert a quarantined payload idempotently; returns true if newly inserted. */
  async quarantine(record: QuarantineRecordInput): Promise<boolean> {
    const inserted = await this.#conn.db
      .insert(ingestQuarantine)
      .values({
        id: record.id,
        tenantId: record.tenantId,
        projectId: record.projectId ?? null,
        sourceSystem: record.sourceSystem,
        sourceSchemaVersion: record.sourceSchemaVersion,
        sourceRef: record.sourceRef,
        disposition: record.disposition,
        reasonCode: record.reasonCode,
        payloadDigest: record.payloadDigest,
        unmappedFields: record.unmappedFields ?? {},
        rawPayload: record.rawPayload,
        acquiredAt: new Date(record.acquiredAt),
        expiresAt: record.expiresAt ? new Date(record.expiresAt) : null,
      })
      .onConflictDoNothing({
        target: [
          ingestQuarantine.tenantId,
          ingestQuarantine.sourceSystem,
          ingestQuarantine.payloadDigest,
        ],
      })
      .returning({ id: ingestQuarantine.id });
    return inserted.length === 1;
  }

  async listByDisposition(tenantId: string, disposition: QuarantineDisposition, limit = 50) {
    return this.#conn.db
      .select()
      .from(ingestQuarantine)
      .where(
        and(
          eq(ingestQuarantine.tenantId, tenantId),
          eq(ingestQuarantine.disposition, disposition),
        ),
      )
      .orderBy(desc(ingestQuarantine.createdAt))
      .limit(Math.min(Math.max(limit, 1), 200));
  }

  async markResolved(id: string): Promise<boolean> {
    const updated = await this.#conn.db
      .update(ingestQuarantine)
      .set({ disposition: 'resolved' })
      .where(eq(ingestQuarantine.id, id))
      .returning({ id: ingestQuarantine.id });
    return updated.length === 1;
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    const deleted = await this.#conn.db
      .delete(ingestQuarantine)
      .where(lt(ingestQuarantine.expiresAt, now))
      .returning({ id: ingestQuarantine.id });
    return deleted.length;
  }

  /** Record a raw webhook receipt idempotently; returns true if newly inserted. */
  async recordWebhookReceipt(input: WebhookReceiptInput): Promise<boolean> {
    const inserted = await this.#conn.db
      .insert(rawWebhookReceipts)
      .values({
        id: input.id,
        provider: input.provider,
        dedupeKey: input.dedupeKey,
        eventType: input.eventType ?? null,
        headersRedacted: input.headersRedacted ?? {},
        payload: input.payload,
      })
      .onConflictDoNothing({
        target: [rawWebhookReceipts.provider, rawWebhookReceipts.dedupeKey],
      })
      .returning({ id: rawWebhookReceipts.id });
    return inserted.length === 1;
  }
}
