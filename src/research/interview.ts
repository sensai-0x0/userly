// Browser state for the agent interview: what the phase rail, conversation and living canvas show.
// Pure and immutable. The server's view is authoritative; a reply is merged in at once so the
// conversation feels live, and the next load replaces it.
import { documentFor } from '../workflow/behaviour-registry.ts';
import { labelOf } from '../workflow/context-keys.ts';
import {
  indicators, keyOwner, latestProposals, type IndicatorState, type InputMode, type InterviewIntent, type InterviewProposal,
  type InterviewTurn, type InterviewTurnResponse, type InterviewView, type StageCoverage,
} from '../workflow/interview.ts';
import { lifecycleStages, stageDefinitions, type LifecycleStage } from '../workflow/lifecycle.ts';

export const stageLabel = (stage: LifecycleStage) => stageDefinitions[stage].label;

export function stageTurns(view: InterviewView, stage: LifecycleStage): InterviewTurn[] {
  return view.turns.filter((turn) => turn.stage === stage);
}

export function needsOpening(view: InterviewView, stage: LifecycleStage): boolean {
  return !view.turns.some((turn) => turn.stage === stage);
}

export function currentPrompt(view: InterviewView, stage: LifecycleStage): { asks: string | null; suggestions: readonly string[] } {
  const agent = stageTurns(view, stage).filter(({ role }) => role === 'agent').at(-1);
  return { asks: agent?.asks ?? null, suggestions: agent?.suggestions ?? [] };
}

export function coverageOf(view: InterviewView, stage: LifecycleStage): StageCoverage {
  return view.stages.find((item) => item.stage === stage)!;
}

export function pendingFor(view: InterviewView, stage: LifecycleStage): InterviewProposal[] {
  return view.proposals.filter((item) => item.toStage === stage && item.status === 'pending');
}

export function unseenFor(view: InterviewView, stage: LifecycleStage): InterviewProposal[] {
  return pendingFor(view, stage).filter(({ seen }) => !seen);
}

export interface RailItem {
  readonly stage: LifecycleStage;
  readonly label: string;
  readonly confidence: number;
  readonly complete: boolean;
  readonly current: boolean;
  readonly indicator: IndicatorState;
  readonly pending: number;
  /** Plain-language state for assistive technology. */
  readonly description: string;
}

export function railItems(view: InterviewView, selected: LifecycleStage | null): RailItem[] {
  return lifecycleStages.map((stage) => {
    const { confidence, complete } = coverageOf(view, stage);
    const pending = pendingFor(view, stage).length;
    const indicator = view.indicators[stage];
    const settled = Math.round(confidence * 100) + '% settled' + (complete ? ', ready to move on' : '');
    const updates = pending ? ', ' + pending + (pending === 1 ? ' update' : ' updates') + ' to review' : indicator === 'resolved' ? ', updates reviewed' : '';
    return { stage, label: stageLabel(stage), confidence, complete, current: stage === selected, indicator, pending, description: settled + updates };
  });
}

/** The first unfinished phase after `stage`, or null when every later phase is covered. */
export function nextStage(view: InterviewView, stage: LifecycleStage): LifecycleStage | null {
  return lifecycleStages.slice(lifecycleStages.indexOf(stage) + 1).find((candidate) => !coverageOf(view, candidate).complete) ?? null;
}

export interface CanvasSection {
  readonly id: string;
  readonly title: string;
  readonly guidance: string;
  readonly keys: StageCoverage['keys'];
}

/** The phase document's sections, each with the interview keys that fill it. A key shared by two
 *  sections appears once, under the first, so the brief never shows the same answer twice. */
export function canvasSections(view: InterviewView, stage: LifecycleStage): CanvasSection[] {
  const byKey = new Map(coverageOf(view, stage).keys.map((item) => [item.key as string, item]));
  const firstSection = new Map<string, string>();
  for (const { id, contextKeys } of documentFor(stage).sections) for (const key of contextKeys) if (!firstSection.has(key)) firstSection.set(key, id);
  return documentFor(stage).sections.map(({ id, title, guidance, contextKeys }) => ({
    id, title, guidance, keys: contextKeys.filter((key) => firstSection.get(key) === id).flatMap((key) => byKey.get(key) ?? []),
  }));
}

export type ChipTone = 'noted' | 'assumed' | 'flagged';
export interface PatchChip { readonly key: string; readonly text: string; readonly tone: ChipTone }

/** What an agent turn did, in a word or two per key. Unchanged keys are not worth a chip. */
export function patchChips(turn: InterviewTurn): PatchChip[] {
  return turn.patches.flatMap(({ key, classification, outcome }): PatchChip[] => {
    if (outcome === 'unchanged') return [];
    if (outcome === 'proposed') {
      const owner = keyOwner(key);
      return [{ key, text: 'Flagged for ' + (owner ? stageLabel(owner) : 'review') + ': ' + labelOf(key), tone: 'flagged' }];
    }
    return classification === 'generated_assumption'
      ? [{ key, text: 'Assumed: ' + labelOf(key), tone: 'assumed' }]
      : [{ key, text: 'Noted: ' + labelOf(key), tone: 'noted' }];
  });
}

// ── Reducer ──────────────────────────────────────────────────────────────────

export interface PendingTurn {
  readonly stage: LifecycleStage;
  readonly text: string;
  readonly intent: InterviewIntent;
  readonly inputMode: InputMode;
}

export interface InterviewUi {
  readonly view: InterviewView | null;
  readonly sending: PendingTurn | null;
  readonly error: string | null;
  /** Keys written by the latest reply: they settle into the canvas once. */
  readonly fresh: readonly string[];
}

export const initialInterviewUi: InterviewUi = { view: null, sending: null, error: null, fresh: [] };

export type InterviewUiAction =
  | { readonly type: 'loaded'; readonly view: InterviewView }
  | ({ readonly type: 'sending' } & PendingTurn)
  | { readonly type: 'replied'; readonly response: InterviewTurnResponse }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'proposal'; readonly proposal: InterviewProposal }
  | { readonly type: 'dismiss-error' };

function withProposals(view: InterviewView, added: readonly InterviewProposal[]): InterviewView {
  const proposals = latestProposals([...view.proposals, ...added]);
  return { ...view, proposals, indicators: indicators(proposals) };
}

function mergeReply(view: InterviewView, response: InterviewTurnResponse): InterviewView {
  const known = new Set(view.turns.map(({ id }) => id));
  const turns = [...view.turns, ...[response.user, response.agent].filter((turn): turn is InterviewTurn => turn !== null && !known.has(turn.id))];
  const stages = view.stages.map((item) => (item.stage === response.coverage.stage ? response.coverage : item));
  return withProposals({ ...view, turns, stages }, response.proposals);
}

export function interviewUiReducer(state: InterviewUi, action: InterviewUiAction): InterviewUi {
  switch (action.type) {
    case 'loaded': return { ...state, view: action.view };
    case 'sending': {
      const { type: _type, ...pending } = action;
      return { ...state, sending: pending, error: null };
    }
    case 'replied': {
      if (!state.view) return { ...state, sending: null };
      const fresh = action.response.agent.patches.filter(({ outcome }) => outcome === 'written').map(({ key }) => key);
      return { ...state, view: mergeReply(state.view, action.response), sending: null, error: null, fresh };
    }
    case 'failed': return { ...state, sending: null, error: action.message };
    case 'proposal': return state.view ? { ...state, view: withProposals(state.view, [action.proposal]) } : state;
    case 'dismiss-error': return { ...state, error: null };
  }
}
