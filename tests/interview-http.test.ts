// Agent interview A1: the interview API over HTTP with the scripted interviewer. Turns write
// versioned context, later stages propose changes to earlier ones, and the indicator follows.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test, { type TestContext } from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { InterviewService } from '../server/interview-service.ts';
import type { Interviewer } from '../server/interviewer.ts';
import type { Transcriber } from '../server/transcription.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';
import { contextResponse } from '../src/workflow/stage-http-contracts.ts';
import { interviewTurnResponse, interviewView, proposalActionResponse } from '../src/workflow/interview.ts';

function credential(id: string, role: Principal['role'], projects: Principal['projects']) {
  const token = 'interview-credential-' + id;
  return { token, principal: { id, role, projects, tokenSha256: tokenDigest(token) } };
}

const author = credential('author', 'author', ['fixture']);
const reviewer = credential('reviewer', 'reviewer', ['fixture']);
const outsider = credential('outsider', 'author', ['other']);

interface Options { readonly primary?: Interviewer | null; readonly turnsPerMinute?: number; readonly transcriber?: Transcriber | null }

async function harness(t: TestContext, options: Options = {}) {
  const store = new SqliteStore(':memory:');
  const stageStore = new MemoryStageStore();
  const stages = new StageService({ store: stageStore, projects: store, provider: null, sleep: async () => {}, random: () => 0 });
  const interview = new InterviewService({
    stages, primary: options.primary ?? null, turnsPerMinute: options.turnsPerMinute, transcriber: options.transcriber ?? null,
  });
  const principals = [author.principal, reviewer.principal, outsider.principal];
  const server = createWorkflowServer(new WorkflowRunner(store), principals, null, stages, undefined, null, null, {}, interview);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await store.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/projects';
  let keys = 0;
  async function call(method: string, path: string, token: string, status: number, body?: unknown) {
    const response = await fetch(base + path, {
      method, headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, method + ' ' + path + ': ' + text);
    return JSON.parse(text) as unknown;
  }
  const view = async () => interviewView.parse(await call('GET', '/fixture/interview', author.token, 200));
  const turn = async (body: Record<string, unknown>, status = 200, token = author.token) => {
    const result = await call('POST', '/fixture/interview/turns', token, status, { key: 'turn-' + ++keys, ...body });
    return status === 200 ? interviewTurnResponse.parse(result) : result;
  };
  const act = async (id: string, action: string, expectedVersion: number, status = 200) => {
    const result = await call('POST', '/fixture/interview/proposals/' + id, author.token, status, { key: 'act-' + ++keys, action, expectedVersion });
    return status === 200 ? proposalActionResponse.parse(result) : result;
  };
  async function upload(contentType: string, bytes: Uint8Array, status: number, token = author.token) {
    const response = await fetch(base + '/fixture/interview/transcribe?language=en-AU', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': contentType }, body: bytes,
    });
    const text = await response.text();
    assert.equal(response.status, status, 'transcribe: ' + text);
    return JSON.parse(text) as { text?: string; code?: string };
  }
  const context = async () => contextResponse.parse(await call('GET', '/fixture/context', author.token, 200)).items;
  await call('POST', '', author.token, 201, { id: 'fixture', name: 'Acme Research', mode: 'fixture' });
  return { call, view, turn, act, context, upload };
}

type Turn = Awaited<ReturnType<typeof interviewTurnResponse.parse>>;

async function settleIdeationMarket(h: Awaited<ReturnType<typeof harness>>) {
  await h.turn({ stage: 'ideation', intent: 'open' });
  await h.turn({ stage: 'ideation', intent: 'answer', text: 'Market: Small SaaS teams' });
}

test('an empty interview opens nothing and names the scripted interviewer', async (t) => {
  const h = await harness(t);
  const view = await h.view();
  assert.deepEqual(view.turns, []);
  assert.deepEqual(view.proposals, []);
  assert.equal(view.provider.source, 'scripted');
  assert.deepEqual(Object.values(view.indicators), Array(6).fill('none'));
  assert.equal(view.stages.length, 6);
  assert.equal(view.stages[0].keys.find(({ key }) => key === 'product_name')?.status, 'settled', 'derived from the project name');
});

