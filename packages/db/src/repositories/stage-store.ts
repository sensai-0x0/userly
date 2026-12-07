import { and, asc, count, desc, eq, inArray, max, ne, sql } from 'drizzle-orm';
import type { DbConnection } from '../client.ts';
import {
  stageApprovals,
  stageCommands,
  stageContext,
  stageDocuments,
  stageExecutions,
  stageRecords,
  stageRuns,
} from '../schema/studio.ts';
import { isPgUniqueViolation, pgConstraintName, StorageConflictError } from './errors.ts';

export interface StageExecutionRecord {
  readonly projectId: string;
  readonly stage: string;
  readonly revision: number;
  readonly state: string;
  readonly [key: string]: unknown;
}

export interface StageRunRecord {
  readonly runId: string;
  readonly projectId: string;
  readonly stage: string;
  readonly status: string;
  readonly [key: string]: unknown;
}

export interface StageDocumentRecord {
  readonly projectId: string;
  readonly stage: string;
  readonly revision: number;
  readonly reason: string;
  readonly [key: string]: unknown;
}

export interface StageContextRecord {
  readonly projectId: string;
  readonly key: string;
  readonly version: number;
  readonly [key: string]: unknown;
}

export interface StageExecutionWrite {
  readonly expectedRevision: number;
  readonly next: StageExecutionRecord;
  readonly record: Record<string, unknown>;
}

export interface StageApprovalWrite {
  readonly projectId: string;
  readonly stage: string;
  readonly revision: number;
  readonly actor: string;
  readonly at: string;
  readonly expectedExecutionRevision?: number;
}

export interface StageStoredCommand {
  readonly projectId: string;
  readonly key: string;
  readonly actor: string;
  readonly digest: string;
  readonly response: unknown;
}

export interface DrizzleStageBatch {
  readonly executions?: readonly StageExecutionWrite[];
  readonly documents?: readonly StageDocumentRecord[];
  readonly runs?: readonly StageRunRecord[];
  readonly context?: readonly StageContextRecord[];
  readonly approval?: StageApprovalWrite;
  readonly command?: StageStoredCommand;
  readonly checkpoint?: {
    readonly contextVersion: number;
    readonly upstream: ReadonlyMap<string, number>;
  };
}

function conflict(): never {
  throw new StorageConflictError(
    'REVISION_CONFLICT',
    'The stage changed. Reload it and retry with the current revision.',
  );
}

/**
 * Drizzle PostgreSQL implementation of Userly's `StageStore` port (`server/stage-store.ts`).
 * Every mutation executes atomically in a single PostgreSQL transaction with CAS checks,
 * append-only documents/context, approval target verification, and idempotency keys.
 */
export class DrizzleStageStore {
  readonly #conn: DbConnection;

  constructor(conn: DbConnection) {
    this.#conn = conn;
  }

  async listExecutions(projectId: string): Promise<StageExecutionRecord[]> {
    const rows = await this.#conn.db
      .select({ body: stageExecutions.body })
      .from(stageExecutions)
      .where(eq(stageExecutions.projectId, projectId));
    return rows.map((r) => r.body as StageExecutionRecord);
  }

  async listRecords(projectId: string, limit: number): Promise<Record<string, unknown>[]> {
    const rows = await this.#conn.db
      .select({ body: stageRecords.body })
      .from(stageRecords)
      .where(eq(stageRecords.projectId, projectId))
      .orderBy(desc(stageRecords.id))
      .limit(limit);
    return rows.map((r) => r.body);
  }

  async getRun(projectId: string, runId: string): Promise<StageRunRecord | null> {
    const [row] = await this.#conn.db
      .select({ body: stageRuns.body })
      .from(stageRuns)
      .where(and(eq(stageRuns.projectId, projectId), eq(stageRuns.runId, runId)))
      .limit(1);
    return row ? (row.body as StageRunRecord) : null;
  }

  async listRuns(projectId: string, limit: number): Promise<StageRunRecord[]> {
    const rows = await this.#conn.db
      .select({ body: stageRuns.body })
      .from(stageRuns)
      .where(eq(stageRuns.projectId, projectId))
      .orderBy(desc(stageRuns.seq))
      .limit(limit);
    return rows.map((r) => r.body as StageRunRecord);
  }

  async listActiveRuns(): Promise<StageRunRecord[]> {
    const rows = await this.#conn.db
      .select({ body: stageRuns.body })
      .from(stageRuns)
      .where(eq(stageRuns.status, 'running'));
    return rows.map((r) => r.body as StageRunRecord);
  }

  async listDocuments(projectId: string, stage: string): Promise<StageDocumentRecord[]> {
    const rows = await this.#conn.db
      .select({ body: stageDocuments.body })
      .from(stageDocuments)
      .where(and(eq(stageDocuments.projectId, projectId), eq(stageDocuments.stage, stage)))
      .orderBy(asc(stageDocuments.revision));
    return rows.map((r) => r.body as StageDocumentRecord);
  }

  async listContext(projectId: string): Promise<StageContextRecord[]> {
    const rows = await this.#conn.db
      .select({ body: stageContext.body })
      .from(stageContext)
      .where(eq(stageContext.projectId, projectId))
      .orderBy(asc(stageContext.key), asc(stageContext.version));
    return rows.map((r) => r.body as StageContextRecord);
  }

