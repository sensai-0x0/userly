// Pure helpers that turn an interviewer reply into store writes. A patch to a key an earlier stage
// owns, which already holds a different value, becomes a proposal for that stage instead of a write.
import { randomUUID } from 'node:crypto';
import type { Principal } from './auth.ts';
import { derivedFacts } from '../src/workflow/questions.ts';
import {
  isEarlierStage, keyOwner, type AgentReply, type InterviewProposal, type InterviewTurn, type KnownFact, type RecordedPatch,
} from '../src/workflow/interview.ts';
import { stageDefinitions, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import type { ContextAnswer } from './stage-service.ts';
import { stageContext, type StageSnapshot } from './stage-state.ts';

export const newTurnId = () => 'turn_' + randomUUID();
export const newProposalId = () => 'prop_' + randomUUID();

/** Everything the project knows: facts derived from research artifacts, overridden by context. */
export function knownFacts(snapshot: StageSnapshot): Map<string, KnownFact> {
  const derived = derivedFacts(snapshot.project).map(({ key, value }) => [key, { value, classification: 'user_fact' as const }] as const);
  const stored = [...stageContext(snapshot).values()].map(({ key, value, classification }) => [key, { value, classification }] as const);
  return new Map<string, KnownFact>([...derived, ...stored]);
}

/** Keys the user skipped in this stage: the key each skip turn answered. */
export function skippedKeys(stageTurns: readonly InterviewTurn[]): Set<string> {
  const skipped = new Set<string>();
  let asked: string | null = null;
  for (const turn of stageTurns) {
    if (turn.role === 'agent') asked = turn.asks;
    else if (turn.intent === 'skip' && asked) skipped.add(asked);
  }
  return skipped;
}

export function lastAsked(stageTurns: readonly InterviewTurn[]): InterviewTurn["asks"] {
  return stageTurns.filter(({ role }) => role === 'agent').at(-1)?.asks ?? null;
}

export interface PatchPlan {
  readonly recorded: RecordedPatch[];
  readonly writes: ContextAnswer[];
  readonly proposals: InterviewProposal[];
  readonly knownAfter: Map<string, KnownFact>;
}

interface PlanContext {
  readonly projectId: string;
  readonly stage: LifecycleStage;
  readonly known: ReadonlyMap<string, KnownFact>;
  readonly sourceTurnId: string;
  readonly principal: Principal;
  readonly at: string;
  /** Pending proposals: an identical pending change is not proposed again. */
  readonly pending: readonly InterviewProposal[];
}

/** Classify each patch as written, proposed to an earlier stage, or unchanged. Last patch per key wins. */
export function planPatches(patches: AgentReply['patches'], context: PlanContext): PatchPlan {
  const byKey = new Map(patches.map((patch) => [patch.key, patch]));
  const recorded: RecordedPatch[] = [];
  const writes: ContextAnswer[] = [];
  const proposals: InterviewProposal[] = [];
  const knownAfter = new Map(context.known);
  for (const patch of byKey.values()) {
    const current = context.known.get(patch.key);
    const owner = keyOwner(patch.key);
    const base = { key: patch.key, value: patch.value, classification: patch.classification };
    if (current?.value === patch.value) {
      recorded.push({ ...base, outcome: 'unchanged' });
    } else if (current && owner && isEarlierStage(owner, context.stage)) {
      recorded.push({ ...base, outcome: 'proposed' });
      const duplicate = context.pending.some((item) => item.key === patch.key && item.toStage === owner && item.after === patch.value);
      if (!duplicate) proposals.push(proposalFor(patch, current.value, owner, context));
    } else {
      recorded.push({ ...base, outcome: 'written' });
      writes.push(base);
      knownAfter.set(patch.key, { value: patch.value, classification: patch.classification });
    }
  }
  return { recorded, writes, proposals, knownAfter };
}

function proposalFor(patch: AgentReply['patches'][number], before: string, toStage: LifecycleStage, context: PlanContext): InterviewProposal {
  return {
    id: newProposalId(), projectId: context.projectId, version: 1, fromStage: context.stage, toStage, key: patch.key, before,
    after: patch.value, classification: patch.classification,
    reason: patch.reason ?? 'You said this during the ' + stageDefinitions[context.stage].label + ' interview.',
    sourceTurnId: context.sourceTurnId, status: 'pending', seen: false, actor: context.principal.id,
    createdAt: context.at, updatedAt: context.at,
  };
}

/** What a user turn records for intents that carry no typed text. */
export function userTurnText(intent: 'answer' | 'skip' | 'suggest', text: string): string {
  const trimmed = text.trim();
  if (trimmed) return trimmed;
  return intent === 'skip' ? 'Skip' : intent === 'suggest' ? 'Suggest for me' : trimmed;
}
