// Run orchestration: the single registered dispatcher for documentation runs. Every state change
// goes through the pure reducer; effects (context, provider, validation, persistence) happen here.
// Cancelled or superseded runs are detected by run ID and their late results are discarded.
import { documentFor, profileFor } from '../src/workflow/behaviour-registry.ts';
import type { ContextItem } from '../src/workflow/context.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { validateDocument } from '../src/workflow/document-render.ts';
import type { DocumentRevision } from '../src/workflow/documents.ts';
import type { ExecutionEventType } from '../src/workflow/execution.ts';
import { entersError, exceptionCatalogue, ResearchException } from '../src/workflow/exceptions.ts';
import { derivedFacts } from '../src/workflow/questions.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import type { ModelRef } from '../src/llm/ref.ts';
import { WorkflowError } from './errors.ts';
import { classifyFailure, type GenerationProvider } from './generation.ts';
import type { StageModel } from './stage-model.ts';
import { produceSections } from './stage-sections.ts';
import { canonical, loadSnapshot, nextRevision, stageContext, stageQuestions, upstreamDocuments, type StageSnapshot } from './stage-state.ts';
import { latestContext, type StageBatch, type StageStore } from './stage-store.ts';
import { invalidationWrites, transitionWrite } from './stage-transitions.ts';

export interface ExecutorDeps {
  readonly store: StageStore;
  readonly loadProject: (id: string) => Promise<Project | null>;
  /** Resolve the exact provider for a run's recorded model; null means deterministic. */
  readonly resolveProvider: (ref: ModelRef | null) => GenerationProvider | null;
  /** Local fixture model. For fixture projects its per-run runtime takes precedence over the catalogue. */
  readonly model?: StageModel;
  readonly now: () => string;
  readonly sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly random?: () => number;
}

class Superseded extends Error {}

const abortableSleep = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

export class StageExecutor {
  readonly #deps: ExecutorDeps;
  readonly #inflight = new Map<string, { controller: AbortController; done: Promise<void> }>();

  constructor(deps: ExecutorDeps) {
    this.#deps = deps;
  }

