// Deterministic scripted interviewer. Runs when no model is configured and whenever a model reply
// is unusable, so the interview always works. It never invents facts: answers are recorded as the
// user said them, labelled lines ("Audience: …") fill several topics at once, and "Suggest for me"
// records an explicit assumption.
import { isContextKey, labelOf, type ContextKeyName } from '../src/workflow/context-keys.ts';
import { clampValue, isEarlierStage, keyOwner, promptFor, stageKeys, type AgentReply } from '../src/workflow/interview.ts';
import { lifecycleStages, stageDefinitions } from '../src/workflow/lifecycle.ts';
import { suggestionsFor } from './interview-suggestions.ts';
import type { Interviewer, InterviewerInput } from './interviewer.ts';

type Patch = AgentReply['patches'][number];

const labelLine = /^\s*([A-Za-z][A-Za-z _-]{1,40}?)\s*:\s*(.+?)\s*$/;
const carryLimit = 120;

const allStageKeys: readonly ContextKeyName[] = [...new Set(lifecycleStages.flatMap((stage) => stageKeys(stage).map(({ key }) => key)))];

const normalise = (value: string) => value.trim().toLowerCase().replace(/[\s-]+/g, '_');

function keyForLabel(raw: string): ContextKeyName | null {
  const normalised = normalise(raw);
  if (isContextKey(normalised)) return normalised;
  return allStageKeys.find((key) => normalise(labelOf(key)) === normalised) ?? null;
}

/** Split a brain dump into labelled topics and the remaining free text. */
export function parseBrainDump(text: string): { labelled: Patch[]; rest: string } {
  const labelled: Patch[] = [];
  const rest: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = labelLine.exec(line);
    const key = match ? keyForLabel(match[1]) : null;
    if (match && key) labelled.push({ key, value: clampValue(match[2]), classification: 'user_fact' });
    else if (line.trim()) rest.push(line.trim());
  }
  return { labelled, rest: rest.join('\n') };
}

function answerPatches(input: InterviewerInput): Patch[] {
  const { labelled, rest } = parseBrainDump(input.text);
  const restPatch = rest && input.asked && !labelled.some(({ key }) => key === input.asked)
    ? [{ key: input.asked, value: clampValue(rest), classification: 'user_fact' as const }] : [];
  return [...restPatch, ...labelled];
}

function nextKey(input: InterviewerInput, patched: ReadonlySet<string>, keepAsking: ContextKeyName | null): ContextKeyName | null {
  if (keepAsking) return keepAsking;
  return stageKeys(input.stage).find(({ key }) => !input.known.has(key) && !patched.has(key) && !input.skipped.has(key))?.key ?? null;
}

function truncate(value: string): string {
  return value.length > carryLimit ? value.slice(0, carryLimit - 1) + '…' : value;
}

function opening(input: InterviewerInput): string {
  const label = stageDefinitions[input.stage].label;
  const carried = stageKeys(input.stage)
    .filter(({ owner, key }) => isEarlierStage(owner, input.stage) && input.known.has(key))
    .map(({ key }) => labelOf(key) + ': ' + truncate(input.known.get(key)!.value));
  if (carried.length === 0) return 'Let’s shape ' + label + '. Answer in a word or a paragraph, and I’ll pull out what I can.';
  return 'From earlier phases I’m carrying forward ' + carried.join('; ') + '. Tell me if any of that has changed.';
}

function acknowledgement(input: InterviewerInput, patches: readonly Patch[], suggestFailed: boolean): string {
  if (input.intent === 'open') return opening(input);
  if (input.intent === 'skip') return input.asked ? 'No problem, we’ll leave ' + labelOf(input.asked).toLowerCase() + ' open.' : 'No problem.';
  if (input.intent === 'suggest') {
    if (suggestFailed || patches.length === 0) return 'Only your team can answer that one well. Skip it, or answer in a few words.';
    return 'I’ll assume “' + patches[0].value + '” for ' + labelOf(patches[0].key).toLowerCase() + ' for now. It’s marked Assumed, so you can change it anytime.';
  }
  if (patches.length === 0) {
    return 'I couldn’t tell which part of the brief that changes. Start with the topic, for example “Audience: …”, and I’ll update it.';
  }
  const flagged = patches.filter((patch) => willBeProposed(input, patch));
  const noted = patches.filter((patch) => !flagged.includes(patch));
  return [notedText(noted), flaggedText(flagged)].filter(Boolean).join(' ');
}

/** Mirrors the service rule: a change to a different answer an earlier phase settled becomes a proposal. */
function willBeProposed(input: InterviewerInput, patch: Patch): boolean {
  const owner = keyOwner(patch.key);
  const current = input.known.get(patch.key);
  return Boolean(owner && current && current.value !== patch.value && isEarlierStage(owner, input.stage));
}

function notedText(noted: readonly Patch[]): string {
  if (noted.length === 0) return '';
  if (noted.length === 1) return 'Got it, noted under ' + labelOf(noted[0].key).toLowerCase() + '.';
  return 'I picked up ' + noted.length + ' things: ' + noted.map(({ key }) => labelOf(key)).join(', ') + '.';
}

function flaggedText(flagged: readonly Patch[]): string {
  if (flagged.length === 0) return '';
  const stages = [...new Set(flagged.map(({ key }) => stageDefinitions[keyOwner(key)!].label))].join(' and ');
  return 'That changes what ' + stages + ' settled, so I’ll flag ' + flagged.map(({ key }) => labelOf(key).toLowerCase()).join(' and ') +
    ' for ' + stages + ' to review.';
}

export const scriptedInterviewer: Interviewer = {
  name: 'Scripted interviewer',
  source: 'scripted',
  promptVersion: 'scripted-1',
  async reply(input: InterviewerInput): Promise<AgentReply> {
    const suggestion = input.intent === 'suggest' ? suggestionsFor(input.asked, 1)[0] : undefined;
    const suggestFailed = input.intent === 'suggest' && suggestion === undefined;
    const patches: Patch[] = input.intent === 'answer' ? answerPatches(input)
      : suggestion && input.asked ? [{ key: input.asked, value: suggestion, classification: 'generated_assumption' }] : [];
    const confused = input.intent === 'answer' && patches.length === 0;
    const asks = nextKey(input, new Set(patches.map(({ key }) => key)), suggestFailed || confused ? input.asked : null);
    const question = asks ? promptFor(asks) : 'That covers what ' + stageDefinitions[input.stage].label + ' needs. Anything you’d change before moving on?';
    return { text: acknowledgement(input, patches, suggestFailed) + ' ' + question, asks, suggestions: suggestionsFor(asks), patches };
  },
};