test('turns write versioned context with interview provenance and raise confidence', async (t) => {
  const h = await harness(t);
  const opened = await h.turn({ stage: 'ideation', intent: 'open' }) as Turn;
  assert.equal(opened.agent.asks, 'problem');
  assert.equal(opened.user, null, 'opening records only the agent turn');

  const answered = await h.turn({ stage: 'ideation', intent: 'answer', text: 'Teams lose research context.', inputMode: 'voice' }) as Turn;
  assert.equal(answered.user?.inputMode, 'voice');
  assert.deepEqual(answered.agent.patches.map(({ key, outcome }) => [key, outcome]), [['problem', 'written']]);
  const problem = (await h.context()).find(({ key }) => key === 'problem');
  assert.equal(problem?.classification, 'user_fact');
  assert.match(problem?.source ?? '', /^interview:turn_/);
  const before = (await h.view()).stages[0].confidence;

  await h.turn({ stage: 'ideation', intent: 'suggest' });
  const view = await h.view();
  assert.ok(view.stages[0].confidence > before);
  const assumed = (await h.context()).find(({ key }) => key === 'audience');
  assert.equal(assumed?.classification, 'generated_assumption', 'Suggest for me is recorded as an assumption');
  assert.equal(view.stages[0].keys.find(({ key }) => key === 'audience')?.status, 'assumed');
  assert.deepEqual(view.turns.map(({ seq }) => seq), [1, 2, 3, 4, 5]);
});

test('turns are idempotent by key and reject a reused key with a different body', async (t) => {
  const h = await harness(t);
  const body = { key: 'same-key', stage: 'ideation', intent: 'open' };
  const first = interviewTurnResponse.parse(await h.call('POST', '/fixture/interview/turns', author.token, 200, body));
  const replay = interviewTurnResponse.parse(await h.call('POST', '/fixture/interview/turns', author.token, 200, body));
  assert.equal(replay.replayed, true);
  assert.equal(replay.agent.id, first.agent.id);
  assert.equal((await h.view()).turns.length, 1);
  await h.call('POST', '/fixture/interview/turns', author.token, 409, { ...body, stage: 'pmf' });
});

test('a later stage proposes changes to an earlier one instead of overwriting it', async (t) => {
  const h = await harness(t);
  await settleIdeationMarket(h);
  await h.turn({ stage: 'pmf', intent: 'open' });
  const changed = await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Design agencies' }) as Turn;
  assert.deepEqual(changed.agent.patches.map(({ key, outcome }) => [key, outcome]), [['market', 'proposed']]);
  assert.equal((await h.context()).find(({ key }) => key === 'market')?.value, 'Small SaaS teams', 'nothing settled is rewritten silently');

  let view = await h.view();
  assert.equal(view.indicators.ideation, 'glow-first');
  assert.equal(view.indicators.pmf, 'none');
  const [pending] = view.proposals;
  assert.equal(pending.fromStage, 'pmf');
  assert.equal(pending.toStage, 'ideation');
  assert.equal(pending.before, 'Small SaaS teams');
  assert.equal(pending.after, 'Design agencies');

  const seen = await h.act(pending.id, 'seen', 1) as Awaited<ReturnType<typeof proposalActionResponse.parse>>;
  assert.equal(seen.proposal.seen, true);
  view = await h.view();
  assert.equal(view.indicators.ideation, 'glow', 'the arrow shows only until first seen');

  const accepted = await h.act(pending.id, 'accept', 2) as Awaited<ReturnType<typeof proposalActionResponse.parse>>;
  assert.equal(accepted.proposal.status, 'accepted');
  const market = (await h.context()).find(({ key }) => key === 'market');
  assert.equal(market?.value, 'Design agencies');
  assert.equal(market?.version, 2, 'acceptance appends a new version');
  assert.equal((await h.view()).indicators.ideation, 'resolved');
  await h.act(pending.id, 'accept', 3, 409);
});

