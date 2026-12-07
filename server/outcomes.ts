// Outcome measurement service (BE-M11). Scoped through the runner; only authors of synthetic fixture
// projects record values. Retries with the same key and body return the original record; reusing
// a key for a different body is refused. Measurements never change the workflow-3 project.
import { isDeepStrictEqual } from 'node:util';
import {
  isValidComparison, measurementInput, outcomeView, type OutcomeMeasurement, type OutcomesView,
} from '../src/workflow/outcomes.ts';
import type { Principal } from './auth.ts';
import { block, hold, parse } from './errors.ts';
import { DuplicateOutcomeKey, type OutcomeStore } from './outcome-store.ts';
import type { WorkflowRunner } from './runner.ts';
import { keyConflict } from './store.ts';

export interface OutcomeServiceDeps {
  readonly store: OutcomeStore;
  readonly runner: WorkflowRunner;
  readonly now?: () => string;
}

export class OutcomeService {
  readonly #store: OutcomeStore;
  readonly #runner: WorkflowRunner;
  readonly #now: () => string;

  constructor(deps: OutcomeServiceDeps) {
    this.#store = deps.store;
    this.#runner = deps.runner;
    this.#now = deps.now ?? (() => new Date().toISOString());
  }

  /** Measurements for a scoped project. The scope check runs before any read. */
  async list(principal: Principal, projectId: string): Promise<OutcomeMeasurement[]> {
    await this.#runner.getProject(principal, projectId);
    return this.#store.list(projectId);
  }

  async view(principal: Principal, projectId: string): Promise<OutcomesView> {
    const { project } = await this.#runner.getProject(principal, projectId);
    return outcomeView(project, await this.#store.list(projectId));
  }

  async record(principal: Principal, projectId: string, body: unknown): Promise<OutcomeMeasurement> {
    const { project } = await this.#runner.getProject(principal, projectId);
    if (principal.role !== 'author') block('ROLE_DENIED', 'Outcome measurements are recorded by an author.');
    if (project.mode !== 'fixture') block('RESEARCH_WRITE_UNAVAILABLE', 'This service records outcomes only for synthetic fixture projects.');
    const input = parse(measurementInput, body);
    const candidate = {
      projectId, key: input.key, metric: input.metric, value: input.value, period: input.period, source: input.source,
      attribution: input.attribution, comparisonRef: input.comparisonRef ?? null, limitations: [...input.limitations], actor: principal.id,
    };
    const prior = await this.#store.findByKey(projectId, input.key);
    if (prior) return this.#replay(prior, candidate);
    if (candidate.comparisonRef !== null && !isValidComparison(project, candidate.comparisonRef)) {
      hold('COMPARISON_NOT_FOUND', 'A controlled comparison must name an active, reviewed readout in this project.', [candidate.comparisonRef]);
    }
    try {
      return await this.#store.append({ ...candidate, recordedAt: this.#now() });
    } catch (error) {
      if (!(error instanceof DuplicateOutcomeKey)) throw error;
      const raced = await this.#store.findByKey(projectId, input.key);
      return raced ? this.#replay(raced, candidate) : keyConflict(input.key);
    }
  }

  #replay(prior: OutcomeMeasurement, candidate: Omit<OutcomeMeasurement, 'id' | 'recordedAt'>): OutcomeMeasurement {
    const { id: _id, recordedAt: _at, ...stored } = prior;
    return isDeepStrictEqual(stored, candidate) ? prior : keyConflict(candidate.key);
  }
}
