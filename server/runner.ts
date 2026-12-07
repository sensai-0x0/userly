// Workflow runner: project isolation, idempotent retries, optimistic concurrency and redacted
// audit of denials around the pure gate. Every entry point (HTTP, CLI, tests) goes through here.
import {
  availableActions, eventInput, phaseCommands, phaseStatus, phases, projectInput, transitionsOf,
  type Command, type GateResult, type JournalEntry, type PhaseId, type Project,
} from '../src/workflow/contracts.ts';
import { newProjectInput } from '../src/workflow/project-catalog.ts';
import { canCreateCatalogProject, requireHumanApprover, requireProjectScope, toActor, type Principal } from './auth.ts';
import { block, notFound, parse, WorkflowError } from './errors.ts';
import { assessGate, commandDigest, createProject, evaluateGate } from './gate.ts';
import type { ImpactTrace } from '../src/workflow/impact.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';
import type { OutcomeMeasurement } from '../src/workflow/outcomes.ts';
import { listFindings } from './read-model.ts';
import { keyConflict, requireStoredProjectScope, revisionConflict, type AuditRecord, type PageQuery, type WorkflowStore } from './store.ts';

export type Clock = () => string;

export interface PhaseView {
  phase: PhaseId; state: string; status: ReturnType<typeof phaseStatus>; stale: boolean; next: string[];
}
export interface ProjectView { project: Project; phases: PhaseView[] }
export interface Executed extends ProjectView { entry: JournalEntry; replayed: boolean }

export function viewOf(project: Project): ProjectView {
  return {
    project,
    phases: phases.map((phase) => {
      const { state, stale } = project.phases[phase];
      return {
        phase, state, status: phaseStatus(phase, state), stale: stale === true,
        next: availableActions(phase, state).map((step) => step.action),
      };
    }),
  };
}

export class WorkflowRunner {
  readonly #store: WorkflowStore;
  readonly #now: Clock;

  constructor(store: WorkflowStore, now: Clock = () => new Date().toISOString()) {
    this.#store = store;
    this.#now = now;
  }

  async createProject(principal: Principal, body: unknown): Promise<ProjectView> {
    const input = parse(projectInput, body);
    requireProjectScope(principal, input.id);
    if (principal.role !== 'author') block('ROLE_DENIED', 'Projects are created by an author.');
    const project = createProject(input);
    await this.#store.createProject(project);
    return viewOf(project);
  }

  createCatalogProject(principal: Principal, body: unknown) {
    if (!canCreateCatalogProject(principal)) {
      block('CREATE_PROJECT_DENIED', 'Creating a project requires a personal author credential with scope for new projects.');
    }
    if (!this.#store.createCatalogProject) notFound('CATALOG_UNAVAILABLE', 'Project creation is unavailable on this workflow store.');
    const input = parse(newProjectInput, body);
    return this.#store.createCatalogProject(input, principal.id, this.#now(), (id) =>
      createProject({ id, name: input.name, mode: 'research' }));
  }

  async getProject(principal: Principal, id: string): Promise<ProjectView> {
    return viewOf(await this.#load(principal, id));
  }

  /** The Product Impact trace (impact-1), derived at the runner's clock for the caller's role. Read-only. */
  async impact(principal: Principal, id: string, loadMeasurements?: (projectId: string) => Promise<readonly OutcomeMeasurement[]>):
    Promise<{ project: Project; trace: ImpactTrace }> {
    const project = await this.#load(principal, id);
    const measurements = loadMeasurements ? await loadMeasurements(id) : [];
    return { project, trace: deriveTrace(project, { now: this.#now(), role: principal.role, measurements }) };
  }

  /** Findings of active ux_report artifacts, with approval evaluated at the runner's clock. */
  async findings(principal: Principal, id: string) {
    return listFindings(await this.#load(principal, id), this.#now());
  }

  async journal(principal: Principal, id: string, query?: PageQuery): Promise<JournalEntry[]> {
    await this.#load(principal, id);
    return this.#store.listJournal(id, query);
  }

  async audit(principal: Principal, id: string, query?: PageQuery): Promise<AuditRecord[]> {
    await this.#load(principal, id);
    if (principal.role !== 'reviewer') block('ROLE_DENIED', 'The audit trail is available to reviewers.');
    return this.#store.listAudit(id, query);
  }

  /** Dry-run `evaluate_gate`: never writes project state. */
  async assess(principal: Principal, id: string, body: unknown): Promise<GateResult> {
    const project = await this.#load(principal, id);
    const command = parse(eventInput, body);
    const result = assessGate(project, command, toActor(principal), this.#now());
    if (command.expectedRevision === project.revision) return result;
    return { ...result, status: 'HOLD', reasons: ['REVISION_CONFLICT'], missing: [],
      impact: { stalePhases: [], supersededArtifactIds: [] },
      next: availableActions(command.phase, project.phases[command.phase].state).map((step) => step.action),
    };
  }

  async execute(principal: Principal, id: string, body: unknown): Promise<Executed> {
    const project = await this.#load(principal, id);
    const command = parse(eventInput, body);
    const now = this.#now();
    try {
      const replay = await this.#replay(principal, project, command);
      if (replay) return replay;
      if (command.expectedRevision !== project.revision) revisionConflict();
      const applied = evaluateGate(project, command, toActor(principal), now);
      await this.#store.commit(project.revision, applied.project, applied.entry);
      return { ...viewOf(applied.project), entry: applied.entry, replayed: false };
    } catch (error) {
      if (error instanceof WorkflowError) {
        if (error.code === 'REVISION_CONFLICT' || error.code === 'IDEMPOTENCY_CONFLICT') {
          const current = await this.#load(principal, id);
          try {
            const replay = await this.#replay(principal, current, command);
            if (replay) return replay;
          } catch (replayError) {
            if (replayError instanceof WorkflowError) {
              await this.#audit(project.id, principal, command, replayError, now);
            }
            throw replayError;
          }
        }
        await this.#audit(project.id, principal, command, error, now);
      }
      throw error;
    }
  }

  async #load(principal: Principal, id: string): Promise<Project> {
    requireStoredProjectScope(this.#store, principal, id);
    const project = await this.#store.findProject(id);
    return project ?? notFound('PROJECT_NOT_FOUND', 'No project has this ID.');
  }

  /** A retried key returns the original outcome; reusing a key for a different request is refused. */
  async #replay(principal: Principal, project: Project, command: Command): Promise<Executed | null> {
    const prior = await this.#store.findEntryByKey(project.id, command.key);
    if (!prior) return null;
    const special = Object.hasOwn(phaseCommands, command.action)
      ? phaseCommands[command.action as keyof typeof phaseCommands] : undefined;
    const roles: readonly string[] = special?.roles ??
      transitionsOf(command.phase).filter(({ action }) => action === command.action).map(({ role }) => role);
    if (principal.id !== prior.actor || !roles.includes(principal.role) || prior.payloadDigest !== commandDigest(command)) {
      keyConflict(command.key);
    }
    if (!special && principal.role === 'reviewer') requireHumanApprover(principal);
    const current = prior.revision > project.revision ? await this.#load(principal, project.id) : project;
    return { ...viewOf(current), entry: prior, replayed: true };
  }

  async #audit(projectId: string, principal: Principal, command: Command, error: WorkflowError, at: string) {
    await this.#store.appendAudit({
      projectId, actor: principal.id, phase: command.phase, action: command.action, status: error.gate, code: error.code, at,
    });
  }
}
