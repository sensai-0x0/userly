// Change-set persistence port (RF-07). Applies an approved change set atomically per target with an
// expected-version check, and is idempotent by the change set's idempotency key so a retry or replay
// never writes twice. The memory adapter backs tests and fixtures; production adapters implement
// the same port (see packages/db).
import { changeSet as changeSetSchema, type ChangeSet } from '../../src/workflow/capability-contracts.ts';
import { WorkflowError } from '../errors.ts';

export interface ChangeScope { readonly tenantId: string; readonly projectId: string }
export interface AppliedChange { readonly revision: number; readonly replayed: boolean }
export interface StoredRecord { readonly version: number; readonly fields: Readonly<Record<string, unknown>> }

export interface ChangeSetStore {
  apply(scope: ChangeScope, changeSet: ChangeSet): Promise<AppliedChange>;
  read(tenantId: string, projectId: string, entity: string, id: string): Promise<StoredRecord | null>;
}

const recordKey = (tenantId: string, projectId: string, entity: string, id: string) => JSON.stringify([tenantId, projectId, entity, id]);

export class MemoryChangeSetStore implements ChangeSetStore {
  readonly #records = new Map<string, StoredRecord>();
  readonly #applied = new Map<string, AppliedChange>();

  async apply(scope: ChangeScope, input: ChangeSet): Promise<AppliedChange> {
    const change = changeSetSchema.parse(input);
    const key = JSON.stringify([scope.tenantId, scope.projectId, change.idempotencyKey]);
    const prior = this.#applied.get(key);
    if (prior) return { ...prior, replayed: true };
    for (const target of change.targets) {
      const current = this.#records.get(recordKey(scope.tenantId, scope.projectId, target.entity, target.id));
      if ((current?.version ?? 0) !== target.expectedVersion) {
        throw new WorkflowError(409, 'VERSION_CONFLICT', 'The target changed since the change set was prepared.');
      }
    }
    let revision = 0;
    for (const target of change.targets) {
      const recordId = recordKey(scope.tenantId, scope.projectId, target.entity, target.id);
      const current = this.#records.get(recordId);
      const fields = change.operations.filter((operation) => operation.targetId === target.id)
        .reduce((merged, operation) => ({ ...merged, ...operation.fields }), current?.fields ?? {});
      revision = target.expectedVersion + 1;
      this.#records.set(recordId, { version: revision, fields: structuredClone(fields) });
    }
    const applied = { revision, replayed: false };
    this.#applied.set(key, applied);
    return applied;
  }

  async read(tenantId: string, projectId: string, entity: string, id: string): Promise<StoredRecord | null> {
    const record = this.#records.get(recordKey(tenantId, projectId, entity, id));
    return record ? structuredClone(record) : null;
  }
}