  launch(projectId: string, runId: string): void {
    if (this.#inflight.has(runId)) return;
    const controller = new AbortController();
    const entry = { controller, done: Promise.resolve() };
    entry.done = this.#drive(projectId, runId, controller.signal)
      .catch(() => undefined)
      .finally(() => { if (this.#inflight.get(runId) === entry) this.#inflight.delete(runId); });
    this.#inflight.set(runId, entry);
  }

  resume(projectId: string, runId: string): void {
    void this.settle(runId).then(() => this.launch(projectId, runId));
  }

  cancel(runId: string): void {
    this.#inflight.get(runId)?.controller.abort(new ResearchException('CANCELLED'));
  }

  isRunning(runId: string): boolean {
    return this.#inflight.has(runId);
  }

  /** Resolve once the run (if in flight) has stopped. For tests and graceful shutdown. */
  async settle(runId: string): Promise<void> {
    await this.#inflight.get(runId)?.done;
  }

  async idle(): Promise<void> {
    while (this.#inflight.size) await Promise.all([...this.#inflight.values()].map(({ done }) => done));
  }

  #stamp(run: RunRecord, step: RunRecord['steps'][number]['step'], outcome: 'complete' | 'failed' | 'skipped', started: number): RunRecord {
    return { ...run, steps: [...run.steps, { step, outcome, at: this.#deps.now(), durationMs: Math.max(0, Date.now() - started) }].slice(-60) };
  }

  async #snapshot(project: Project): Promise<StageSnapshot> {
    return loadSnapshot(this.#deps.store, project, this.#deps.now());
  }

  /** Apply one reducer event bound to this run, persisting the run record alongside it. */
  async #event(project: Project, run: RunRecord, type: ExecutionEventType, extra: { code?: string; failure?: 'FAILED' | 'INTERRUPTED'; message?: string } = {}) {
    const snapshot = await this.#snapshot(project);
    const current = snapshot.executions.get(run.stage)!;
    try {
      const write = transitionWrite(current, {
        type, runId: run.runId, expectedRevision: current.revision, at: this.#deps.now(),
        ...(extra.code ? { code: extra.code } : {}), ...(extra.failure ? { failure: extra.failure } : {}),
      }, { failureMessage: extra.message });
      await this.#deps.store.apply(project.id, { executions: [write], runs: [run] });
    } catch (error) {
      if (error instanceof WorkflowError && error.code === 'STALE_RUN') throw new Superseded();
      throw error;
    }
  }

  async #materialiseDerived(project: Project, snapshot: StageSnapshot): Promise<StageSnapshot> {
    const known = stageContext(snapshot);
    const history = latestContext(snapshot.context);
    const at = this.#deps.now();
    const items: ContextItem[] = derivedFacts(project).filter(({ key }) => !known.has(key)).map(({ key, value, source }) => ({
      key, projectId: project.id, value: value.slice(0, 4_000), source, version: (history.get(key)?.version ?? 0) + 1,
      classification: 'user_fact', evidenceStatus: 'none', validation: 'validated', stage: null, dependencies: [], updatedAt: at,
    }));
    if (!items.length) return snapshot;
    const stale = invalidationWrites(snapshot, at, { contextVersions: new Map(items.map(({ key, version }) => [key, version])) });
    await this.#deps.store.apply(project.id, { context: items, executions: stale });
    return this.#snapshot(project);
  }

  async #drive(projectId: string, runId: string, signal: AbortSignal): Promise<void> {
    const project = await this.#deps.loadProject(projectId);
    const run = await this.#deps.store.getRun(projectId, runId);
    if (!project || run?.status !== 'running') return;
    try {
      await this.#generate(project, run, signal);
    } catch (error) {
      await this.#fail(project, run, error, signal);
    }
  }

  async #generate(project: Project, initial: RunRecord, signal: AbortSignal): Promise<RunRecord> {
    let run = initial;
    let started = Date.now();
    const snapshot = await this.#materialiseDerived(project, await this.#snapshot(project));
    run = this.#stamp(run, 'checkpoint', 'complete', started);
    if (run.operation === 'generate_document' && stageQuestions(snapshot, run.stage).length) {
      run = { ...this.#stamp(run, 'gather_context', 'skipped', started), status: 'waiting' };
      await this.#event(project, run, 'AWAIT_INPUT');
      return run;
    }
    run = this.#stamp(run, 'gather_context', 'complete', started);
    await this.#event(project, run, 'BEGIN_GENERATION');
    started = Date.now();
    const definition = documentFor(run.stage);
    const profile = profileFor(run.stage);
    const model = project.mode === 'fixture' ? this.#deps.model : undefined;
    const runtime = model?.forRun(project, run);
    const upstream = upstreamDocuments(snapshot, run.stage);
    const documents = snapshot.documents.get(run.stage) ?? [];
    const existing = canonical(documents);
    const targets = run.operation === 'regenerate_section' && run.sectionId ? [run.sectionId]
      : definition.sections.filter(({ id }) => existing?.sections.find((section) => section.id === id)?.origin !== 'user').map(({ id }) => id);
    const outcome = await produceSections({
      projectId: project.id, definition, profile, targets, existing, operation: run.operation === 'regenerate_section' ? 'regenerate_section' : 'generate_document',
      context: stageContext(snapshot), upstream,
    }, {
      // Research projects have no external-transfer approval: only fixture projects may resolve a model provider.
      provider: runtime?.provider ?? (project.mode === 'fixture' ? this.#deps.resolveProvider(run.model) : null), corrections: runtime?.corrections, limits: runtime?.limits,
      random: this.#deps.random ?? Math.random, sleep: this.#deps.sleep ?? abortableSleep,
      onRetry: () => { run = this.#stamp(run, 'retry_wait', 'complete', Date.now()); },
    }, signal);
    if (signal.aborted) throw new Superseded();
    run = { ...this.#stamp(run, 'generate', 'complete', started), modelCalls: outcome.modelCalls, source: outcome.source };
    if (outcome.repaired) run = this.#stamp(run, 'repair', 'complete', started);
    await this.#event(project, run, 'RECEIVE_OUTPUT');
    const draft = { sections: outcome.sections, assumptions: outcome.assumptions, unknowns: outcome.unknowns };
    const validation = validateDocument(definition, draft, profile);
    run = this.#stamp(run, 'validate', validation.status === 'passed' ? 'complete' : 'failed', Date.now());
    await this.#event(project, run, 'VALIDATE_OUTPUT');
    if (validation.status === 'failed') {
      throw new ResearchException('SCHEMA_VALIDATION_FAILED', validation.findings.map(({ message }) => message).join(' ').slice(0, 480));
    }
    const checkpoint = { contextVersion: snapshot.context.length,
      upstream: new Map([...upstream.values()].map(({ stage, revision }) => [stage, revision])),
    };
    return this.#persist(project, run, draft, validation, existing, checkpoint, runtime?.taskId());
  }

  async #persist(project: Project, run: RunRecord, draft: Pick<DocumentRevision, 'sections' | 'assumptions' | 'unknowns'>,
    validation: DocumentRevision['validation'], existing: DocumentRevision | null, checkpoint: StageBatch['checkpoint'],
    taskId?: string): Promise<RunRecord> {
    const snapshot = await this.#snapshot(project);
    const documents = snapshot.documents.get(run.stage) ?? [];
    if (canonical(documents)?.revision !== existing?.revision) throw new ResearchException('REVISION_CONFLICT');
    const at = this.#deps.now();
    const document: DocumentRevision = {
      projectId: project.id, stage: run.stage, kind: documentFor(run.stage).kind, revision: nextRevision(documents),
      ...draft, evidenceRefs: existing?.evidenceRefs ?? [], validation,
      reason: run.operation === 'regenerate_section' ? 'regenerated_section' : run.steps.some(({ step }) => step === 'repair') ? 'repaired' : 'generated',
      author: run.actor, runId: run.runId, createdAt: at,
    };
    const current = snapshot.executions.get(run.stage)!;
    let complete;
    try {
      complete = transitionWrite(current, { type: 'COMPLETE', runId: run.runId, expectedRevision: current.revision, at },
        { documentValidation: 'passed', documentRevision: document.revision });
    } catch (error) {
      if (error instanceof WorkflowError && error.code === 'STALE_RUN') throw new Superseded();
      throw error;
    }
    const inputRevisions = Object.assign({}, ...document.sections.map((section) => section.inputRevisions));
    const finished: RunRecord = { ...this.#stamp(run, 'persist', 'complete', Date.now()), status: 'succeeded', finishedAt: at, inputRevisions };
    const stale = invalidationWrites(snapshot, at, { executions: new Map([[run.stage, complete.next]]), documents: [document] });
    await this.#deps.store.apply(project.id, {
      executions: [complete, ...stale], documents: [document], runs: [this.#stamp(finished, 'complete', 'complete', Date.now())],
      checkpoint, modelTaskId: taskId,
    });
    return finished;
  }

  async #fail(project: Project, run: RunRecord, error: unknown, signal: AbortSignal): Promise<void> {
    const latest = (await this.#deps.store.getRun(project.id, run.runId)) ?? run;
    run = latest;
    const at = this.#deps.now();
    if (error instanceof Superseded || signal.aborted) {
      if (latest.status === 'running' || latest.status === 'waiting') {
        await this.#deps.store.apply(project.id, { runs: [{ ...run, status: signal.aborted ? 'cancelled' : 'superseded', finishedAt: at }] });
      }
      return;
    }
    if (latest.status !== 'running' && latest.status !== 'waiting') return;
    const code = error instanceof WorkflowError && error.code === 'REVISION_CONFLICT' ? 'REVISION_CONFLICT' : classifyFailure(error, signal);
    if (!entersError(code)) {
      // A hold (e.g. the document changed during the run) is not a failure: stop cleanly and keep the checkpoint.
      const superseded: RunRecord = { ...run, status: 'superseded', finishedAt: at,
        error: { code, message: 'The document changed while this run was in progress, so its result was discarded.' } };
      await this.#stop(project, superseded, 'CANCEL', { code });
      return;
    }
    const message = exceptionCatalogue[code].userMessage;
    const failed: RunRecord = { ...run, status: 'failed', finishedAt: at, error: { code, message: message.slice(0, 500) } };
    await this.#stop(project, failed, 'FAIL', { code, message });
  }

  /** Apply a terminal event for this run; if the stage has moved on, only record the run outcome. */
  async #stop(project: Project, run: RunRecord, type: 'FAIL' | 'CANCEL', extra: { code: string; message?: string; failure?: 'INTERRUPTED' }) {
    try {
      await this.#event(project, run, type, extra);
    } catch {
      const latest = await this.#deps.store.getRun(project.id, run.runId);
      if (!latest || latest.status === 'running' || latest.status === 'waiting') await this.#deps.store.apply(project.id, { runs: [run] });
    }
  }

  /** On startup: runs left `running` by a lost process become ERROR/INTERRUPTED (base.md §17). */
  async recoverInterrupted(): Promise<number> {
    let recovered = 0;
    for (const run of await this.#deps.store.listActiveRuns()) {
      if (this.isRunning(run.runId)) continue;
      const project = await this.#deps.loadProject(run.projectId);
      if (!project) continue;
      const interrupted: RunRecord = { ...run, status: 'interrupted', finishedAt: this.#deps.now(),
        error: { code: 'UNEXPECTED_ERROR', message: 'The service stopped while this run was in progress.' } };
      try {
        await this.#event(project, interrupted, 'FAIL', { code: 'UNEXPECTED_ERROR', failure: 'INTERRUPTED', message: interrupted.error!.message });
      } catch {
        await this.#deps.store.apply(project.id, { runs: [interrupted] });
      }
      recovered += 1;
    }
    return recovered;
  }
}
