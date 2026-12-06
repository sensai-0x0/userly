// Dependency-based invalidation (base.md §10). A FINISHED stage is stale when any input revision
// recorded by its latest document is older than the current revision of that input. Unrelated
// stages — whose documents never read the changed input — are left untouched.
import type { DocumentRevision } from './documents.ts';
import type { StageExecution } from './execution.ts';
import { labelOf } from './context-keys.ts';
import type { LifecycleStage } from './lifecycle.ts';

export interface StalenessInputs {
  readonly executions: readonly StageExecution[];
  readonly documents: ReadonlyMap<LifecycleStage, DocumentRevision>;
  /** Current version of each context key (absent means never provided). */
  readonly contextVersions: ReadonlyMap<string, number>;
  /** Latest revision of each document kind. */
  readonly documentRevisions: ReadonlyMap<string, number>;
}

export interface StaleStage { readonly stage: LifecycleStage; readonly because: readonly string[] }

function reasons(document: DocumentRevision, inputs: StalenessInputs): string[] {
  const found = new Map<string, string>();
  for (const section of document.sections) {
    for (const [input, recorded] of Object.entries(section.inputRevisions)) {
      const [kind, name] = input.split(':') as ['ctx' | 'doc', string];
      const current = kind === 'ctx' ? inputs.contextVersions.get(name) ?? 0 : inputs.documentRevisions.get(name) ?? 0;
      if (current > recorded && !found.has(input)) {
        found.set(input, kind === 'ctx'
          ? recorded === 0 ? labelOf(name) + ' was provided (previously unknown).'
            : labelOf(name) + ' changed (version ' + recorded + ' → ' + current + ').'
          : name.replaceAll('_', ' ') + ' was revised (revision ' + recorded + ' → ' + current + ').');
      }
    }
  }
  return [...found.values()];
}

/** Stages that must move FINISHED → INACTIVE/STALE, with plain-language reasons. Pure. */
export function findStaleStages(inputs: StalenessInputs): StaleStage[] {
  return inputs.executions.flatMap((execution) => {
    if (execution.state !== 'FINISHED') return [];
    const document = inputs.documents.get(execution.stage);
    if (!document) return [];
    const because = reasons(document, inputs);
    return because.length ? [{ stage: execution.stage, because }] : [];
  });
}
