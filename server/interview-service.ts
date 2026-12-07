// Agent interview service: project-scoped, author-only, idempotent turns and proposal actions.
// One turn is one atomic batch (user turn, agent turn, context versions, proposals, stale marks
// and the idempotency record). Model replies are validated and fall back to the scripted
// interviewer, and every agent turn records which interviewer and prompt version produced it.
import {
  agentReply, indicators, interviewTurnInput, latestProposals, maxAudioBytes, proposalActionInput, proposalId, stageCoverage, stageKeys,
  transcriptionAudioTypes,
  type AgentReply, type InterviewProposal, type InterviewTurn, type InterviewTurnResponse, type InterviewView,
} from '../src/workflow/interview.ts';
import { lifecycleStages, type LifecycleStage } from '../src/workflow/lifecycle.ts';
import type { Principal } from './auth.ts';
import { hashPayload } from './digest.ts';
import { block, hold, notFound, parse, WorkflowError } from './errors.ts';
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
import { TranscriptionError, type Transcriber } from './transcription.ts';

/** Turns shown per phase; each phase keeps its own window, so long projects never lose a phase. */
const stageTurnLimit = 120;
/** Turns read to rebuild a phase's asked and skipped state. */
const stageStateLimit = 400;
const stageHistoryLimit = 20;
/** The whole interviewer budget, kept under the browser's wait (src/research/interview-client.ts). */
const defaultTimeoutMs = 25_000;
const fallbackName = 'Scripted interviewer (fallback)';

export type InterviewLog = (event: string, detail: Readonly<Record<string, string | number>>) => void;

export interface InterviewServiceDeps {
  readonly stages: StageService;
  readonly primary: Interviewer | null;
  /** Server speech-to-text; null keeps voice on-device only. */
  readonly transcriber?: Transcriber | null;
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
  readonly #transcriber: Transcriber | null;
  readonly #turnLimiter: RateLimiter;
  readonly #actionLimiter: RateLimiter;
  readonly #timeoutMs: number;
  readonly #now: () => string;
  readonly #log: InterviewLog;

  constructor(deps: InterviewServiceDeps) {
    this.#stages = deps.stages;
    this.#primary = deps.primary;
    this.#transcriber = deps.transcriber ?? null;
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
      turns: await this.#turnsByStage(id), proposals, indicators: indicators(proposals),
      transcription: { available: this.#transcriber !== null },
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
    const stageTurns = await this.#stages.store.listTurns(id, stageStateLimit, input.stage);
    const [latest] = await this.#stages.store.listTurns(id, 1);
    const asked = lastAsked(stageTurns);
    const skipped: ReadonlySet<string> = new Set([...skippedKeys(stageTurns), ...(input.intent === 'skip' && asked ? [asked] : [])]);
    const known = knownFacts(snapshot);
    const pending = latestProposals(await this.#stages.store.listProposals(id)).filter(({ status }) => status === 'pending');
    const answered = await this.#answer({
      stage: input.stage, intent: input.intent, text: input.text, inputMode: input.inputMode, asked, known, skipped,
      history: stageTurns.slice(-stageHistoryLimit), invocation: { project: snapshot.project, principal },
    });

    const at = this.#now();
    const userSeq = (latest?.seq ?? 0) + 1;
    const user: InterviewTurn | null = input.intent === 'open' ? null : {
      id: newTurnId(), projectId: id, stage: input.stage, seq: userSeq, role: 'user', text: userTurnText(input.intent, input.text),
      intent: input.intent, inputMode: input.inputMode, asks: null, suggestions: [], patches: [], provider: null, promptVersion: null, createdAt: at,
    };
    const agentId = newTurnId();
    const sourceTurnId = user?.id ?? agentId;
    const plan = planPatches(answered.reply.patches, { projectId: id, stage: input.stage, known, sourceTurnId, principal, at, pending });
    const agent: InterviewTurn = {
      id: agentId, projectId: id, stage: input.stage, seq: user ? userSeq + 1 : userSeq, role: 'agent', text: answered.reply.text, intent: null, inputMode: null,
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
    // Only a status change conflicts with a decision. A seen-only bump (from opening the phase) never blocks one.
    const stale = input.action === 'seen' ? current.version !== input.expectedVersion : input.expectedVersion > current.version;
    if (stale) hold('REVISION_CONFLICT', 'The proposal changed. Reload it and try again.');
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

  /** Speech to text for review. Nothing is recorded: the words become a turn only when sent. */
  async transcribe(principal: Principal, id: string, contentType: string, readAudio: () => Promise<Uint8Array>, language?: string) {
    requireAuthor(principal);
    await this.#stages.project(principal, id);
    if (!this.#transcriber) throw new WorkflowError(503, 'TRANSCRIPTION_UNAVAILABLE', 'Server transcription is not configured. Use on-device speech or type instead.');
    const type = contentType.split(';')[0].trim().toLowerCase();
    if (!(transcriptionAudioTypes as readonly string[]).includes(type)) throw new WorkflowError(415, 'AUDIO_TYPE_UNSUPPORTED', 'Send audio recorded by the browser (WebM, Ogg, MP4, MP3 or WAV).');
    // Cheap checks first: the body is read only for an author, in scope, with a usable audio type.
    const audio = await readAudio();
    if (audio.byteLength === 0) throw new WorkflowError(400, 'AUDIO_EMPTY', 'The recording was empty.');
    if (audio.byteLength > maxAudioBytes) throw new WorkflowError(413, 'AUDIO_TOO_LARGE', 'Recordings are limited to 10 MB. Try a shorter answer.');
    this.#turnLimiter.take(principal.id);
    try {
      return { text: await this.#transcriber.transcribe(audio, type, AbortSignal.timeout(this.#timeoutMs), language) };
    } catch (error) {
      this.#log('transcription_failed', { provider: this.#transcriber.name, error: errorCode(error) });
      if (error instanceof TranscriptionError && error.code === 'NO_SPEECH') throw new WorkflowError(422, 'NO_SPEECH', 'I didn’t catch any words. Try again a little closer to the microphone.');
      if (error instanceof TranscriptionError && error.code === 'UPSTREAM_RATE_LIMITED') throw new WorkflowError(429, 'TRANSCRIPTION_BUSY', 'Transcription is busy. Try again in a moment, or type instead.');
      throw new WorkflowError(502, 'TRANSCRIPTION_FAILED', 'Transcription failed. Try again, or type instead.');
    }
  }

  async #turnsByStage(id: string): Promise<InterviewTurn[]> {
    const byStage = await Promise.all(lifecycleStages.map((stage) => this.#stages.store.listTurns(id, stageTurnLimit, stage)));
    return byStage.flat().sort((left, right) => left.seq - right.seq);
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
    const scripted = agentReply.safeParse(await scriptedInterviewer.reply(input, AbortSignal.timeout(this.#timeoutMs)));
    if (!scripted.success) {
      this.#log('scripted_reply_invalid', { stage: input.stage });
      throw new WorkflowError(500, 'INTERVIEW_REPLY_INVALID', 'The interviewer could not handle that answer. Try a shorter one, or split it into topics.');
    }
    const reply = scripted.data;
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
