import { and, asc, eq, gt } from 'drizzle-orm';
import type { DbConnection } from '../client.ts';
import { audit, journal, projects } from '../schema/workflow.ts';
import { isPgUniqueViolation, StorageConflictError } from './errors.ts';

export interface WorkflowPageQuery {
  after?: number;
  limit?: number;
}

export interface WorkflowProjectRecord {
  readonly id: string;
  readonly revision: number;
  readonly mode?: string;
  readonly [key: string]: unknown;
}

export interface WorkflowJournalRecord {
  readonly revision: number;
  readonly key: string;
  readonly [key: string]: unknown;
}

export interface WorkflowAuditRecord {
  readonly projectId: string;
  readonly actor: string;
  readonly phase: string;
  readonly action: string;
  readonly status: string;
  readonly code: string;
  readonly at: string;
}

function clampPageSize(query?: WorkflowPageQuery): number {
  return Math.min(Math.max(query?.limit ?? 100, 1), 500);
}

/**
 * Drizzle PostgreSQL implementation of Userly's `WorkflowStore` port (`server/store.ts`).
 * Enforces atomic compare-and-swap on `workflow.projects.revision` and per-project
 * unique idempotency keys in `workflow.journal`.
 */
export class DrizzleWorkflowStore<
  TProject extends WorkflowProjectRecord = WorkflowProjectRecord,
  TJournal extends WorkflowJournalRecord = WorkflowJournalRecord,
  TAudit extends WorkflowAuditRecord = WorkflowAuditRecord,
> {
  readonly #conn: DbConnection;

  constructor(conn: DbConnection) {
    this.#conn = conn;
  }

  async createProject(project: TProject): Promise<void> {
    try {
      await this.#conn.db.insert(projects).values({
        id: project.id,
        revision: project.revision,
        mode: typeof project.mode === 'string' ? project.mode : 'fixture',
        body: project as Record<string, unknown>,
      });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        throw new StorageConflictError(
          'PROJECT_EXISTS',
          'A project with this ID already exists.',
          [project.id],
        );
      }
      throw error;
    }
  }

  async findProject(id: string): Promise<TProject | null> {
    const [row] = await this.#conn.db
      .select({ body: projects.body })
      .from(projects)
      .where(eq(projects.id, id))
      .limit(1);
    return row ? (row.body as TProject) : null;
  }

  async findEntryByKey(projectId: string, key: string): Promise<TJournal | null> {
    const [row] = await this.#conn.db
      .select({ body: journal.body })
      .from(journal)
      .where(and(eq(journal.projectId, projectId), eq(journal.key, key)))
      .limit(1);
    return row ? (row.body as TJournal) : null;
  }

  async listJournal(projectId: string, query?: WorkflowPageQuery): Promise<TJournal[]> {
    const rows = await this.#conn.db
      .select({ body: journal.body })
      .from(journal)
      .where(and(eq(journal.projectId, projectId), gt(journal.revision, query?.after ?? 0)))
      .orderBy(asc(journal.revision))
      .limit(clampPageSize(query));
    return rows.map((r) => r.body as TJournal);
  }

  async listAudit(projectId: string, query?: WorkflowPageQuery): Promise<TAudit[]> {
    const rows = await this.#conn.db
      .select({
        projectId: audit.projectId,
        actor: audit.actor,
        phase: audit.phase,
        action: audit.action,
        status: audit.status,
        code: audit.code,
        at: audit.at,
      })
      .from(audit)
      .where(eq(audit.projectId, projectId))
      .orderBy(asc(audit.id))
      .limit(clampPageSize(query))
      .offset(query?.after ?? 0);

    return rows.map((r) => ({
      projectId: r.projectId,
      actor: r.actor,
      phase: r.phase,
      action: r.action,
      status: r.status,
      code: r.code,
      at: r.at.toISOString(),
    })) as TAudit[];
  }

  async commit(expectedRevision: number, project: TProject, entry: TJournal): Promise<void> {
    await this.#conn.db.transaction(async (tx) => {
      const updated = await tx
        .update(projects)
        .set({
          revision: project.revision,
          mode: typeof project.mode === 'string' ? project.mode : 'fixture',
          body: project as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(and(eq(projects.id, project.id), eq(projects.revision, expectedRevision)))
        .returning({ id: projects.id });

      if (updated.length !== 1) {
        throw new StorageConflictError(
          'REVISION_CONFLICT',
          'The project changed. Reload it and retry with the current revision.',
        );
      }

      try {
        await tx.insert(journal).values({
          projectId: project.id,
          revision: entry.revision,
          key: entry.key,
          body: entry as Record<string, unknown>,
        });
      } catch (error) {
        if (isPgUniqueViolation(error)) {
          throw new StorageConflictError(
            'IDEMPOTENCY_CONFLICT',
            'This idempotency key was already used for a different request.',
            [entry.key],
          );
        }
        throw error;
      }
    });
  }

  async appendAudit(record: TAudit): Promise<void> {
    await this.#conn.db.insert(audit).values({
      projectId: record.projectId,
      actor: record.actor,
      phase: record.phase,
      action: record.action,
      status: record.status,
      code: record.code,
      at: new Date(record.at),
    });
  }

  async close(): Promise<void> {
    await this.#conn.close();
  }
}
