/**
 * The study brief: what Userly already knows about a study, what is still
 * unknown, and which unknowns matter for the next step. Pure and deterministic.
 * No model is involved; guidance comes from the stage dependencies in
 * `progress.ts`. Unknowns are explicit objects, never blanks.
 */
import type { ProjectProgress } from './progress.ts';
import { currentSnapshot } from './workspace-keys.ts';
import type { Workspace } from './workspace.ts';

export type FactId =
  | 'decision' | 'journey' | 'product' | 'audience' | 'research_questions' | 'hypotheses'
  | 'research_type' | 'privacy_posture' | 'constraints' | 'project' | 'codebase' | 'journey_file';

/** How a fact is edited: inline text, inline list (one item per line), or in its own tool. */
export type FactInput = 'text' | 'list' | 'tool';

export interface Fact {
  id: FactId;
  label: string;
  /** Display value. Empty when unknown. */
  value: string;
  /** List items, for list facts. */
  items: readonly string[];
  known: boolean;
  /** Where the value came from. */
  source: 'Your text' | 'Pinned snapshot' | 'Unknown';
  input: FactInput;
  /** The one question that fills this fact. */
  question: string;
  /** Why it matters, in plain words. */
  why: string;
  /** Browser project stage IDs that depend on this fact. */
  usedBy: readonly string[];
  /** Where to edit a `tool` fact. */
  href?: string;
}

interface Definition {
  id: FactId; label: string; input: FactInput; question: string; why: string; usedBy: readonly string[]; href?: string;
}

const definitions: readonly Definition[] = [
  { id: 'decision', label: 'Decision', input: 'text', question: 'Which product decision should this research inform?',
    why: 'Every artifact is judged by whether it helps make this decision.', usedBy: ['intake', 'survey', 'pmf', 'usability', 'decision', 'development'] },
  { id: 'journey', label: 'Journey', input: 'text', question: 'Which web journey does the decision affect?',
    why: 'Evidence is traced to the code that renders this journey.', usedBy: ['intake', 'journey', 'usability'] },
  { id: 'product', label: 'Product', input: 'text', question: 'What is the product called?',
    why: 'Drafts and the project name use it.', usedBy: ['survey', 'pmf'] },
  { id: 'audience', label: 'Audience', input: 'list', question: 'Who do you need to hear from? One segment per line.',
    why: 'Sampling and recruitment depend on it.', usedBy: ['survey', 'usability'] },
  { id: 'research_questions', label: 'Research questions', input: 'list', question: 'What do you need to learn? One question per line.',
    why: 'The survey guide is built from these questions.', usedBy: ['survey'] },
  { id: 'hypotheses', label: 'Assumptions to test', input: 'list', question: 'What do you believe that could be wrong? One per line.',
    why: 'The PMF experiment tries to prove these wrong. Until then they are assumptions, not findings.', usedBy: ['pmf'] },
  { id: 'research_type', label: 'Research type', input: 'tool', question: 'Which kind of research fits this decision?',
    why: 'Method and sampling recommendations need it.', usedBy: [], href: '#studio/frame' },
  { id: 'privacy_posture', label: 'Consent plan', input: 'text', question: 'How will you get consent and protect participant data?',
    why: 'No participant can be contacted without it.', usedBy: ['usability'] },
  { id: 'constraints', label: 'Constraints', input: 'list', question: 'What limits the study: time, budget, access? One per line.',
    why: 'Plans stay realistic when constraints are explicit.', usedBy: [] },
  { id: 'project', label: 'Study ID', input: 'tool', question: 'What short ID should identify this study?',
    why: 'It names the study when you connect the workflow service.', usedBy: [], href: '#studio/frame' },
  { id: 'codebase', label: 'Codebase', input: 'tool', question: 'Which repository and exact commit does the journey live in?',
    why: 'Findings point at real code only when the code is pinned.', usedBy: ['repository', 'journey'], href: '#studio/codebase' },
  { id: 'journey_file', label: 'Journey file', input: 'tool', question: 'Which file renders the journey?',
    why: 'It links evidence to the code an engineer would change.', usedBy: ['journey', 'usability'], href: '#studio/codebase' },
];

function read(state: Workspace, id: FactId): { value: string; items: readonly string[]; source: Fact['source'] } {
  const brief = state.brief as Record<string, unknown>;
  if (id === 'journey') return { value: state.journey, items: [], source: 'Your text' };
  if (id === 'codebase') {
    const snapshot = currentSnapshot(state);
    return { value: snapshot ? `${snapshot.repository} at ${snapshot.commit.slice(0, 12)}` : '', items: [], source: 'Pinned snapshot' };
  }
  if (id === 'journey_file') return { value: state.linkedPath, items: [], source: 'Pinned snapshot' };
  const raw = brief[id];
  if (Array.isArray(raw)) {
    const items = raw.map(String).filter(Boolean);
    return { value: items.join('; '), items, source: 'Your text' };
  }
  return { value: typeof raw === 'string' ? raw : '', items: [], source: 'Your text' };
}

export function studyFacts(state: Workspace): Fact[] {
  return definitions.map((definition) => {
    const { value, items, source } = read(state, definition.id);
    const known = value.trim().length > 0;
    return { ...definition, value, items, known, source: known ? source : 'Unknown' };
  });
}

export interface StudyBrief {
  objective: string | undefined;
  facts: Fact[];
  known: Fact[];
  unknown: Fact[];
  /** At most three unknowns that block or weaken the next step, most important first. */
  questions: Fact[];
  /** Hypotheses are shown as untested assumptions, never as findings. */
  assumptions: readonly string[];
}

export function studyBrief(state: Workspace, progress: ProjectProgress): StudyBrief {
  const facts = studyFacts(state);
  const unknown = facts.filter((fact) => !fact.known);
  const nextId = progress.next?.id;
  const rank = (fact: Fact) => {
    if (fact.id === 'decision' || fact.id === 'journey') return 0;
    if (nextId && fact.usedBy.includes(nextId)) return 1;
    if (fact.usedBy.length > 0) return 2;
    return 3;
  };
  const questions = unknown
    .map((fact, index) => ({ fact, index, rank: rank(fact) }))
    .filter(({ rank: value }) => value <= 1)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, 3)
    .map(({ fact }) => fact);
  return {
    objective: state.brief.decision || undefined,
    facts,
    known: facts.filter((fact) => fact.known),
    unknown,
    questions,
    assumptions: state.brief.hypotheses ?? [],
  };
}

/** Apply one inline edit to the brief, returning new brief and journey values. Never mutates. */
export function editFact(state: Workspace, id: FactId, input: string): { brief: Workspace['brief']; journey: string } {
  const definition = definitions.find((item) => item.id === id);
  if (!definition || definition.input === 'tool') throw new Error('This fact is edited in its own tool.');
  if (id === 'journey') return { brief: state.brief, journey: input.trim() };
  const value = definition.input === 'list'
    ? input.split('\n').map((line) => line.trim()).filter(Boolean)
    : input.trim() || undefined;
  return { brief: { ...state.brief, [id]: value }, journey: state.journey };
}
