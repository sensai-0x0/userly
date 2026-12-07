// Repository boundary for outcome measurements (outcome-1). Append-only, idempotent per project and
// key. Runtime-neutral: the node:sqlite adapter lives in outcome-sqlite-store.ts so modules that only
// need the port (and the Bun-hosted `api/` tests that load the workflow server) never load SQLite.
import { outcomeMeasurement, type OutcomeMeasurement } from '../src/workflow/outcomes.ts';

export interface OutcomeStore {
  list(projectId: string): Promise<OutcomeMeasurement[]>;
  findByKey(projectId: string, key: string): Promise<OutcomeMeasurement | null>;
  /** Appends with the next per-project sequence. Rejects a duplicate key. */
  append(record: Omit<OutcomeMeasurement, 'id'>): Promise<OutcomeMeasurement>;
  close(): Promise<void>;
}

export class DuplicateOutcomeKey extends Error {
  constructor() {
    super('This outcome key is already recorded.');
    this.name = 'DuplicateOutcomeKey';
  }
}

export class MemoryOutcomeStore implements OutcomeStore {
  #records: OutcomeMeasurement[] = [];

  async list(projectId: string) {
    return structuredClone(this.#records.filter((item) => item.projectId === projectId));
  }

  async findByKey(projectId: string, key: string) {
    const found = this.#records.find((item) => item.projectId === projectId && item.key === key);
    return found ? structuredClone(found) : null;
  }

  async append(record: Omit<OutcomeMeasurement, 'id'>) {
    if (await this.findByKey(record.projectId, record.key)) throw new DuplicateOutcomeKey();
    const sequence = this.#records.filter((item) => item.projectId === record.projectId).length + 1;
    const stored = outcomeMeasurement.parse({ ...record, id: 'm-' + sequence });
    this.#records = [...this.#records, stored];
    return structuredClone(stored);
  }

  async close() {}
}