  async approvedRevision(projectId: string, stage: string): Promise<number | null> {
    const [row] = await this.#conn.db
      .select({ revision: stageApprovals.revision })
      .from(stageApprovals)
      .where(and(eq(stageApprovals.projectId, projectId), eq(stageApprovals.stage, stage)))
      .orderBy(desc(stageApprovals.id))
      .limit(1);
    return row?.revision ?? null;
  }

  async findCommand(projectId: string, key: string): Promise<StageStoredCommand | null> {
    const [row] = await this.#conn.db
      .select({
        actor: stageCommands.actor,
        digest: stageCommands.digest,
        response: stageCommands.response,
      })
      .from(stageCommands)
      .where(and(eq(stageCommands.projectId, projectId), eq(stageCommands.key, key)))
      .limit(1);
    return row ? { projectId, key, actor: row.actor, digest: row.digest, response: row.response } : null;
  }

  async apply(projectId: string, batch: DrizzleStageBatch): Promise<void> {
    try {
      await this.#conn.db.transaction(async (tx) => {
        const canonicalRevision = async (stage: string): Promise<number | null> => {
          const [row] = await tx
            .select({ rev: max(stageDocuments.revision) })
            .from(stageDocuments)
            .where(
              and(
                eq(stageDocuments.projectId, projectId),
                eq(stageDocuments.stage, stage),
                ne(stageDocuments.reason, 'conflict_copy'),
              ),
            );
          return row?.rev ?? null;
        };

        if (batch.checkpoint) {
          const [ctxRow] = await tx
            .select({ total: count() })
            .from(stageContext)
            .where(eq(stageContext.projectId, projectId));
          if (Number(ctxRow?.total ?? 0) !== batch.checkpoint.contextVersion) conflict();

          for (const [stage, revision] of batch.checkpoint.upstream) {
            if ((await canonicalRevision(stage)) !== revision) conflict();
          }
        }

        for (const { expectedRevision, next, record } of batch.executions ?? []) {
          if (expectedRevision === 0) {
            await tx.insert(stageExecutions).values({
              projectId,
              stage: next.stage,
              revision: next.revision,
              state: next.state,
              body: next as Record<string, unknown>,
            });
          } else {
            const updated = await tx
              .update(stageExecutions)
              .set({
                revision: next.revision,
                state: next.state,
                body: next as Record<string, unknown>,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(stageExecutions.projectId, projectId),
                  eq(stageExecutions.stage, next.stage),
                  eq(stageExecutions.revision, expectedRevision),
                ),
              )
              .returning({ stage: stageExecutions.stage });
            if (updated.length !== 1) conflict();
          }
          await tx.insert(stageRecords).values({ projectId, body: record });
        }

        for (const doc of batch.documents ?? []) {
          await tx.insert(stageDocuments).values({
            projectId,
            stage: doc.stage,
            revision: doc.revision,
            reason: doc.reason,
            body: doc as Record<string, unknown>,
          });
        }

        for (const run of batch.runs ?? []) {
          const upserted = await tx
            .insert(stageRuns)
            .values({
              runId: run.runId,
              projectId,
              stage: run.stage,
              status: run.status,
              body: run as Record<string, unknown>,
            })
            .onConflictDoUpdate({
              target: stageRuns.runId,
              set: {
                status: sql`excluded.status`,
                body: sql`excluded.body`,
                updatedAt: new Date(),
              },
              where: and(
                eq(stageRuns.projectId, projectId),
                inArray(stageRuns.status, ['running', 'waiting']),
              ),
            })
            .returning({ runId: stageRuns.runId });
          if (upserted.length !== 1) conflict();
        }

        for (const item of batch.context ?? []) {
          await tx.insert(stageContext).values({
            projectId,
            key: item.key,
            version: item.version,
            body: item as Record<string, unknown>,
          });
        }

        if (batch.approval) {
          const { stage, revision, actor, at, expectedExecutionRevision } = batch.approval;
          if ((await canonicalRevision(stage)) !== revision) conflict();
          if (expectedExecutionRevision !== undefined) {
            const [execRow] = await tx
              .select({ stage: stageExecutions.stage })
              .from(stageExecutions)
              .where(
                and(
                  eq(stageExecutions.projectId, projectId),
                  eq(stageExecutions.stage, stage),
                  eq(stageExecutions.revision, expectedExecutionRevision),
                  eq(stageExecutions.state, 'FINISHED'),
                ),
              )
              .limit(1);
            if (!execRow) {
              throw new StorageConflictError(
                'APPROVAL_TARGET_CHANGED',
                'The finished stage changed before approval. Reload the current revision.',
              );
            }
          }
          await tx.insert(stageApprovals).values({
            projectId,
            stage,
            revision,
            actor,
            at: new Date(at),
          });
        }

        if (batch.command) {
          const { key, actor, digest, response } = batch.command;
          await tx.insert(stageCommands).values({
            projectId,
            key,
            actor,
            digest,
            response,
          });
        }
      });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        const constraint = pgConstraintName(error) ?? '';
        if (batch.command && constraint.includes('stage_commands')) {
          throw new StorageConflictError(
            'IDEMPOTENCY_CONFLICT',
            'This idempotency key was already used.',
            [batch.command.key],
          );
        }
        conflict();
      }
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.#conn.close();
  }
}
