// Question policy (base.md §8). Before asking, check whether the answer is known, supplied by an
// existing artifact, deterministically derivable, decision-critical, and whether work can proceed
// with an explicit unknown. Only decision-critical, unknown, underivable facts become questions.
import type { BehaviourProfile } from './behaviour.ts';
import { contextKeys, isContextKey, labelOf, type ContextKeyName } from './context-keys.ts';
import type { ContextItem } from './context.ts';
import type { ArtifactData, Project } from './contracts.ts';

export interface Question { readonly key: string; readonly prompt: string; readonly required: boolean }
export interface DerivedFact { readonly key: string; readonly value: string; readonly source: string }

function intakeFacts(data: ArtifactData<'research_intent'>, source: string): DerivedFact[] {
  const fact = (key: ContextKeyName, value: string): DerivedFact => ({ key, value, source });
  const list = (items: readonly string[]) => items.map((item) => '- ' + item).join('\n');
  const { audience, research_questions, constraints } = 'context' in data ? data.context : {
    audience: data.audience, research_questions: data.questions, constraints: data.constraints,
  };
  const facts = [
    fact('problem', data.problem), fact('audience', audience.join('; ')),
    fact('journey', data.journey), fact('research_questions', list(research_questions)),
  ];
  if (constraints.length) facts.push(fact('constraints', list(constraints)));
  if ('context' in data) {
    const { context } = data;
    facts.push(fact('product_name', context.product), fact('research_type', context.research_type),
      fact('privacy_posture', context.privacy_posture), fact('research_decision', context.decision));
  }
  return facts;
}

/** Facts an existing research artifact already supplies, with the artifact as provenance. */
export function derivedFacts(project: Project | null): DerivedFact[] {
  if (!project) return [];
  const intent = project.artifacts.filter((artifact) => artifact.kind === 'research_intent' && artifact.supersededBy === undefined).at(-1);
  const facts = intent ? intakeFacts(intent.data as ArtifactData<'research_intent'>, 'artifact:' + intent.id) : [];
  if (!facts.some(({ key }) => key === 'product_name')) {
    facts.unshift({ key: 'product_name', value: project.name, source: 'project:' + project.id });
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
