// Question policy (base.md §8). Before asking, check whether the answer is known, supplied by an
// existing artifact, deterministically derivable, decision-critical, and whether work can proceed
// with an explicit unknown. Only decision-critical, unknown, underivable facts become questions.
import type { BehaviourProfile } from './behaviour.ts';
import { contextKeys, isContextKey, labelOf } from './context-keys.ts';
import type { ContextItem } from './context.ts';
import type { Project } from './contracts.ts';

export interface Question { readonly key: string; readonly prompt: string; readonly required: boolean }
export interface DerivedFact { readonly key: string; readonly value: string; readonly source: string }

/** Facts an existing research artifact already supplies, with the artifact as provenance. */
export function derivedFacts(project: Project | null): DerivedFact[] {
  if (!project) return [];
  const active = project.artifacts.filter((artifact) => artifact.supersededBy === undefined);
  const facts: DerivedFact[] = [{ key: 'product_name', value: project.name, source: 'project:' + project.id }];
  const intent = active.filter((artifact) => artifact.kind === 'research_intent').at(-1);
  if (intent) {
    const data = intent.data as { problem: string; audience: string[]; journey: string; questions: string[]; constraints: string[] };
    const source = 'artifact:' + intent.id;
    facts.push(
      { key: 'problem', value: data.problem, source },
      { key: 'audience', value: data.audience.join('; '), source },
      { key: 'journey', value: data.journey, source },
      { key: 'research_questions', value: data.questions.map((item) => '- ' + item).join('\n'), source },
    );
    if (data.constraints.length) facts.push({ key: 'constraints', value: data.constraints.map((item) => '- ' + item).join('\n'), source });
  }
  return facts;
}

export interface QuestionInputs {
  readonly profile: BehaviourProfile;
  readonly known: ReadonlyMap<string, ContextItem>;
  readonly derivable: ReadonlySet<string>;
}

function hasKnownFact(known: ReadonlyMap<string, ContextItem>, key: string): boolean {
  const item = known.get(key);
  return item?.validation === 'validated' && (item.classification === 'user_fact' ||
    item.classification === 'approved_knowledge' || (item.classification === 'observed_evidence' && item.evidenceStatus === 'verified'));
}

/** Decision-critical questions for the next deliverable, in profile order and within budget. */
export function questionsFor({ profile, known, derivable }: QuestionInputs): Question[] {
  if (profile.questionStrategy.mode === 'none') return [];
  return profile.requiredContext
    .filter((key) => !hasKnownFact(known, key) && !derivable.has(key))
    .slice(0, profile.questionStrategy.maxQuestionsPerRun)
    .map((key) => ({ key, prompt: isContextKey(key) ? contextKeys[key].prompt : 'Please provide ' + labelOf(key) + '.', required: true }));
}

/** Optional facts that are missing: generation proceeds and records them as explicit unknowns. */
export function unknownsFor({ profile, known, derivable }: QuestionInputs): string[] {
  return profile.optionalContext.filter((key) => !hasKnownFact(known, key) && !derivable.has(key)).map((key) => labelOf(key) + ' is unknown.');
}
