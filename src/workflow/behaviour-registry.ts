// Deterministic routing from lifecycle stage to behaviour profile and document template.
// There is no generic fallback profile: an unregistered stage is a programming error (EV-SM-04).
import type { BehaviourProfile } from './behaviour.ts';
import type { StageTemplate } from './document-render.ts';
import { lifecycleStages, type LifecycleStage } from './lifecycle.ts';
import { stageRegistry } from './stages/index.ts';

export interface StageBehaviour {
  readonly profile: BehaviourProfile;
  readonly document: StageTemplate;
}

export function behaviourFor(stage: LifecycleStage): StageBehaviour {
  const entry = stageRegistry[stage];
  if (!entry) throw new Error('No behaviour profile is registered for stage ' + stage);
  return entry;
}

export function profileFor(stage: LifecycleStage): BehaviourProfile {
  return behaviourFor(stage).profile;
}

export function documentFor(stage: LifecycleStage): StageTemplate {
  return behaviourFor(stage).document;
}

/** Stage owning a document kind, for resolving `doc:<kind>` input revisions. */
export function stageOfDocument(kind: string): LifecycleStage | null {
  return lifecycleStages.find((stage) => stageRegistry[stage]?.document.kind === kind) ?? null;
}

/** Structural checks across the registry. */
export function registryProblems(): string[] {
  const problems: string[] = [];
  const kinds = new Set<string>();
  for (const stage of lifecycleStages) {
    const entry = stageRegistry[stage];
    if (!entry) { problems.push(stage + ': no profile'); continue; }
    const { profile, document } = entry;
    if (profile.stage !== stage || document.stage !== stage) problems.push(stage + ': profile or document registered under the wrong stage');
    if (profile.outputSchema !== document.kind) problems.push(stage + ': output schema does not match the document kind');
    if (kinds.has(document.kind)) problems.push(stage + ': duplicate document kind ' + document.kind);
    kinds.add(document.kind);
    const ids = document.sections.map(({ id }) => id);
    if (new Set(ids).size !== ids.length) problems.push(stage + ': duplicate section IDs');
    const used = new Set(document.sections.flatMap(({ contextKeys }) => contextKeys));
    for (const key of profile.requiredContext) if (!used.has(key)) problems.push(stage + ': required context ' + key + ' is never used');
  }
  return problems;
}
