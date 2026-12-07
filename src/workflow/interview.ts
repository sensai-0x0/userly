// Agent interview contracts (docs/design/agent-interview). The interview writes the same versioned
// project context the stage documents build on, so there is one source of truth. Turns and
// proposals are append-only. Coverage, key ownership and the backflow indicator are derived here,
// deterministically, so a model can never claim progress or rewrite an earlier stage on its own.
import { z } from 'zod';
import { behaviourFor } from './behaviour-registry.ts';
import { contextKeys, isContextKey, labelOf, type ContextKeyName } from './context-keys.ts';
import { contextKey, type ContextClassification } from './context.ts';
import { lifecycleStage, lifecycleStages, stageDefinitions, type LifecycleStage } from './lifecycle.ts';

const idempotencyKey = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);
const projectId = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);
export const turnId = z.string().regex(/^turn_[a-z0-9-]{8,64}$/);
export const proposalId = z.string().regex(/^prop_[a-z0-9-]{8,64}$/);

export const interviewIntents = ['open', 'answer', 'skip', 'suggest'] as const;
export const interviewIntent = z.enum(interviewIntents);
export type InterviewIntent = z.infer<typeof interviewIntent>;
export const inputModes = ['typed', 'voice', 'chip'] as const;
export const inputMode = z.enum(inputModes);
export type InputMode = z.infer<typeof inputMode>;

/** Only facts the user stated and assumptions the agent offered can come from an interview. */
export const interviewClassification = z.enum(['user_fact', 'generated_assumption']);
export const catalogueKey = contextKey.refine(isContextKey, 'Unknown context key.');

export const maxTurnText = 8_000;
export const maxSuggestions = 4;
export const maxPatches = 12;
/** A context value's limit (context.ts). Longer answers are kept, trimmed to fit, never rejected. */
export const maxPatchValue = 4_000;

export function clampValue(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > maxPatchValue ? trimmed.slice(0, maxPatchValue - 1) + '…' : trimmed;
}

/** What an interviewer (model or scripted) may return. Untrusted until it parses. */
export const agentReply = z.strictObject({
  text: z.string().trim().min(1).max(2_000),
  asks: catalogueKey.nullable(),
  suggestions: z.array(z.string().trim().min(1).max(200)).max(maxSuggestions),
  patches: z.array(z.strictObject({
    key: catalogueKey,
    value: z.string().trim().min(1).max(maxPatchValue),
    classification: interviewClassification,
    reason: z.string().trim().min(1).max(500).optional(),
  })).max(maxPatches),
});
export type AgentReply = z.infer<typeof agentReply>;

export const patchOutcome = z.enum(['written', 'proposed', 'unchanged']);
export const recordedPatch = z.strictObject({
  key: catalogueKey, value: z.string().min(1).max(4_000), classification: interviewClassification, outcome: patchOutcome,
});
export type RecordedPatch = z.infer<typeof recordedPatch>;

export const interviewTurn = z.strictObject({
  id: turnId,
  projectId,
  stage: lifecycleStage,
  seq: z.number().int().min(1),
  role: z.enum(['agent', 'user']),
  text: z.string().max(maxTurnText),
  intent: interviewIntent.nullable(),
  inputMode: inputMode.nullable(),
  /** The key an agent turn asks about next; null when the stage has nothing left to ask. */
  asks: catalogueKey.nullable(),
  suggestions: z.array(z.string().min(1).max(200)).max(maxSuggestions),
  patches: z.array(recordedPatch).max(maxPatches),
  /** Which interviewer produced an agent turn, and with which prompt version. Null for user turns. */
  provider: z.string().max(80).nullable(),
  promptVersion: z.string().max(40).nullable(),
  createdAt: z.iso.datetime(),
});
export type InterviewTurn = z.infer<typeof interviewTurn>;

