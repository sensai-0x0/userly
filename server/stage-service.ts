// Stage documentation service: project-scoped, role-checked, idempotent commands over the pure
// reducer. One dispatcher (StageExecutor) runs generation. Research gates are not touched here.
import { randomUUID } from 'node:crypto';
import { documentFor, profileFor } from '../src/workflow/behaviour-registry.ts';
import { stageEnhancement } from '../src/workflow/enhancement.ts';
import { fence, globalPolicy } from '../src/workflow/instructions.ts';
import { policyOf } from '../src/workflow/exceptions.ts';
import { validateDocument } from '../src/workflow/document-render.ts';
import { toMarkdown, type DocumentRevision } from '../src/workflow/documents.ts';
import type { ExecutionEventType, StageExecution } from '../src/workflow/execution.ts';
import { lifecycleStage, lifecycleStages, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import { enhancementInput, enhancementOutput, type EnhancementResponse, provideInputInput, regenerateSectionInput, stageCommandInput } from '../src/workflow/stage-http-contracts.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { requireProjectScope, type Principal } from './auth.ts';
import { hashPayload } from './digest.ts';
import { block, hold, notFound, parse, WorkflowError } from './errors.ts';
import { classifyFailure, type GenerationProvider } from './generation.ts';
import { StageExecutor } from './stage-executor.ts';
import { buildStageView, canonical, loadSnapshot, missingPrerequisites, type GenerationInfo, type StageSnapshot } from './stage-state.ts';
import type { StageBatch, StageStore } from './stage-store.ts';
import { invalidationWrites, transitionWrite } from './stage-transitions.ts';
import type { WorkflowStore } from './store.ts';
import { keyConflict } from './store.ts';

export interface StageServiceDeps {
  readonly store: StageStore;
  readonly projects: Pick<WorkflowStore, 'findProject'>;
  readonly provider: GenerationProvider | null;
  readonly enhancementProvider?: GenerationProvider | null;
  readonly now?: () => string;
  readonly sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly random?: () => number;
}

type Outcome = { batch: StageBatch; response?: Record<string, unknown>; after?: () => void };
type Handler = (snapshot: StageSnapshot, current: StageExecution, at: string) => Promise<Outcome> | Outcome;

export class StageService {
  readonly store: StageStore;
  readonly executor: StageExecutor;
  readonly #projects: StageServiceDeps['projects'];
  readonly #provider: GenerationProvider | null;
  readonly #now: () => string;
  readonly #enhancementProvider: GenerationProvider | null;
  readonly #enhancementsInFlight = new Set<string>();

  constructor(deps: StageServiceDeps) {
    this.store = deps.store;
    this.#projects = deps.projects;
    this.#provider = deps.provider;
    this.#enhancementProvider = deps.enhancementProvider ?? null;
    this.#now = deps.now ?? (() => new Date().toISOString());
    this.executor = new StageExecutor({
      store: deps.store, provider: deps.provider, now: this.#now, sleep: deps.sleep, random: deps.random,
      loadProject: (id) => deps.projects.findProject(id),
    });
  }

  get generation(): GenerationInfo {
    return this.#provider ? { provider: this.#provider.name, source: 'model' } : { provider: 'Deterministic templates', source: 'deterministic' };
  }

  async project(principal: Principal, id: string): Promise<Project> {
    requireProjectScope(principal, id);
    return (await this.#projects.findProject(id)) ?? notFound('PROJECT_NOT_FOUND', 'No project has this ID.');
  }

  async snapshot(principal: Principal, id: string): Promise<StageSnapshot> {
    return loadSnapshot(this.store, await this.project(principal, id), this.#now());
  }

  async workspace(principal: Principal, id: string) {
    const snapshot = await this.snapshot(principal, id);
    return {
      projectId: id, contextVersion: snapshot.context.length,
      stages: lifecycleStages.map((stage) => buildStageView(snapshot, stage, this.generation)),
    };
  }

  async stage(principal: Principal, id: string, stage: LifecycleStage) {
    return buildStageView(await this.snapshot(principal, id), stage, this.generation);
  }

  /** An explicit, read-only preview. Keep the document, approvals and execution state intact. */
  async enhance(principal: Principal, id: string, stageId: string, body: unknown, signal: AbortSignal): Promise<EnhancementResponse> {
    const stage = parse(lifecycleStage, stageId);
    const input = parse(enhancementInput, body);
    if (principal.role !== 'author') block('ROLE_DENIED', 'Ask a project author to enhance the draft.');
    const project = await this.project(principal, id);
    if (project.mode !== 'fixture') block('FIXTURE_REQUIRED', 'Enhancement is available in synthetic fixtures.');
    const document = canonical(await this.store.listDocuments(id, stage));
    if (!document) notFound('DOCUMENT_NOT_FOUND', 'Create a stage document before enhancing it.');
    if (document.revision !== input.documentRevision) hold('REVISION_CONFLICT', 'The document changed. Reload it before enhancing.');
    const provider = this.#enhancementProvider;
    if (!provider) hold('MODEL_UNAVAILABLE', 'Set up a local model in Settings → Application to enhance this draft.');

    const sections = document.sections.filter(({ body }) => body.trim());
    if (!sections.length) hold('EMPTY_DOCUMENT', 'Add text to the stage document before enhancing it.');
    const profile = profileFor(stage);
    const user = fence('draft_sections', sections.map(({ id, title, body }) => ({ id, title, body })));
    if (user.length > profile.modelCallBudget.maxContextChars) hold('DOCUMENT_TOO_LONG', 'This draft is too long for an enhancement preview.');
    const key = id + ':' + stage;
    if (this.#enhancementsInFlight.has(key)) hold('ENHANCEMENT_ACTIVE', 'An enhancement is already running for this stage.');
    const deadline = AbortSignal.timeout(45_000);
    const requestSignal = AbortSignal.any([signal, deadline]);
    this.#enhancementsInFlight.add(key);
    let result: unknown;
    try {
      requestSignal.throwIfAborted();
      result = await provider.generate({
        system: [globalPolicy, stageEnhancement[stage].instruction,
          'Preserve facts and evidence IDs. Return exactly one rewrite for each provided section ID in {"sections":[{"id":string,"body":string}]}.'].join('\n'),
        user, maxOutputTokens: 4096,
      }, requestSignal);
      requestSignal.throwIfAborted();
    } catch (error) {
      const code = deadline.aborted ? 'MODEL_TIMEOUT' : classifyFailure(error, signal);
      const message = code === 'MODEL_UNAVAILABLE'
        ? 'Could not reach the local model. Check that Ollama is running with the configured model.' : policyOf(code).userMessage;
      throw new WorkflowError(policyOf(code).httpStatus, code, message);
    } finally {
      this.#enhancementsInFlight.delete(key);
    }
    const output = enhancementOutput.safeParse(result);
    if (!output.success || output.data.sections.length !== sections.length ||
        !sections.every(({ id }) => output.data.sections.some((section) => section.id === id))) {
      throw new WorkflowError(422, 'INVALID_MODEL_OUTPUT', 'The preview did not match the original sections.');
    }
    if (canonical(await this.store.listDocuments(id, stage))?.revision !== input.documentRevision) {
      hold('REVISION_CONFLICT', 'The document changed during enhancement. Reload it before trying again.');
    }
    return { ...output.data, documentRevision: document.revision };
  }

  /** Idempotent, revision-checked command. Replays return the current stage with `replayed: true`. */
  async command(principal: Principal, id: string, stageId: string, name: string, body: unknown, handler: Handler,
    options: { keyed?: { key: string; expectedRevision?: number } } = {}) {
    const stage = parse(lifecycleStage, stageId);
    if (principal.role !== 'author') block('ROLE_DENIED', 'Documentation commands are issued by an author.');
    const project = await this.project(principal, id);
    const keyed = options.keyed ?? parse(stageCommandInput, body);
    const { key: _key, ...rest } = (body ?? {}) as Record<string, unknown>;
    const digest = hashPayload({ stage, name, body: rest });
    const prior = await this.store.findCommand(id, keyed.key);
    if (prior) {
      if (prior.actor !== principal.id || prior.digest !== digest) keyConflict(keyed.key);
      return { ...(prior.response as Record<string, unknown>), stage: await this.stage(principal, id, stage), replayed: true };
    }
    const at = this.#now();
    const snapshot = await loadSnapshot(this.store, project, at);
    const current = snapshot.executions.get(stage)!;
    if (keyed.expectedRevision !== undefined && keyed.expectedRevision !== current.revision) {
      hold('REVISION_CONFLICT', 'The stage changed. Reload it and retry with the current revision.');
    }
    const outcome = await handler(snapshot, current, at);
    const response = outcome.response ?? {};
    await this.store.apply(id, { ...outcome.batch, command: { projectId: id, key: keyed.key, actor: principal.id, digest, response } });
    outcome.after?.();
    return { ...response, stage: await this.stage(principal, id, stage), replayed: false };
  }

  #write(current: StageExecution, type: ExecutionEventType, at: string, runId: string | null, guards = {}) {
    return transitionWrite(current, { type, runId, expectedRevision: current.revision, at }, guards);
  }

  #run(snapshot: StageSnapshot, stage: LifecycleStage, principal: Principal, key: string, at: string,
    operation: RunRecord['operation'], sectionId: string | null): RunRecord {
    return {
      runId: 'run_' + randomUUID(), projectId: snapshot.project.id, stage, operation, sectionId, status: 'running', attempts: 1,
      modelCalls: 0, provider: this.generation.provider, source: this.generation.source, inputRevisions: {},
      checkpointRevision: canonical(snapshot.documents.get(stage) ?? [])?.revision ?? null,
      idempotencyKey: key, actor: principal.id, startedAt: at, finishedAt: null, error: null, steps: [],
    };
  }

  start(principal: Principal, id: string, stage: string, body: unknown) {
    const { key } = parse(stageCommandInput, body);
    return this.command(principal, id, stage, 'start', body, (snapshot, current, at) => {
      const run = this.#run(snapshot, current.stage, principal, key, at, 'generate_document', null);
      const missing = missingPrerequisites(snapshot, current.stage);
      const write = this.#write(current, 'START', at, run.runId, { prerequisitesMet: missing.length === 0, missingPrerequisites: missing });
      return { batch: { executions: [write], runs: [run] }, response: { run }, after: () => this.executor.launch(id, run.runId) };
    });
  }

  retry(principal: Principal, id: string, stage: string, body: unknown) {
    const { key } = parse(stageCommandInput, body);
    return this.command(principal, id, stage, 'retry', body, async (snapshot, current, at) => {
      const previous = (await this.store.listRuns(id, 50)).find((item) => item.stage === current.stage);
      const run = { ...this.#run(snapshot, current.stage, principal, key, at, previous?.operation ?? 'generate_document', previous?.sectionId ?? null),
        attempts: current.attempts + 1 };
      const write = this.#write(current, 'RETRY', at, run.runId);
      return { batch: { executions: [write], runs: [run] }, response: { run }, after: () => this.executor.launch(id, run.runId) };
    });
  }

  cancel(principal: Principal, id: string, stage: string, body: unknown) {
    return this.command(principal, id, stage, 'cancel', body, async (_snapshot, current, at) => {
      const run = current.runId ? await this.store.getRun(id, current.runId) : null;
      const write = this.#write(current, 'CANCEL', at, null);
      const runs = run ? [{ ...run, status: 'cancelled' as const, finishedAt: at }] : [];
      return { batch: { executions: [write], runs }, after: () => { if (run) this.executor.cancel(run.runId); } };
    });
  }

  simple(principal: Principal, id: string, stage: string, body: unknown, type: 'RESET' | 'REOPEN') {
    return this.command(principal, id, stage, type.toLowerCase(), body, (_snapshot, current, at) =>
      ({ batch: { executions: [this.#write(current, type, at, null)] } }));
  }

  provideInput(principal: Principal, id: string, stage: string, body: unknown) {
    const input = parse(provideInputInput, body);
    return this.command(principal, id, stage, 'input', body, async (snapshot, current, at) => {
      if (current.reason !== 'AWAITING_INPUT' || !current.runId) hold('NOT_AWAITING_INPUT', 'This stage is not waiting for input.');
      const context = contextWrites(snapshot, input.answers, at);
      const run = await this.store.getRun(id, current.runId);
      const write = this.#write(current, 'RECEIVE_INPUT', at, current.runId);
      const stale = invalidationWrites(snapshot, at, { contextVersions: new Map(context.map((item) => [item.key, item.version])) });
      const runs = run ? [{ ...run, status: 'running' as const }] : [];
      return { batch: { executions: [write, ...stale], context, runs }, after: () => this.executor.launch(id, current.runId!) };
    }, { keyed: { key: input.key, expectedRevision: input.expectedRevision } });
  }

  complete(principal: Principal, id: string, stage: string, body: unknown) {
    return this.command(principal, id, stage, 'complete', body, (snapshot, current, at) => {
      if (current.state === 'ACTIVE' && current.runId) hold('RUN_ACTIVE', 'Wait for the active run to finish or cancel it.');
      const document = canonical(snapshot.documents.get(current.stage) ?? []);
      if (!document) notFound('DOCUMENT_NOT_FOUND', 'This stage has no document yet.');
      const validation = validateDocument(documentFor(current.stage), document, profileFor(current.stage));
      const write = this.#write(current, 'COMPLETE', at, null, { documentValidation: validation.status, documentRevision: document.revision });
      const stale = invalidationWrites(snapshot, at, { executions: new Map([[current.stage, write.next]]) });
      return { batch: { executions: [write, ...stale] } };
    });
  }

  regenerate(principal: Principal, id: string, stage: string, section: string, body: unknown) {
    const input = parse(regenerateSectionInput, body);
    return this.command(principal, id, stage, 'regenerate:' + section, body, (snapshot, current, at) => {
      const document = canonical(snapshot.documents.get(current.stage) ?? []) ?? notFound('DOCUMENT_NOT_FOUND', 'This stage has no document yet.');
      if (!documentFor(current.stage).sections.some((item) => item.id === section)) notFound('SECTION_NOT_FOUND', 'This document has no such section.');
      if (input.expectedDocumentRevision !== document.revision) hold('REVISION_CONFLICT', 'The document changed. Reload it first.');
      if (current.runId) hold('RUN_ACTIVE', 'Wait for the active run to finish or cancel it.');
      if (current.state !== 'FINISHED' && current.state !== 'ACTIVE') hold('REOPEN_REQUIRED', 'Start the stage to regenerate its document.');
      const run = this.#run(snapshot, current.stage, principal, input.key, at, 'regenerate_section', section);
      // Bind the run to the stage in the same batch, so cancel, edits and a second regenerate see it at once.
      const reopen = current.state === 'FINISHED' ? this.#write(current, 'REOPEN', at, null) : null;
      const claim = this.#write(reopen?.next ?? current, 'BEGIN_GENERATION', at, run.runId);
      return { batch: { executions: [...(reopen ? [reopen] : []), claim], runs: [run] }, response: { run }, after: () => this.executor.launch(id, run.runId) };
    }, { keyed: { key: input.key } });
  }
}

/** New context versions for user-supplied answers. Provenance is always the server's to assign. */
export function contextWrites(snapshot: StageSnapshot, answers: readonly { key: string; value: string }[], at: string) {
  const versions = new Map<string, number>();
  for (const item of snapshot.context) versions.set(item.key, Math.max(versions.get(item.key) ?? 0, item.version));
  return answers.map(({ key, value }) => {
    const version = (versions.get(key) ?? 0) + 1;
    versions.set(key, version);
    return {
      key, projectId: snapshot.project.id, value, source: 'user', version, classification: 'user_fact' as const,
      evidenceStatus: 'none' as const, validation: 'validated' as const, stage: null, dependencies: [], updatedAt: at,
    };
  });
}

export function documentHistory(documents: readonly DocumentRevision[]) {
  return documents.map(({ revision, reason, author, createdAt, validation }) => ({ revision, reason, author, createdAt, validation: validation.status }));
}

export function exportMarkdown(stage: LifecycleStage, document: DocumentRevision): string {
  return toMarkdown(documentFor(stage).title, document);
}
