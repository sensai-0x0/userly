// Agent interview service: project-scoped, author-only, idempotent turns and proposal actions.
// One turn is one atomic batch (user turn, agent turn, context versions, proposals, stale marks
// and the idempotency record). Model replies are validated and fall back to the scripted
// interviewer, and every agent turn records which interviewer and prompt version produced it.
import {
  agentReply, indicators, interviewTurnInput, latestProposals, proposalActionInput, proposalId, stageCoverage, stageKeys,
  type AgentReply, type InterviewProposal, type InterviewTurn, type InterviewTurnResponse, type InterviewView,
} from '../src/workflow/interview.ts';
import { lifecycleStages, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import type { Principal } from './auth.ts';
import { hashPayload } from './digest.ts';
import { block, hold, notFound, parse } from './errors.ts';
import { scriptedInterviewer } from './interview-scripted.ts';
import {
  knownFacts, lastAsked, newTurnId, planPatches, skippedKeys, userTurnText,
} from './interview-writes.ts';
import type { Interviewer, InterviewerInput } from './interviewer.ts';
import { slidingWindowLimiter, type RateLimiter } from './rate-limit.ts';
import { contextWrites, type StageService } from './stage-service.ts';
import type { StageBatch } from './stage-store.ts';
import { invalidationWrites } from './stage-transitions.ts';
import { keyConflict } from './store.ts';

const historyLimit = 200;
const stageHistoryLimit = 20;
const defaultTimeoutMs = 30_000;
const fallbackName = 'Scripted interviewer (fallback)';

export type InterviewLog = (event: string, detail: Readonly<Record<string, string | number>>) => void;

export interface InterviewServiceDeps {
  readonly stages: StageService;
  readonly primary: Interviewer | null;
  readonly turnsPerMinute?: number;
  readonly actionsPerMinute?: number;
  readonly timeoutMs?: number;
  readonly now?: () => string;
  /** Structured diagnostics. Never receives user text or model output. */
  readonly log?: InterviewLog;
}

interface Answered { readonly reply: AgentReply; readonly provider: string; readonly promptVersion: string }

function requireAuthor(principal: Principal) {
  if (principal.role !== 'author') block('ROLE_DENIED', 'The interview is answered by an author.');
}

export class InterviewService {
  readonly #stages: StageService;
  readonly #primary: Interviewer | null;
  readonly #turnLimiter: RateLimiter;
  readonly #actionLimiter: RateLimiter;
  readonly #timeoutMs: number;
  readonly #now: () => string;
  readonly #log: InterviewLog;

  constructor(deps: InterviewServiceDeps) {
    this.#stages = deps.stages;
    this.#primary = deps.primary;
    this.#turnLimiter = slidingWindowLimiter(deps.turnsPerMinute ?? 30);
    this.#actionLimiter = slidingWindowLimiter(deps.actionsPerMinute ?? 120);
    this.#timeoutMs = deps.timeoutMs ?? defaultTimeoutMs;
    this.#now = deps.now ?? (() => new Date().toISOString());
    this.#log = deps.log ?? ((event, detail) => console.warn(JSON.stringify({ component: 'interview', event, ...detail })));
  }

  get provider(): InterviewView['provider'] {
    return this.#primary ? { name: this.#primary.name, source: this.#primary.source } : { name: scriptedInterviewer.name, source: 'scripted' };
  }

  async view(principal: Principal, id: string): Promise<InterviewView> {
    const snapshot = await this.#stages.snapshot(principal, id);
    const known = knownFacts(snapshot);
    const proposals = latestProposals(await this.#stages.store.listProposals(id));
    return {
      projectId: id, provider: this.provider, stages: lifecycleStages.map((stage) => stageCoverage(stage, known)),
      turns: await this.#stages.store.listTurns(id, historyLimit), proposals, indicators: indicators(proposals),
    };
  }

  async turn(principal: Principal, id: string, body: unknown): Promise<InterviewTurnResponse> {
    requireAuthor(principal);
    const input = parse(interviewTurnInput, body);
    const { key, ...rest } = input;
    const replay = await this.#replay<InterviewTurnResponse>(principal, id, 'interview-turn:' + key, rest);
    if (replay) return replay.response;
    this.#turnLimiter.take(principal.id);

    const snapshot = await this.#stages.snapshot(principal, id);
    const history = await this.#stages.store.listTurns(id, historyLimit);
    const stageTurns = history.filter(({ stage }) => stage === input.stage);
    const asked = lastAsked(stageTurns);
    const skipped = skippedKeys(stageTurns);
    if (input.intent === 'skip' && asked) skipped.add(asked);
    const known = knownFacts(snapshot);
    const answered = await this.#answer({
      stage: input.stage, intent: input.intent, text: input.text, inputMode: input.inputMode, asked, known, skipped,
      history: stageTurns.slice(-stageHistoryLimit),
    });

    const at = this.#now();
    let seq = (history.at(-1)?.seq ?? 0) + 1;
    const user: InterviewTurn | null = input.intent === 'open' ? null : {
      id: newTurnId(), projectId: id, stage: input.stage, seq: seq++, role: 'user', text: userTurnText(input.intent, input.text),
      intent: input.intent, inputMode: input.inputMode, asks: null, suggestions: [], patches: [], provider: null, promptVersion: null, createdAt: at,
    };
    const agentId = newTurnId();
    const sourceTurnId = user?.id ?? agentId;
    const plan = planPatches(answered.reply.patches, { projectId: id, stage: input.stage, known, sourceTurnId, principal, at });
    const agent: InterviewTurn = {
      id: agentId, projectId: id, stage: input.stage, seq, role: 'agent', text: answered.reply.text, intent: null, inputMode: null,
      asks: answered.reply.asks, suggestions: answered.reply.suggestions, patches: plan.recorded, provider: answered.provider,
      promptVersion: answered.promptVersion, createdAt: at,
    };
    const context = contextWrites(snapshot, plan.writes, at, { source: 'interview:' + sourceTurnId, stage: input.stage });
    const executions = invalidationWrites(snapshot, at, { contextVersions: new Map(context.map((item) => [item.key, item.version])) });
    const response: InterviewTurnResponse = {
      user, agent, coverage: stageCoverage(input.stage, plan.knownAfter), proposals: plan.proposals, replayed: false,
    };
    await this.#commit(principal, id, 'interview-turn:' + key, rest, response,
      { turns: [...(user ? [user] : []), agent], context, executions, proposals: plan.proposals });
    return response;
  }

  async act(principal: Principal, id: string, rawProposalId: string, body: unknown) {
    requireAuthor(principal);
    const targetId = parse(proposalId, rawProposalId);
    const input = parse(proposalActionInput, body);
    const { key, ...rest } = input;
    const payload = { ...rest, proposal: targetId };
    const replay = await this.#replay<{ proposal: InterviewProposal; replayed: boolean }>(principal, id, 'interview-proposal:' + key, payload);
    if (replay) return replay.response;
    this.#actionLimiter.take(principal.id);

    const snapshot = await this.#stages.snapshot(principal, id);
    const current = latestProposals(await this.#stages.store.listProposals(id)).find((item) => item.id === targetId)
      ?? notFound('PROPOSAL_NOT_FOUND', 'This project has no such proposal.');
    if (current.version !== input.expectedVersion) hold('REVISION_CONFLICT', 'The proposal changed. Reload it and try again.');
    if (input.action !== 'seen' && current.status !== 'pending') hold('PROPOSAL_RESOLVED', 'This proposal was already ' + current.status + '.');
    const at = this.#now();
    if (input.action === 'seen' && current.seen) return { proposal: current, replayed: false };

    const status = input.action === 'accept' ? 'accepted' as const : input.action === 'dismiss' ? 'dismissed' as const : current.status;
    const next: InterviewProposal = { ...current, version: current.version + 1, status, seen: true, actor: principal.id, updatedAt: at };
    const batch: StageBatch = { proposals: [next], ...(input.action === 'accept' ? this.#acceptWrites(snapshot, current, at) : {}) };
    const response = { proposal: next, replayed: false };
    await this.#commit(principal, id, 'interview-proposal:' + key, payload, response, batch);
    return response;
  }

  #acceptWrites(snapshot: Awaited<ReturnType<StageService['snapshot']>>, proposal: InterviewProposal, at: string): StageBatch {
    if (knownFacts(snapshot).get(proposal.key)?.value !== proposal.before) {
      hold('PROPOSAL_OUTDATED', 'The earlier answer changed after this update was proposed. Review the current answer first.');
    }
    const context = contextWrites(snapshot, [{ key: proposal.key, value: proposal.after, classification: proposal.classification }], at,
      { source: 'interview:' + proposal.sourceTurnId, stage: proposal.fromStage });
    const executions = invalidationWrites(snapshot, at, { contextVersions: new Map(context.map((item) => [item.key, item.version])) });
    return { context, executions };
  }

  async #replay<T>(principal: Principal, id: string, commandKey: string, payload: unknown): Promise<{ response: T } | null> {
    await this.#stages.project(principal, id);
    const prior = await this.#stages.store.findCommand(id, commandKey);
    if (!prior) return null;
    if (prior.actor !== principal.id || prior.digest !== hashPayload({ commandKey: commandKey.split(':')[0], payload })) keyConflict(commandKey);
    return { response: { ...(prior.response as T), replayed: true } };
  }

  async #commit(principal: Principal, id: string, commandKey: string, payload: unknown, response: unknown, batch: StageBatch) {
    const digest = hashPayload({ commandKey: commandKey.split(':')[0], payload });
    await this.#stages.store.apply(id, { ...batch, command: { projectId: id, key: commandKey, actor: principal.id, digest, response } });
  }

  /** Ask the primary interviewer, validating its reply; fall back to the scripted one on any failure. */
  async #answer(input: InterviewerInput): Promise<Answered> {
    if (this.#primary) {
      try {
        const raw = await this.#primary.reply(input, AbortSignal.timeout(this.#timeoutMs));
        const parsed = agentReply.safeParse(raw);
        if (parsed.success && asksWithinStage(parsed.data, input.stage)) {
          return { reply: parsed.data, provider: this.#primary.name, promptVersion: this.#primary.promptVersion };
        }
        this.#log('interviewer_reply_invalid', { provider: this.#primary.name, stage: input.stage });
      } catch (error) {
        this.#log('interviewer_failed', { provider: this.#primary.name, stage: input.stage, error: errorCode(error) });
      }
    }
    const reply = agentReply.parse(await scriptedInterviewer.reply(input, AbortSignal.timeout(this.#timeoutMs)));
    return { reply, provider: this.#primary ? fallbackName : scriptedInterviewer.name, promptVersion: scriptedInterviewer.promptVersion };
  }
}

/** A diagnostic code that never carries user text or model output. */
function errorCode(error: unknown): string {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') return error.code;
  return error instanceof Error ? error.name : 'unknown';
}

function asksWithinStage(reply: AgentReply, stage: LifecycleStage): boolean {
  return reply.asks === null || stageKeys(stage).some(({ key }) => key === reply.asks);
}
