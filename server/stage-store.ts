// Repository boundary for documentation state: stage executions, runs, document revisions,
// context items, approvals and idempotent stage commands. Every write goes through `apply`, an
// atomic unit of work. Execution writes are compare-and-swap on the stage revision; documents
// and context are append-only. Kept outside the research project body (ADR 0003, D-2).
import type { ContextItem } from '../src/workflow/context.ts';
import type { DocumentRevision } from '../src/workflow/documents.ts';
import type { ExecutionRecord, StageExecution } from '../src/workflow/execution.ts';
import type { LifecycleStage } from '../src/workflow/lifecycle.ts';
import type { InterviewProposal, InterviewTurn } from '../src/workflow/interview.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import { hold } from './errors.ts';

export interface ExecutionWrite { expectedRevision: number; next: StageExecution; record: ExecutionRecord }
export interface Approval {
  projectId: string; stage: LifecycleStage; revision: number; actor: string; at: string;
  expectedExecutionRevision?: number;
}
export interface StoredCommand { projectId: string; key: string; actor: string; digest: string; response: unknown }

export interface StageBatch {
  executions?: readonly ExecutionWrite[];
  documents?: readonly DocumentRevision[];
  runs?: readonly RunRecord[];
  context?: readonly ContextItem[];
  approval?: Approval;
  command?: StoredCommand;
  /** Interview turns: append-only, unique by sequence within a project. */
  turns?: readonly InterviewTurn[];
  /** Interview proposal versions: append-only, unique by (id, version). */
  proposals?: readonly InterviewProposal[];
  modelTaskId?: string;
  checkpoint?: { contextVersion: number; upstream: ReadonlyMap<LifecycleStage, number> };
}

export interface StageStore {
  listExecutions(projectId: string): Promise<StageExecution[]>;
  listRecords(projectId: string, limit: number): Promise<ExecutionRecord[]>;
  getRun(projectId: string, runId: string): Promise<RunRecord | null>;
  listRuns(projectId: string, limit: number): Promise<RunRecord[]>;
  listActiveRuns(): Promise<RunRecord[]>;
  listDocuments(projectId: string, stage: LifecycleStage): Promise<DocumentRevision[]>;
  listContext(projectId: string): Promise<ContextItem[]>;
  approvedRevision(projectId: string, stage: LifecycleStage): Promise<number | null>;
  findCommand(projectId: string, key: string): Promise<StoredCommand | null>;
  /** The newest `limit` interview turns, oldest first, optionally for one stage. */
  listTurns(projectId: string, limit: number, stage?: LifecycleStage): Promise<InterviewTurn[]>;
  /** Every interview proposal version, oldest first. */
  listProposals(projectId: string): Promise<InterviewProposal[]>;
  apply(projectId: string, batch: StageBatch): Promise<void>;
  close(): Promise<void>;
}

export function stageConflict(): never {
  return hold('REVISION_CONFLICT', 'The stage changed. Reload it and retry with the current revision.');
}

/** Latest version of each context key. */
export function latestContext(items: readonly ContextItem[]): Map<string, ContextItem> {
  const latest = new Map<string, ContextItem>();
  for (const item of items) if ((latest.get(item.key)?.version ?? 0) < item.version) latest.set(item.key, item);
  return latest;
}

/** In-process store for tests. Values are copied in and out so callers cannot alias state. */
export class MemoryStageStore implements StageStore {
  #executions = new Map<string, StageExecution>();
  #records: ExecutionRecord[] = [];
  #runs = new Map<string, RunRecord>();
  #documents: DocumentRevision[] = [];
  #context: ContextItem[] = [];
  #approvals: Approval[] = [];
  #commands = new Map<string, StoredCommand>();
  #turns: InterviewTurn[] = [];
  #proposals: InterviewProposal[] = [];

