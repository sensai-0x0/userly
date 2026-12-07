// Agent interview through the single model gateway (ADR 0006): a registered task kind, fixture
// projects only, structured output, typed failures, and an explicit transfer approval for Anthropic.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createGatewayInterviewer, interviewerFromGateway, InterviewerError } from '../server/interview-gateway.ts';
import type { InterviewerInput } from '../server/interviewer.ts';
import { createMockModelAdapter } from '../server/llm-adapters.ts';
import { loadLlmConfiguration } from '../server/llm-config.ts';
import type { ProviderRequest } from '../server/llm-provider-contracts.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { ModelGateway } from '../server/model-provider.ts';
import type { Project } from '../src/workflow/contracts.ts';
import { agentReply } from '../src/workflow/interview.ts';

const config = loadLlmConfiguration({ APP_ENV: 'test' });
if (config.mode !== 'mock') throw new Error('Mock configuration required.');
const mock = config;

const principal: Principal = { id: 'author', role: 'author', kind: 'human', projects: ['fixture'], tokenSha256: tokenDigest('interview-gateway-0001') };
const project = (mode: Project['mode']) => ({ id: 'fixture', mode, revision: 3 }) as unknown as Project;

function input(mode: Project['mode'] = 'fixture'): InterviewerInput {
  return {
    stage: 'ideation', intent: 'answer', text: 'Teams lose research context', inputMode: 'typed', asked: 'problem',
    known: new Map(), skipped: new Set(), history: [], invocation: { project: project(mode), principal },
  };
}

const reply = {
  text: 'Got it. Who feels that most?', asks: 'audience', suggestions: ['Researchers'],
  patches: [{ key: 'problem', value: 'Teams lose research context', classification: 'user_fact', reason: null }],
};

function harness(script: Parameters<typeof createMockModelAdapter>[0]) {
  const store = new SqliteInvocationStore(':memory:');
  const requests: ProviderRequest[] = [];
  const adapter = createMockModelAdapter((request) => { requests.push(request); return script!(request); });
  const gateway = new ModelGateway(mock, store, adapter);
  const interviewer = createGatewayInterviewer({ gateway, tenantId: mock.tenantId, profile: mock.profiles.balanced });
  return { store, requests, interviewer };
}

test('an interview turn is a registered gateway task with structured output on synthetic data', async () => {
  const h = harness(() => ({ text: JSON.stringify(reply), usage: { status: 'reported', inputTokens: 4, outputTokens: 4, billedUsdMicros: 0 } }));
  try {
    const output = agentReply.parse(await h.interviewer.reply(input(), AbortSignal.timeout(5_000)));
    assert.equal(output.asks, 'audience');
    assert.deepEqual(output.patches, [{ key: 'problem', value: 'Teams lose research context', classification: 'user_fact' }]);
    const [request] = h.requests;
    assert.equal(request.task.kind, 'interview_turn');
    assert.equal(request.task.owner.kind, 'interview');
    assert.equal(request.dataClass, 'synthetic');
    assert.equal(request.output.kind, 'json');
    assert.equal((request.output as { schema: { additionalProperties?: boolean } }).schema.additionalProperties, false);
    assert.match(request.system, /senior UX researcher/);
    assert.match(request.input, /<asked>problem<\/asked>/);
    assert.equal(request.task.profile.id, 'balanced');
  } finally {
    h.store.close();
  }
});

test('research projects and unscoped calls never reach the gateway', async () => {
  const h = harness(() => ({ text: JSON.stringify(reply) }));
  try {
    await assert.rejects(h.interviewer.reply(input('research'), AbortSignal.timeout(5_000)),
      (error: unknown) => error instanceof InterviewerError && error.code === 'DATA_POLICY_DENIED');
    const { invocation: _ignored, ...unscoped } = input();
    await assert.rejects(h.interviewer.reply(unscoped, AbortSignal.timeout(5_000)),
      (error: unknown) => error instanceof InterviewerError && error.code === 'DATA_POLICY_DENIED');
    assert.equal(h.requests.length, 0);
  } finally {
    h.store.close();
  }
});

test('gateway failures become typed interviewer errors for the scripted fallback', async () => {
  const limited = harness(() => ({ failure: 'RATE_LIMITED', usage: { status: 'not_incurred' } }));
  const refused = harness(() => ({ text: 'x', stop: 'refusal' }));
  const garbled = harness(() => ({ text: JSON.stringify({ nonsense: true }), usage: { status: 'reported', inputTokens: 1, outputTokens: 1, billedUsdMicros: 0 } }));
  try {
    await assert.rejects(limited.interviewer.reply(input(), AbortSignal.timeout(5_000)),
      (error: unknown) => error instanceof InterviewerError && error.code === 'UPSTREAM_RATE_LIMITED');
    await assert.rejects(refused.interviewer.reply(input(), AbortSignal.timeout(5_000)),
      (error: unknown) => error instanceof InterviewerError && error.code === 'MODEL_REFUSED');
    await assert.rejects(garbled.interviewer.reply(input(), AbortSignal.timeout(5_000)),
      (error: unknown) => error instanceof InterviewerError && error.code === 'MODEL_OUTPUT_INVALID');
  } finally {
    limited.store.close();
    refused.store.close();
    garbled.store.close();
  }
});

test('Claude interviews only through an Anthropic gateway with an explicit transfer approval', () => {
  const store = new SqliteInvocationStore(':memory:');
  try {
    assert.equal(interviewerFromGateway(loadLlmConfiguration({ APP_ENV: 'test', LLM_MODE: 'disabled' }), null, {}).interviewer, null);
    const local = interviewerFromGateway(mock, new ModelGateway(mock, store, createMockModelAdapter()), {});
    assert.equal(local.interviewer, null, 'the local fixture model adds nothing over the scripted interviewer');
    const anthropic = { ...mock, mode: 'anthropic' as const, apiKey: 'synthetic-key', transport: undefined,
      profiles: { ...mock.profiles, balanced: { ...mock.profiles.balanced, provider: 'anthropic' as const, model: 'claude-sonnet-5-5' } } };
    const gateway = { mode: 'anthropic' } as unknown as ModelGateway;
    const unapproved = interviewerFromGateway(anthropic, gateway, {});
    assert.equal(unapproved.interviewer, null);
    assert.match(unapproved.reason, /USERLY_INTERVIEW_TRANSFER_APPROVED/);
    const approved = interviewerFromGateway(anthropic, gateway, { USERLY_INTERVIEW_TRANSFER_APPROVED: 'true' });
    assert.match(approved.interviewer?.name ?? '', /claude-sonnet-5-5/);
  } finally {
    store.close();
  }
});