test('dismissing keeps the earlier answer and records the decision', async (t) => {
  const h = await harness(t);
  await settleIdeationMarket(h);
  await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Design agencies' });
  const [pending] = (await h.view()).proposals;
  const dismissed = await h.act(pending.id, 'dismiss', 1) as Awaited<ReturnType<typeof proposalActionResponse.parse>>;
  assert.equal(dismissed.proposal.status, 'dismissed');
  assert.equal((await h.context()).find(({ key }) => key === 'market')?.value, 'Small SaaS teams');
  assert.equal((await h.view()).indicators.ideation, 'resolved');
});

test('a proposal cannot be accepted once its earlier answer has changed', async (t) => {
  const h = await harness(t);
  await settleIdeationMarket(h);
  await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Design agencies' });
  await h.turn({ stage: 'ideation', intent: 'answer', text: 'Market: Fintech startups' });
  const [pending] = (await h.view()).proposals;
  const outcome = await h.act(pending.id, 'accept', 1, 409) as { code: string };
  assert.equal(outcome.code, 'PROPOSAL_OUTDATED');
});

test('an invalid model reply falls back to the scripted interviewer and says so', async (t) => {
  const broken: Interviewer = { name: 'Broken model', source: 'model', promptVersion: 'test-1', reply: async () => ({ nonsense: true }) };
  const h = await harness(t, { primary: broken });
  const opened = await h.turn({ stage: 'ideation', intent: 'open' }) as Turn;
  assert.equal(opened.agent.provider, 'Scripted interviewer (fallback)');
  assert.equal(opened.agent.asks, 'problem');
});

test('a failing model falls back without losing the turn, and a repeated answer changes nothing', async (t) => {
  const failing: Interviewer = { name: 'Down model', source: 'model', promptVersion: 'test-1', reply: async () => { throw new Error('offline'); } };
  const h = await harness(t, { primary: failing });
  await settleIdeationMarket(h);
  const repeated = await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Small SaaS teams' }) as Turn;
  assert.equal(repeated.agent.provider, 'Scripted interviewer (fallback)');
  assert.deepEqual(repeated.agent.patches.map(({ outcome }) => outcome), ['unchanged']);
  assert.deepEqual((await h.view()).proposals, [], 'restating an earlier answer proposes nothing');
});

test('a valid model reply is used, but cannot ask about another stage or invent keys', async (t) => {
  const model: Interviewer = {
    name: 'Fake model', source: 'model', promptVersion: 'test-1',
    reply: async () => ({ text: 'What journey matters?', asks: 'journey', suggestions: [], patches: [{ key: 'not_a_key', value: 'x', classification: 'user_fact' }] }),
  };
  const h = await harness(t, { primary: model });
  const opened = await h.turn({ stage: 'ideation', intent: 'open' }) as Turn;
  assert.equal(opened.agent.provider, 'Scripted interviewer (fallback)', 'journey is not an Ideation key and not_a_key is unknown');

  const good: Interviewer = { ...model, reply: async () => ({ text: 'Who feels it most?', asks: 'audience', suggestions: ['Researchers'], patches: [] }) };
  const h2 = await harness(t, { primary: good });
  const turn = await h2.turn({ stage: 'ideation', intent: 'open' }) as Turn;
  assert.equal(turn.agent.provider, 'Fake model');
  assert.equal(turn.agent.promptVersion, 'test-1');
  assert.equal(turn.agent.text, 'Who feels it most?');
});

test('roles, scope and rate limits are enforced', async (t) => {
  const h = await harness(t, { turnsPerMinute: 2 });
  await h.turn({ stage: 'ideation', intent: 'open' }, 403, reviewer.token);
  await h.call('GET', '/fixture/interview', outsider.token, 403);
  await h.call('POST', '/fixture/interview/turns', author.token, 400, { key: 'bad', stage: 'ideation', intent: 'answer', text: '' });
  await h.turn({ stage: 'ideation', intent: 'open' });
  await h.turn({ stage: 'ideation', intent: 'skip' });
  const limited = await h.turn({ stage: 'ideation', intent: 'skip' }, 429) as { code: string };
  assert.equal(limited.code, 'RATE_LIMITED');
  await h.call('POST', '/fixture/interview/proposals/prop_missing00', author.token, 404, { key: 'x-1', action: 'seen', expectedVersion: 1 });
});