  async listExecutions(projectId: string) {
    return structuredClone([...this.#executions.values()].filter((item) => item.projectId === projectId));
  }

  async listRecords(projectId: string, limit: number) {
    return structuredClone(this.#records.filter((item) => item.projectId === projectId).slice(-limit).reverse());
  }

  async getRun(projectId: string, runId: string) {
    const run = this.#runs.get(runId);
    return run && run.projectId === projectId ? structuredClone(run) : null;
  }

  async listRuns(projectId: string, limit: number) {
    return structuredClone([...this.#runs.values()].filter((run) => run.projectId === projectId).slice(-limit).reverse());
  }

  async listActiveRuns() {
    return structuredClone([...this.#runs.values()].filter((run) => run.status === 'running'));
  }

  async listDocuments(projectId: string, stage: LifecycleStage) {
    return structuredClone(this.#documents.filter((item) => item.projectId === projectId && item.stage === stage));
  }

  async listContext(projectId: string) {
    return structuredClone(this.#context.filter((item) => item.projectId === projectId));
  }

  async approvedRevision(projectId: string, stage: LifecycleStage) {
    return this.#approvals.filter((item) => item.projectId === projectId && item.stage === stage).at(-1)?.revision ?? null;
  }

  async findCommand(projectId: string, key: string) {
    const command = this.#commands.get(projectId + '/' + key);
    return command ? structuredClone(command) : null;
  }

  async listTurns(projectId: string, limit: number, stage?: LifecycleStage) {
    return structuredClone(this.#turns.filter((item) => item.projectId === projectId && (!stage || item.stage === stage)).slice(-limit));
  }

  async listProposals(projectId: string) {
    return structuredClone(this.#proposals.filter((item) => item.projectId === projectId));
  }

  async apply(projectId: string, batch: StageBatch) {
    if (batch.modelTaskId) throw new Error('Model runs require the shared SQLite store.');
    if (batch.checkpoint) {
      if (this.#context.filter((item) => item.projectId === projectId).length !== batch.checkpoint.contextVersion) stageConflict();
      for (const [stage, revision] of batch.checkpoint.upstream) {
        const current = this.#documents.filter((item) => item.projectId === projectId && item.stage === stage && item.reason !== 'conflict_copy').at(-1);
        if (current?.revision !== revision) stageConflict();
      }
    }
    const revisions = new Map<string, number>();
    for (const write of batch.executions ?? []) {
      const key = projectId + '/' + write.next.stage;
      const current = revisions.get(key) ?? this.#executions.get(key)?.revision ?? 0;
      if (current !== write.expectedRevision) stageConflict();
      revisions.set(key, write.next.revision);
    }
    for (const document of batch.documents ?? []) {
      if (this.#documents.some((item) => item.projectId === projectId && item.stage === document.stage && item.revision === document.revision)) {
        stageConflict();
      }
    }
    for (const item of batch.context ?? []) {
      if (this.#context.some((other) => other.projectId === projectId && other.key === item.key && other.version === item.version)) stageConflict();
    }
    if (batch.approval) {
      const { stage, revision, expectedExecutionRevision } = batch.approval;
      const latest = this.#documents.filter((item) => item.projectId === projectId && item.stage === stage && item.reason !== 'conflict_copy').at(-1);
      if (latest?.revision !== revision) stageConflict();
      const execution = this.#executions.get(projectId + '/' + stage);
      if (expectedExecutionRevision !== undefined && (execution?.revision !== expectedExecutionRevision || execution.state !== 'FINISHED')) {
        hold('APPROVAL_TARGET_CHANGED', 'The finished stage changed before approval. Reload the current revision.');
      }
    }
    for (const turn of batch.turns ?? []) {
      if (this.#turns.some((other) => other.projectId === projectId && other.seq === turn.seq)) stageConflict();
    }
    for (const proposal of batch.proposals ?? []) {
      if (this.#proposals.some((other) => other.projectId === projectId && other.id === proposal.id && other.version === proposal.version)) {
        stageConflict();
      }
    }
    if (batch.command && this.#commands.has(projectId + '/' + batch.command.key)) {
      hold('IDEMPOTENCY_CONFLICT', 'This idempotency key was already used.', [batch.command.key]);
    }
    for (const write of batch.executions ?? []) {
      this.#executions.set(projectId + '/' + write.next.stage, structuredClone(write.next));
      this.#records.push(structuredClone(write.record));
    }
    this.#documents.push(...structuredClone([...(batch.documents ?? [])]));
    for (const run of batch.runs ?? []) this.#runs.set(run.runId, structuredClone(run));
    this.#context.push(...structuredClone([...(batch.context ?? [])]));
    if (batch.approval) this.#approvals.push({ ...batch.approval });
    if (batch.command) this.#commands.set(projectId + '/' + batch.command.key, structuredClone(batch.command));
    this.#turns.push(...structuredClone([...(batch.turns ?? [])]));
    this.#proposals.push(...structuredClone([...(batch.proposals ?? [])]));
  }

  async close() {}
}