export const proposalStatus = z.enum(['pending', 'accepted', 'dismissed']);
export const interviewProposal = z.strictObject({
  id: proposalId,
  projectId,
  /** Append-only: every status or seen change is a new version. */
  version: z.number().int().min(1),
  fromStage: lifecycleStage,
  toStage: lifecycleStage,
  key: catalogueKey,
  before: z.string().min(1).max(4_000),
  after: z.string().min(1).max(4_000),
  classification: interviewClassification,
  reason: z.string().min(1).max(500),
  sourceTurnId: turnId,
  status: proposalStatus,
  seen: z.boolean(),
  actor: z.string().min(1).max(120),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type InterviewProposal = z.infer<typeof interviewProposal>;

export const indicatorStates = ['none', 'glow-first', 'glow', 'resolved'] as const;
export type IndicatorState = (typeof indicatorStates)[number];

// ── HTTP contracts ───────────────────────────────────────────────────────────

export const interviewTurnInput = z.strictObject({
  key: idempotencyKey,
  stage: lifecycleStage,
  intent: interviewIntent,
  text: z.string().max(maxTurnText).default(''),
  inputMode: inputMode.default('typed'),
}).refine((input) => input.intent !== 'answer' || input.text.trim().length > 0, { message: 'An answer needs text.', path: ['text'] });
export type InterviewTurnInput = z.infer<typeof interviewTurnInput>;

export const proposalAction = z.enum(['accept', 'dismiss', 'seen']);
export const proposalActionInput = z.strictObject({ key: idempotencyKey, action: proposalAction, expectedVersion: z.number().int().min(1) });

export const keyStatus = z.enum(['settled', 'assumed', 'missing']);
export const stageCoverageView = z.strictObject({
  stage: lifecycleStage,
  label: z.string(),
  confidence: z.number().min(0).max(1),
  complete: z.boolean(),
  keys: z.array(z.strictObject({
    key: catalogueKey, label: z.string(), owner: lifecycleStage, required: z.boolean(), status: keyStatus, value: z.string().nullable(),
  })),
});
export type StageCoverage = z.infer<typeof stageCoverageView>;

export const interviewProviderView = z.strictObject({ name: z.string(), source: z.enum(['model', 'scripted']) });

export const interviewView = z.strictObject({
  projectId,
  provider: interviewProviderView,
  stages: z.array(stageCoverageView),
  turns: z.array(interviewTurn),
  proposals: z.array(interviewProposal),
  /** Whether the server can transcribe recorded audio (the fallback when on-device speech is missing). */
  transcription: z.strictObject({ available: z.boolean() }),
  indicators: z.strictObject(Object.fromEntries(lifecycleStages.map((stage) => [stage, z.enum(indicatorStates)])) as
    Record<LifecycleStage, z.ZodEnum<{ [K in IndicatorState]: K }>>),
});
export type InterviewView = z.infer<typeof interviewView>;

export const interviewTurnResponse = z.strictObject({
  user: interviewTurn.nullable(),
  agent: interviewTurn,
  coverage: stageCoverageView,
  proposals: z.array(interviewProposal),
  replayed: z.boolean(),
});
export type InterviewTurnResponse = z.infer<typeof interviewTurnResponse>;

export const proposalActionResponse = z.strictObject({ proposal: interviewProposal, replayed: z.boolean() });
export const transcriptionResponse = z.strictObject({ text: z.string().min(1).max(maxTurnText) });

/** Audio the transcription endpoint accepts: what MediaRecorder produces across browsers. */
export const transcriptionAudioTypes = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav'] as const;
export const maxAudioBytes = 10 * 1024 * 1024;

// ── Pure domain rules ────────────────────────────────────────────────────────

export interface KnownFact { readonly value: string; readonly classification: ContextClassification }
export interface StageKey { readonly key: ContextKeyName; readonly owner: LifecycleStage; readonly required: boolean }

function keysDocumentedBy(stage: LifecycleStage): ContextKeyName[] {
  const { document, profile } = behaviourFor(stage);
  const ordered = [...profile.requiredContext, ...profile.optionalContext, ...document.sections.flatMap(({ contextKeys }) => contextKeys)];
  return [...new Set(ordered)].filter(isContextKey);
}

const owners: ReadonlyMap<string, LifecycleStage> = new Map(
  [...lifecycleStages].reverse().flatMap((stage) => keysDocumentedBy(stage).map((key) => [key, stage] as const)),
);

/** The first stage, in lifecycle order, whose document uses the key. */
export function keyOwner(key: string): LifecycleStage | null {
  return owners.get(key) ?? null;
}

/** Keys a stage's interview covers: required first, then optional, each with its owning stage. */
export function stageKeys(stage: LifecycleStage): StageKey[] {
  const required = new Set(behaviourFor(stage).profile.requiredContext);
  return keysDocumentedBy(stage).map((key) => ({ key, owner: keyOwner(key)!, required: required.has(key) }));
}

/** True when `earlier` comes strictly before `later` in the lifecycle. */
export function isEarlierStage(earlier: LifecycleStage, later: LifecycleStage): boolean {
  return lifecycleStages.indexOf(earlier) < lifecycleStages.indexOf(later);
}

const completeThreshold = 0.75;

/** How settled a stage is: required keys weigh double, assumptions count half. */
export function stageCoverage(stage: LifecycleStage, known: ReadonlyMap<string, KnownFact>): StageCoverage {
  const keys = stageKeys(stage).map(({ key, owner, required }) => {
    const fact = known.get(key);
    const status = !fact ? 'missing' as const : fact.classification === 'generated_assumption' ? 'assumed' as const : 'settled' as const;
    return { key, label: labelOf(key), owner, required, status, value: fact?.value ?? null };
  });
  const weight = (required: boolean) => (required ? 2 : 1);
  const score = { settled: 1, assumed: 0.5, missing: 0 } as const;
  const total = keys.reduce((sum, item) => sum + weight(item.required), 0);
  const earned = keys.reduce((sum, item) => sum + weight(item.required) * score[item.status], 0);
  const confidence = total === 0 ? 1 : Math.round((earned / total) * 100) / 100;
  const requiredCovered = keys.every((item) => !item.required || item.status !== 'missing');
  return { stage, label: stageDefinitions[stage].label, confidence, complete: requiredCovered && confidence >= completeThreshold, keys };
}

/** Newest version of each proposal, in creation order. */
export function latestProposals(records: readonly InterviewProposal[]): InterviewProposal[] {
  const latest = new Map<string, InterviewProposal>();
  for (const record of records) {
    if ((latest.get(record.id)?.version ?? 0) < record.version) latest.set(record.id, record);
  }
  return [...latest.values()].sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
}

/**
 * Backflow indicator for a stage. A pending update glows; the first time a stage is ever updated,
 * the ↖ "updated" arrow shows until the user has seen it. Once everything is resolved, a calm dot.
 */
export function indicatorFor(stage: LifecycleStage, proposals: readonly InterviewProposal[]): IndicatorState {
  const targeting = latestProposals(proposals).filter(({ toStage }) => toStage === stage);
  if (targeting.length === 0) return 'none';
  if (!targeting.some(({ status }) => status === 'pending')) return 'resolved';
  return targeting.some(({ seen }) => seen) ? 'glow' : 'glow-first';
}

export function indicators(proposals: readonly InterviewProposal[]): Record<LifecycleStage, IndicatorState> {
  return Object.fromEntries(lifecycleStages.map((stage) => [stage, indicatorFor(stage, proposals)])) as Record<LifecycleStage, IndicatorState>;
}

/** The plain-language question for a key. */
export function promptFor(key: string): string {
  return isContextKey(key) ? contextKeys[key].prompt : 'Tell me about ' + labelOf(key).toLowerCase() + '.';
}
