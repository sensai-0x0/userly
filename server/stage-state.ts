// Loading and view-building for documentation stages. Pure helpers over store snapshots; opening a
// stage or the workspace never calls a model (EV-SM-03, base.md §15).
import { behaviourFor, documentFor, profileFor } from '../src/workflow/behaviour-registry.ts';
import type { ContextItem } from '../src/workflow/context.ts';
import type { Project } from '../src/workflow/contracts.ts';
import type { DocumentRevision } from '../src/workflow/documents.ts';
import { initialExecution, type StageExecution } from '../src/workflow/execution.ts';
import { gatesOf, lifecycleStages, stageDefinitions, upstreamOf, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import { derivedFacts, questionsFor } from '../src/workflow/questions.ts';
import { computeReadiness } from '../src/workflow/readiness.ts';
import type { StageView } from '../src/workflow/stage-http-contracts.ts';
import type { ModelRef } from '../src/llm/ref.ts';
import { latestContext, type StageStore } from './stage-store.ts';

export interface GenerationInfo { readonly provider: string; readonly source: 'deterministic' | 'model'; readonly model: ModelRef | null }

export interface StageSnapshot {
  readonly project: Project;
  readonly executions: ReadonlyMap<LifecycleStage, StageExecution>;
  readonly documents: ReadonlyMap<LifecycleStage, readonly DocumentRevision[]>;
  readonly context: readonly ContextItem[];
  readonly approvals: ReadonlyMap<LifecycleStage, number | null>;
}

/** Latest revision that is not an unresolved conflict copy. */
export function canonical(documents: readonly DocumentRevision[]): DocumentRevision | null {
  return documents.filter((item) => item.reason !== 'conflict_copy').at(-1) ?? null;
}

export function pendingConflicts(documents: readonly DocumentRevision[]): DocumentRevision[] {
  const current = canonical(documents);
  return documents.filter((item) => item.reason === 'conflict_copy' && item.revision > (current?.revision ?? 0));
}

export function nextRevision(documents: readonly DocumentRevision[]): number {
  return Math.max(0, ...documents.map(({ revision }) => revision)) + 1;
}

export async function loadSnapshot(store: StageStore, project: Project, now: string): Promise<StageSnapshot> {
  const stored = new Map((await store.listExecutions(project.id)).map((item) => [item.stage, item]));
  const executions = new Map(lifecycleStages.map((stage) => [stage, stored.get(stage) ?? initialExecution(project.id, stage, now)]));
  const documents = new Map(await Promise.all(lifecycleStages.map(async (stage) =>
    [stage, await store.listDocuments(project.id, stage)] as const)));
  const approvals = new Map(await Promise.all(lifecycleStages.map(async (stage) =>
    [stage, await store.approvedRevision(project.id, stage)] as const)));
  return { project, executions, documents, context: await store.listContext(project.id), approvals };
}

/**
 * A stage's validated document, if it can be built on: FINISHED, or STALE (outdated but intact).
 * Stale content stays usable upstream; dependants record its revision and go stale when it changes.
 */
export function usableDocument(snapshot: StageSnapshot, stage: LifecycleStage): DocumentRevision | null {
  const execution = snapshot.executions.get(stage);
  const document = canonical(snapshot.documents.get(stage) ?? []);
  const usable = execution?.state === 'FINISHED' || (execution?.state === 'INACTIVE' && execution.reason === 'STALE');
  return usable && document?.validation.status === 'passed' ? document : null;
}

export function missingPrerequisites(snapshot: StageSnapshot, stage: LifecycleStage): LifecycleStage[] {
  return stageDefinitions[stage].requires.filter((required) => usableDocument(snapshot, required) === null);
}

/** Validated upstream documents this stage may inherit, keyed by document kind. */
export function upstreamDocuments(snapshot: StageSnapshot, stage: LifecycleStage): Map<string, DocumentRevision> {
  return new Map(upstreamOf(stage).flatMap((upstream) => {
    const document = usableDocument(snapshot, upstream);
    return document ? [[document.kind, document] as const] : [];
  }));
}

/** Keep historic projections in storage while only reading facts from their current source. */
export function stageContext(snapshot: StageSnapshot) {
  const sources = new Map(derivedFacts(snapshot.project).map(({ key, source }) => [key, source]));
  return latestContext(snapshot.context.filter(({ key, source }) =>
    !(source.startsWith('artifact:') || source.startsWith('project:')) || sources.get(key) === source));
}

export function stageQuestions(snapshot: StageSnapshot, stage: LifecycleStage) {
  const known = stageContext(snapshot);
  const derivable = new Set(derivedFacts(snapshot.project).map(({ key }) => key));
  return questionsFor({ profile: profileFor(stage), known, derivable });
}

export function buildStageView(snapshot: StageSnapshot, stage: LifecycleStage, generation: GenerationInfo): StageView {
  const stored = snapshot.executions.get(stage)!;
  const missing = missingPrerequisites(snapshot, stage);
  const execution = stored.state === 'INACTIVE' && stored.reason === 'NOT_STARTED' && missing.length
    ? { ...stored, reason: 'MISSING_PREREQUISITES' as const } : stored;
  const documents = snapshot.documents.get(stage) ?? [];
  const document = canonical(documents);
  const { profile } = behaviourFor(stage);
  const { label, summary, phases } = stageDefinitions[stage];
  return {
    stage, label, summary, phases: [...phases], gates: gatesOf(stage), execution,
    readiness: computeReadiness({ stage, execution: stored, document, project: snapshot.project, approvedRevision: snapshot.approvals.get(stage) ?? null }),
    prerequisites: { met: missing.length === 0, missing },
    collaborator: {
      role: profile.role, objective: profile.objective, interactionStyle: profile.interactionStyle,
      expectedArtifacts: [documentFor(stage).title],
    },
    document: document ? {
      kind: document.kind, title: documentFor(stage).title, revision: document.revision, validation: document.validation.status,
      reason: document.reason, createdAt: document.createdAt, hasConflict: pendingConflicts(documents).length > 0,
    } : null,
    questions: stored.state === 'FINISHED' ? [] : stageQuestions(snapshot, stage).map((item) => ({ ...item })),
    generation: { ...generation },
  };
}
