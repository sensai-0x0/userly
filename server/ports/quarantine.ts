// Quarantine port (RF-07; master prompt "Shared data processing" step 7). Authorised but unmapped or
// invalid originals are kept with controlled access instead of being discarded: only a scoped
// reviewer can read them. Prohibited fields never reach this store (the pipeline excludes them).
import type { Principal } from '../auth.ts';
import type { QuarantineItem } from '../processing/pipeline.ts';

export interface QuarantineScope { readonly tenantId: string; readonly projectId: string }
export interface QuarantinedValue { readonly value: unknown; readonly reason: QuarantineItem['reason'] }

export interface QuarantineStore {
  put(scope: QuarantineScope, items: readonly QuarantineItem[]): Promise<void>;
  read(tenantId: string, projectId: string, rawRef: string, principal: Principal): Promise<QuarantinedValue | null>;
  list(tenantId: string, projectId: string, principal: Principal): Promise<QuarantineItem[]>;
}

function authorise(principal: Principal, projectId: string): void {
  const scoped = principal.projects === '*' || principal.projects.includes(projectId);
  if (principal.role !== 'reviewer' || !scoped) throw new Error('QUARANTINE_ACCESS_DENIED: only a scoped reviewer can read quarantined content.');
}

export class MemoryQuarantineStore implements QuarantineStore {
  readonly #items = new Map<string, QuarantineItem & QuarantineScope>();

  async put(scope: QuarantineScope, items: readonly QuarantineItem[]): Promise<void> {
    // Idempotent by raw reference: a retried run cannot duplicate or overwrite an original.
    for (const item of items) {
      const key = JSON.stringify([scope.tenantId, scope.projectId, item.rawRef]);
      if (!this.#items.has(key)) this.#items.set(key, structuredClone({ ...item, ...scope }));
    }
  }

  async read(tenantId: string, projectId: string, rawRef: string, principal: Principal): Promise<QuarantinedValue | null> {
    authorise(principal, projectId);
    const item = this.#items.get(JSON.stringify([tenantId, projectId, rawRef]));
    return item ? { value: structuredClone(item.value), reason: item.reason } : null;
  }

  async list(tenantId: string, projectId: string, principal: Principal): Promise<QuarantineItem[]> {
    authorise(principal, projectId);
    return [...this.#items.values()].filter((item) => item.tenantId === tenantId && item.projectId === projectId)
      .map(({ rawRef, source, value, reason }) => structuredClone({ rawRef, source, value, reason }));
  }
}
