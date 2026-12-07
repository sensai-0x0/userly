// Agent interview A2: the Claude interviewer against a fake SDK client, and environment selection.
import assert from 'node:assert/strict';
import test from 'node:test';
import type Anthropic from '@anthropic-ai/sdk';
import { createClaudeInterviewer, InterviewerError } from '../server/interview-claude.ts';
import { interviewerFromEnvironment } from '../server/interview-provider.ts';
import type { InterviewerInput } from '../server/interviewer.ts';
import { agentReply } from '../src/workflow/interview.ts';

const input: InterviewerInput = {
  stage: 'ideation', intent: 'answer', text: 'Teams lose research context', inputMode: 'typed', asked: 'problem',
  known: new Map(), skipped: new Set(), history: [],
};

type ParseParams = Record<string, unknown>;

function fakeClient(result: unknown | (() => never)) {
  const calls: { params: ParseParams; options: { signal?: AbortSignal } }[] = [];
  const client = { beta: { messages: { parse: async (params: ParseParams, options: { signal?: AbortSignal }) => {
    calls.push({ params, options });
    if (typeof result === 'function') return (result as () => never)();
    return result;
  } } } };
  return { client: client as unknown as Anthropic, calls };
}

const parsed = {
  text: 'Got it. Who feels that most?', asks: 'audience', suggestions: ['Researchers', 'PMs'],
  patches: [{ key: 'problem', value: 'Teams lose research context', classification: 'user_fact', reason: null }],
};

test('a structured reply is mapped to the interview contract', async () => {
  const { client, calls } = fakeClient({ stop_reason: 'end_turn', parsed_output: parsed });
  const interviewer = createClaudeInterviewer({ model: 'claude-sonnet-5-5', effort: 'medium', client });
  const signal = AbortSignal.timeout(1_000);
  const reply = agentReply.parse(await interviewer.reply(input, signal));
  assert.equal(reply.asks, 'audience');
  assert.deepEqual(reply.patches, [{ key: 'problem', value: 'Teams lose research context', classification: 'user_fact' }], 'a null reason is dropped');
  assert.equal(interviewer.source, 'model');
  assert.match(interviewer.name, /claude-sonnet-5-5/);

  const [{ params, options }] = calls;
  assert.equal(params.model, 'claude-sonnet-5-5');
  assert.equal(params.fallbacks, 'default', 'refusals fall back server-side');
  assert.deepEqual(params.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(options.signal, signal);
  const system = params.system as { text: string; cache_control?: unknown }[];
  assert.deepEqual(system[0].cache_control, { type: 'ephemeral' }, 'the phase prompt is cached');
  assert.match(system[0].text, /Ideation/);
  assert.equal((params.output_config as { effort: string }).effort, 'medium');
  assert.ok(!('thinking' in params), 'thinking stays adaptive by default');
});

test('refusals, truncation and transport failures raise typed errors for the fallback', async () => {
  const refused = createClaudeInterviewer({ model: 'm', effort: 'low', client: fakeClient({ stop_reason: 'refusal', parsed_output: null }).client });
  await assert.rejects(refused.reply(input, AbortSignal.timeout(1_000)), (error: unknown) => error instanceof InterviewerError && error.code === 'MODEL_REFUSED');

  const truncated = createClaudeInterviewer({ model: 'm', effort: 'low', client: fakeClient({ stop_reason: 'max_tokens', parsed_output: null }).client });
  await assert.rejects(truncated.reply(input, AbortSignal.timeout(1_000)), (error: unknown) => error instanceof InterviewerError && error.code === 'MODEL_OUTPUT_INVALID');

  const offline = createClaudeInterviewer({ model: 'm', effort: 'low', client: fakeClient(() => { throw new TypeError('fetch failed'); }).client });
  await assert.rejects(offline.reply(input, AbortSignal.timeout(1_000)), (error: unknown) => error instanceof InterviewerError && error.code === 'UPSTREAM_FAILED');
});

test('Claude is an explicit opt-in, never switched on by a key alone, and fails fast on bad configuration', () => {
  assert.equal(interviewerFromEnvironment({}), null, 'no configuration: scripted interviewer');
  assert.equal(interviewerFromEnvironment({ ANTHROPIC_API_KEY: 'k' }), null, 'a key set for something else never routes interview content out');
  const claude = interviewerFromEnvironment({ ANTHROPIC_API_KEY: 'test-key', USERLY_INTERVIEW_PROVIDER: 'claude' });
  assert.match(claude?.name ?? '', /claude-sonnet-5-5/, 'Sonnet 5.5 by default');
  assert.match(interviewerFromEnvironment({ ANTHROPIC_API_KEY: 'k', USERLY_INTERVIEW_PROVIDER: 'claude', USERLY_INTERVIEW_MODEL: 'claude-opus-5-5' })?.name ?? '', /claude-opus-5-5/);
  const long = interviewerFromEnvironment({ ANTHROPIC_API_KEY: 'k', USERLY_INTERVIEW_PROVIDER: 'claude', USERLY_INTERVIEW_MODEL: 'x'.repeat(120) });
  assert.ok((long?.name.length ?? 0) <= 80, 'the recorded provider name always fits the turn contract');
  assert.throws(() => interviewerFromEnvironment({ USERLY_INTERVIEW_PROVIDER: 'gpt' }), /not available/);
  assert.throws(() => interviewerFromEnvironment({ ANTHROPIC_API_KEY: 'k', USERLY_INTERVIEW_PROVIDER: 'claude', USERLY_INTERVIEW_EFFORT: 'extreme' }), /effort/i);
});
