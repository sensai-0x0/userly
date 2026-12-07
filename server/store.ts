// Repository boundary for workflow state. Implementations must make `commit` an atomic
// compare-and-swap on the project revision and keep idempotency keys unique per project.
import type { GateStatus, JournalEntry, PhaseId, Project } from '../src/workflow/contracts.ts';
import type { CatalogProject, NewProjectInput } from '../src/workflow/project-catalog.ts';
import { requireProjectScope, type Principal } from './auth.ts';
import { block, hold } from './errors.ts';

/** Redacted record of a denied attempt: metadata only, never payloads or participant data. */
export interface AuditRecord {
  projectId: string; actor: string; phase: PhaseId; action: string;
  status: Exclude<GateStatus, 'PASS'>; code: string; at: string;
}

export interface PageQuery { after?: number; limit?: number }

export interface WorkflowStore {
  createProject(project: Project): Promise<void>;
  findProject(id: string): Promise<Project | null>;
  findEntryByKey(projectId: string, key: string): Promise<JournalEntry | null>;
  listJournal(projectId: string, query?: PageQuery): Promise<JournalEntry[]>;
  listAudit(projectId: string, query?: PageQuery): Promise<AuditRecord[]>;
  commit(expectedRevision: number, project: Project, entry: JournalEntry): Promise<void>;
  appendAudit(record: AuditRecord): Promise<void>;
  close(): Promise<void>;
  hasProjectAccess?(id: string, principalId: string): boolean;
  createCatalogProject?(input: NewProjectInput, ownerId: string, at: string, initialize: (id: string) => Project):
    { project: CatalogProject; replayed: boolean };
}

export function requireStoredProjectScope(store: Pick<WorkflowStore, 'hasProjectAccess'>, principal: Principal, id: string) {
  requireProjectScope(principal, id);
  if (store.hasProjectAccess?.(id, principal.id) === false) {
    block('PROJECT_MEMBERSHIP_REQUIRED', 'This project is only available to its owner and members.');
  }
}

export const defaultPageSize = 100;
export const maxPageSize = 500;

export function pageSize(query?: PageQuery): number {
  return Math.min(Math.max(query?.limit ?? defaultPageSize, 1), maxPageSize);
}

export function projectExists(id: string): never {
  return hold('PROJECT_EXISTS', 'A project with this ID already exists.', [id]);
}

export function revisionConflict(): never {
  return hold('REVISION_CONFLICT', 'The project changed. Reload it and retry with the current revision.');
}

export function keyConflict(key: string): never {
  return hold('IDEMPOTENCY_CONFLICT', 'This idempotency key was already used for a different request.', [key]);
}

/** In-process store for tests and fixtures. Values are copied in and out so callers cannot alias state. */
export class MemoryStore implements WorkflowStore {
  #projects = new Map<string, Project>();
  #journal = new Map<string, JournalEntry[]>();
  #audit = new Map<string, AuditRecord[]>();

  async createProject(project: Project) {
    if (this.#projects.has(project.id)) projectExists(project.id);
    this.#projects.set(project.id, structuredClone(project));
    this.#journal.set(project.id, []);
    this.#audit.set(project.id, []);
  }

  async findProject(id: string) {
    const project = this.#projects.get(id);
    return project ? structuredClone(project) : null;
  }

  async findEntryByKey(projectId: string, key: string) {
    const entry = this.#journal.get(projectId)?.find((item) => item.key === key);
    return entry ? structuredClone(entry) : null;
  }

  async listJournal(projectId: string, query?: PageQuery) {
    const after = query?.after ?? 0;
    const entries = (this.#journal.get(projectId) ?? []).filter((item) => item.revision > after);
    return structuredClone(entries.slice(0, pageSize(query)));
  }

  async listAudit(projectId: string, query?: PageQuery) {
    const start = query?.after ?? 0;
    return structuredClone((this.#audit.get(projectId) ?? []).slice(start, start + pageSize(query)));
  }

  async commit(expectedRevision: number, project: Project, entry: JournalEntry) {
    const current = this.#projects.get(project.id);
    if (!current || current.revision !== expectedRevision) revisionConflict();
    const journal = this.#journal.get(project.id) ?? [];
    if (journal.some((item) => item.key === entry.key)) keyConflict(entry.key);
    this.#projects.set(project.id, structuredClone(project));
    this.#journal.set(project.id, [...journal, structuredClone(entry)]);
  }

  async appendAudit(record: AuditRecord) {
    this.#audit.set(record.projectId, [...(this.#audit.get(record.projectId) ?? []), { ...record }]);
  }

  async close() {}
}
