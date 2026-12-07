// Stage documentation service: project-scoped, role-checked, idempotent commands over the pure
// reducer. One dispatcher (StageExecutor) runs generation. Research gates are not touched here.
import { randomUUID } from 'node:crypto';
import { documentFor, profileFor } from '../src/workflow/behaviour-registry.ts';
import { stageEnhancement } from '../src/workflow/enhancement.ts';
import { fence, globalPolicy } from '../src/workflow/instructions.ts';
import { policyOf } from '../src/workflow/exceptions.ts';
import { validateDocument } from '../src/workflow/document-render.ts';
import { toMarkdown, type DocumentRevision } from '../src/workflow/documents.ts';
import { runIdSchema, type ExecutionEventType, type StageExecution } from '../src/workflow/execution.ts';
import { lifecycleStage, lifecycleStages, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import { queueInstructionInput } from '../src/workflow/llm-http-contracts.ts';
import type { RunRecord } from '../src/workflow/runs.ts';
import { enhancementInput, enhancementOutput, type EnhancementResponse, provideInputInput, regenerateSectionInput, startRunInput, stageCommandInput } from '../src/workflow/stage-http-contracts.ts';
import type { ContextItem } from '../src/workflow/context.ts';
import type { Project } from '../src/workflow/contracts.ts';
import type { ModelRef, ModelSelection } from '../src/llm/ref.ts';
import type { Principal } from './auth.ts';
import { hashPayload } from './digest.ts';
import { block, hold, notFound, parse, WorkflowError } from './errors.ts';
import { classifyFailure, type GenerationProvider } from './generation.ts';
import type { EnhancementProvider } from './local-enhancement-provider.ts';
import type { ModelRuntime } from './model-provider.ts';
import { StageExecutor } from './stage-executor.ts';
import type { StageModel } from './stage-model.ts';
import { buildStageView, canonical, loadSnapshot, missingPrerequisites, type GenerationInfo, type StageSnapshot } from './stage-state.ts';
import type { StageBatch, StageStore } from './stage-store.ts';
import { invalidationWrites, transitionWrite } from './stage-transitions.ts';
import type { WorkflowStore } from './store.ts';
import { keyConflict, requireStoredProjectScope } from './store.ts';

export interface StageServiceDeps {
  readonly store: StageStore;
  readonly projects: Pick<WorkflowStore, 'findProject' | 'hasProjectAccess'>;
  /** Legacy single provider, used when no catalogue runtime is supplied (tests and fixtures). */
  readonly provider: GenerationProvider | null;
  /** Local fixture model (LLM_MODE=mock). It serves fixture projects only and takes precedence for them. */
  readonly model?: StageModel;
  /** Catalogue-aware runtime. When present it owns provider choice for every non-fixture-model run. */
  readonly models?: ModelRuntime;
  /** Optional local model for section enhancement previews (never stored without the author). */
  readonly enhancementProvider?: EnhancementProvider | null;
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
  readonly #models: ModelRuntime | null;
  readonly #now: () => string;
  readonly model?: StageModel;
  readonly #enhancementProvider: EnhancementProvider | null;
  readonly #enhancementsInFlight = new Set<string>();

  constructor(deps: StageServiceDeps) {
    this.store = deps.store;
    this.#projects = deps.projects;
    this.#provider = deps.provider;
    this.#models = deps.models ?? null;
    this.model = deps.model;
    if (deps.provider && deps.model) throw new Error('The Studio must use one generation provider.');
    this.#enhancementProvider = deps.enhancementProvider ?? null;
    this.#now = deps.now ?? (() => new Date().toISOString());
    this.executor = new StageExecutor({
      store: deps.store, model: deps.model, now: this.#now, sleep: deps.sleep, random: deps.random,
      loadProject: (id) => deps.projects.findProject(id),
      resolveProvider: (ref) => this.#providerFor(ref),
    });
  }

  get generation(): GenerationInfo {
    return this.#generation(true);
  }

  /** Fixture projects use the local fixture model when one is configured; everything else uses the catalogue. */
  #fixtureModel(fixture: boolean): StageModel | undefined {
    return fixture ? this.model : undefined;
  }

  #generation(fixture: boolean): GenerationInfo {
    const local = this.#fixtureModel(fixture);
    if (local) return { provider: local.name, source: 'model', model: null };
    if (!fixture) return { provider: 'Deterministic templates', source: 'deterministic', model: null };
    if (this.#models?.default) {
      return { provider: this.#models.label(this.#models.default), source: 'model', model: this.#models.default };
    }
    if (this.#models) return { provider: 'Deterministic templates', source: 'deterministic', model: null };
    return this.#provider
      ? { provider: this.#provider.name, source: 'model', model: null }
      : { provider: 'Deterministic templates', source: 'deterministic', model: null };
  }

  #providerFor(ref: ModelRef | null): GenerationProvider | null {
    if (ref === null) return this.#models ? null : this.#provider;
    if (!this.#models) {
      throw new WorkflowError(503, 'MODEL_UNAVAILABLE', 'This server has no model catalogue, so the selected model cannot run.');
    }
    return this.#models.create(ref);
  }

  /** Omitted means the deployment default; null means deterministic; a pair is validated now. */
  #resolve(model: ModelSelection | undefined): ModelRef | null {
    if (model === undefined) return this.#models?.default ?? null;
    if (model !== null) this.#providerFor(model);
    return model;
  }

  async project(principal: Principal, id: string): Promise<Project> {
    requireStoredProjectScope(this.#projects, principal, id);
    return (await this.#projects.findProject(id)) ?? notFound('PROJECT_NOT_FOUND', 'No project has this ID.');
  }

  async snapshot(principal: Principal, id: string): Promise<StageSnapshot> {
    return loadSnapshot(this.store, await this.project(principal, id), this.#now());
  }

  async workspace(principal: Principal, id: string) {
    const snapshot = await this.snapshot(principal, id);
    return {
      projectId: id, contextVersion: snapshot.context.length,
      stages: lifecycleStages.map((stage) => buildStageView(snapshot, stage, this.#generation(snapshot.project.mode === 'fixture'))),
    };
  }

  async stage(principal: Principal, id: string, stage: LifecycleStage) {
    const snapshot = await this.snapshot(principal, id);
    return buildStageView(snapshot, stage, this.#generation(snapshot.project.mode === 'fixture'));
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
    const replay = async () => {
      const prior = await this.store.findCommand(id, keyed.key);
      if (!prior) return null;
      if (prior.actor !== principal.id || prior.digest !== digest) keyConflict(keyed.key);
      return { ...(prior.response as Record<string, unknown>), stage: await this.stage(principal, id, stage), replayed: true };
    };
    const prior = await replay();
    if (prior) return prior;
    const at = this.#now();
    const snapshot = await loadSnapshot(this.store, project, at);
    const current = snapshot.executions.get(stage)!;
    if (keyed.expectedRevision !== undefined && keyed.expectedRevision !== current.revision) {
      const committed = await replay();
      if (committed) return committed;
      hold('REVISION_CONFLICT', 'The stage changed. Reload it and retry with the current revision.');
    }
    let outcome: Outcome;
    try {
      outcome = await handler(snapshot, current, at);
      await this.store.apply(id, { ...outcome.batch, command: { projectId: id, key: keyed.key, actor: principal.id, digest, response: outcome.response ?? {} } });
    } catch (error) {
      if (error instanceof WorkflowError) {
        const committed = await replay();
        if (committed) return committed;
      }
      throw error;
    }
    outcome.after?.();
    return { ...outcome.response, stage: await this.stage(principal, id, stage), replayed: false };
  }

  #write(current: StageExecution, type: ExecutionEventType, at: string, runId: string | null, guards = {}) {
    return transitionWrite(current, { type, runId, expectedRevision: current.revision, at }, guards);
  }

  /**
   * The model a new run records. Free-text Studio input has no external-transfer approval, so research
   * projects stay deterministic; fixture projects use the local fixture model when one is configured,
   * otherwise the catalogue. `requested` marks a selection sent by the client rather than one recorded on a run.
   */
  #modelFor(snapshot: StageSnapshot, selection: ModelSelection | undefined, requested: boolean): ModelRef | null {
    const fixture = snapshot.project.mode === 'fixture';
    if (!fixture) {
      if (requested && selection) {
        hold('EXTERNAL_TRANSFER_NOT_APPROVED', 'Research projects use deterministic templates until external model transfer is approved.');
      }
      return null;
    }
    if (this.#fixtureModel(fixture)) {
      if (requested && selection !== undefined) {
        hold('MODEL_SELECTION_UNSUPPORTED', 'This server runs fixture projects on the local fixture model. Omit the model to use it.');
      }
      return null;
    }
    return this.#resolve(selection);
  }

  #run(snapshot: StageSnapshot, stage: LifecycleStage, principal: Principal, key: string, at: string,
    operation: RunRecord['operation'], sectionId: string | null, model: ModelRef | null): RunRecord {
    const fixture = snapshot.project.mode === 'fixture';
    const local = this.#fixtureModel(fixture);
    const legacy = fixture && !this.#models && this.#provider !== null;
    const provider = local ? local.name : model ? this.#models!.label(model) : legacy ? this.#provider!.name : 'Deterministic templates';
    return {
      runId: 'run_' + randomUUID(), projectId: snapshot.project.id, stage, operation, sectionId, status: 'running', attempts: 1,
      modelCalls: 0, provider, source: local || model || legacy ? 'model' : 'deterministic', model, inputRevisions: {},
      checkpointRevision: canonical(snapshot.documents.get(stage) ?? [])?.revision ?? null,
      idempotencyKey: key, actor: principal.id, actorKind: principal.kind, startedAt: at, finishedAt: null, error: null, steps: [],
    };
  }

  start(principal: Principal, id: string, stage: string, body: unknown) {
    const input = parse(startRunInput, body);
    return this.command(principal, id, stage, 'start', body, (snapshot, current, at) => {
      // Resolve inside the handler so replays never re-check a credential or model that was valid when recorded.
      const model = this.#modelFor(snapshot, input.model, true);
      const run = this.#run(snapshot, current.stage, principal, input.key, at, 'generate_document', null, model);
      const missing = missingPrerequisites(snapshot, current.stage);
      const write = this.#write(current, 'START', at, run.runId, { prerequisitesMet: missing.length === 0, missingPrerequisites: missing });
      return { batch: { executions: [write], runs: [run] }, response: { run }, after: () => this.executor.launch(id, run.runId) };
    }, { keyed: input });
  }

  retry(principal: Principal, id: string, stage: string, body: unknown) {
    const { key } = parse(stageCommandInput, body);
    return this.command(principal, id, stage, 'retry', body, async (snapshot, current, at) => {
      const previous = current.runId ? await this.store.getRun(id, current.runId) : null;
      // A retry keeps the recorded model. Runs from before model recording used the deployment
      // default, so they resolve it again; deterministic runs stay deterministic.
      const recorded = previous ? previous.model ?? (previous.source === 'model' ? undefined : null) : undefined;
      const model = this.#modelFor(snapshot, recorded, false);
      const run = { ...this.#run(snapshot, current.stage, principal, key, at, previous?.operation ?? 'generate_document', previous?.sectionId ?? null, model),
        attempts: current.attempts + 1 };
      const write = this.#write(current, 'RETRY', at, run.runId);
      if (previous?.operation === 'regenerate_section' && run.checkpointRevision !== previous.checkpointRevision) {
        hold('REVISION_CONFLICT', 'The saved checkpoint changed. Reset the stage before starting a new run.');
      }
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
      return { batch: { executions: [write, ...stale], context, runs }, after: () => this.executor.resume(id, current.runId!) };
    }, { keyed: { key: input.key, expectedRevision: input.expectedRevision } });
  }

  async queueInstruction(principal: Principal, id: string, runId: string, body: unknown) {
    if (principal.role !== 'author') block('ROLE_DENIED', 'Only a scoped author can queue run instructions.');
    const project = await this.project(principal, id);
    if (!this.model || project.mode !== 'fixture') hold('INSTRUCTIONS_UNAVAILABLE', 'Queued instructions require a local fixture model run.');
    const { key, text } = parse(queueInstructionInput, body);
    return this.model.store.queueInstruction({ scope: this.model.scope(id), runId: parse(runIdSchema, runId), key, text,
      author: principal.id, at: this.#now() }, true);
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
      const model = this.#modelFor(snapshot, input.model, true);
      const run = this.#run(snapshot, current.stage, principal, input.key, at, 'regenerate_section', section, model);
      // Bind the run to the stage in the same batch, so cancel, edits and a second regenerate see it at once.
      const reopen = current.state === 'FINISHED' ? this.#write(current, 'REOPEN', at, null) : null;
      const claim = this.#write(reopen?.next ?? current, 'BEGIN_GENERATION', at, run.runId);
      return { batch: { executions: [...(reopen ? [reopen] : []), claim], runs: [run] }, response: { run }, after: () => this.executor.launch(id, run.runId) };
    }, { keyed: { key: input.key } });
  }
}

export interface ContextAnswer {
  readonly key: string;
  readonly value: string;
  /** Interview assumptions stay unvalidated; everything else is a user fact. */
  readonly classification?: 'user_fact' | 'generated_assumption';
}

export interface ContextProvenance { readonly source: string; readonly stage: LifecycleStage | null }

/** New context versions for supplied answers. Provenance is always the server's to assign. */
export function contextWrites(snapshot: StageSnapshot, answers: readonly ContextAnswer[], at: string,
  provenance: ContextProvenance = { source: 'user', stage: null }): ContextItem[] {
  const versions = new Map<string, number>();
  for (const item of snapshot.context) versions.set(item.key, Math.max(versions.get(item.key) ?? 0, item.version));
  return answers.map(({ key, value, classification = 'user_fact' }) => {
    const version = (versions.get(key) ?? 0) + 1;
    versions.set(key, version);
    const assumed = classification === 'generated_assumption';
    return {
      key, projectId: snapshot.project.id, value, source: provenance.source, version, classification,
      evidenceStatus: 'none' as const, validation: assumed ? 'unvalidated' as const : 'validated' as const,
      stage: assumed ? provenance.stage : null, dependencies: [], updatedAt: at,
    };
  });
}

export function documentHistory(documents: readonly DocumentRevision[]) {
  return documents.map(({ revision, reason, author, createdAt, validation }) => ({ revision, reason, author, createdAt, validation: validation.status }));
}

export function exportMarkdown(stage: LifecycleStage, document: DocumentRevision): string {
  return toMarkdown(documentFor(stage).title, document);
}