test('server transcription is offered only when configured, and validates what it receives', async (t) => {
  const off = await harness(t);
  assert.deepEqual((await off.view()).transcription, { available: false });
  assert.equal((await off.upload('audio/webm', new Uint8Array([1, 2]), 503)).code, 'TRANSCRIPTION_UNAVAILABLE');

  const received: { bytes: number; contentType: string; language?: string }[] = [];
  const transcriber: Transcriber = {
    name: 'Fake transcriber',
    transcribe: async (audio, contentType, _signal, language) => {
      received.push({ bytes: audio.byteLength, contentType, language });
      return 'Teams lose research context';
    },
  };
  const on = await harness(t, { transcriber });
  assert.deepEqual((await on.view()).transcription, { available: true });
  const result = await on.upload('audio/webm;codecs=opus', new Uint8Array([1, 2, 3]), 200);
  assert.equal(result.text, 'Teams lose research context');
  assert.deepEqual(received, [{ bytes: 3, contentType: 'audio/webm', language: 'en-AU' }]);
  assert.equal((await on.upload('text/plain', new Uint8Array([1]), 415)).code, 'AUDIO_TYPE_UNSUPPORTED');
  assert.equal((await on.upload('audio/webm', new Uint8Array(0), 400)).code, 'AUDIO_EMPTY');
  assert.equal((await on.upload('audio/webm', new Uint8Array(10 * 1024 * 1024 + 1), 413)).code, 'AUDIO_TOO_LARGE');
  await on.upload('audio/webm', new Uint8Array([1]), 403, reviewer.token);
  assert.deepEqual((await on.view()).turns, [], 'transcribing records nothing until the words are sent');
});

test('review fixes: long answers, repeated changes, the seen race and long histories', async (t) => {
  const h = await harness(t, { turnsPerMinute: 10_000 });
  await h.turn({ stage: 'ideation', intent: 'open' });
  const long = await h.turn({ stage: 'ideation', intent: 'answer', text: 'x'.repeat(5_000) }) as Turn;
  assert.equal(long.agent.patches[0].outcome, 'written', 'an answer over the context limit is kept, not a 500');
  assert.ok(((await h.context()).find(({ key }) => key === 'problem')?.value.length ?? 0) <= 4_000);

  await h.turn({ stage: 'ideation', intent: 'answer', text: 'Market: Small SaaS teams' });
  await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Design agencies' });
  const again = await h.turn({ stage: 'pmf', intent: 'answer', text: 'Market: Design agencies' }) as Turn;
  assert.deepEqual(again.agent.patches.map(({ outcome }) => outcome), ['proposed']);
  assert.deepEqual(again.proposals, [], 'restating a pending change does not create a second proposal');
  const [pending] = (await h.view()).proposals;
  assert.equal((await h.view()).proposals.length, 1);

  await h.act(pending.id, 'seen', 1);
  const accepted = await h.act(pending.id, 'accept', 1) as Awaited<ReturnType<typeof proposalActionResponse.parse>>;
  assert.equal(accepted.proposal.status, 'accepted', 'a seen-only change never blocks the decision the person just made');

  await h.turn({ stage: 'ideation', intent: 'skip' });
  for (let index = 0; index < 110; index += 1) await h.turn({ stage: 'discovery', intent: 'skip' });
  const view = await h.view();
  assert.ok(view.turns.some(({ stage }) => stage === 'ideation'), 'older phases keep their transcript after 200+ turns');
  const back = await h.turn({ stage: 'ideation', intent: 'skip' }) as Turn;
  assert.notEqual(back.agent.asks, 'audience', 'a key skipped long ago is still remembered as skipped');
});
