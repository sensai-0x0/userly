// RF-06: the deterministic parent graph (LangGraph.js) behind the orchestration port. Routing is
// a pure function of validated state; the existing runner and G01–G05 gate stay the only authority;
// checkpoints recover in-flight runs without duplicate effects; no model or network call is made.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { MemorySaver } from '@langchain/langgraph';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createGraphOrchestrator } from '../server/graph/orchestrator.ts';
import { decisionFor } from '../server/graph/parent-graph.ts';
import { SqliteCheckpointSaver } from '../server/graph/sqlite-saver.ts';
import { MemoryEventOutbox } from '../server/ports/event-outbox.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import { executionState, type Activation } from '../src/workflow/capability-contracts.ts';
import type { Artifact } from '../src/workflow/contracts.ts';

const now = '2026-12-08T00:00:00.000Z';
const project = 'fixture';
const people: Record<string, Principal> = {
  author: { id: 'author', kind: 'human', role: 'author', projects: [project], tokenSha256: tokenDigest('g-author') },
  reviewer: { id: 'reviewer', kind: 'human', role: 'reviewer', projects: [project], tokenSha256: tokenDigest('g-reviewer') },
  assistant: { id: 'assistant', kind: 'agent', role: 'reviewer', projects: [project], tokenSha256: tokenDigest('g-assistant') },
};
const intentData = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};

const activation = (id: string, actor = 'author', kind: Activation['actor']['kind'] = 'human'): Activation => ({
  contractVersion: 'capability-1', activationId: id, source: 'user', tenantId: 'tenant-local', actor: { id: actor, kind },
  projectId: project, purpose: 'Advance the research workflow', commandId: id, eventId: null, causationId: id,
  correlationId: 'corr-' + id, policyVersion: 'workflow-policy-1', requestedAt: now,
});
const command = (revision: number, action: string, data: unknown, phase = 'ideation') =>
  ({ key: `command-${revision + 1}`, expectedRevision: revision, phase, action, data, inputs: [] });

function tempPath(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'userly-graph-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'workflow.sqlite');
}

async function setup(t: TestContext, options: { checkpointer?: unknown; runner?: WorkflowRunner; store?: MemoryStore } = {}) {
  const store = options.store ?? new MemoryStore();
  const runner = options.runner ?? new WorkflowRunner(store, () => now);
  if (!options.store) await runner.createProject(people.author, { id: project, name: 'Graph fixture', mode: 'fixture' });
  const outbox = new MemoryEventOutbox();
  const orchestrator = createGraphOrchestrator({
    runner, outbox, principalOf: (id) => people[id] ?? null, checkpointer: (options.checkpointer ?? new MemorySaver()) as MemorySaver,
  });
  return { store, runner, outbox, orchestrator };
}

async function draftIntent(h: Awaited<ReturnType<typeof setup>>) {
  const state = await h.orchestrator.activate({ activation: activation('act-draft'), capabilityId: 'workflow.command', input: command(0, 'draft_research_intent', intentData) });
  const view = await h.runner.getProject(people.reviewer, project);
  return { state, artifact: view.project.artifacts[0] as Artifact };
}
const review = (artifact: Artifact) => ({ artifactId: artifact.id, digest: artifact.digest, rationale: 'Independent fixture review' });

test('a PASS command is committed through the runner, published once, and reported in the contract', async (t) => {
  const h = await setup(t);
  const { state } = await draftIntent(h);
  assert.ok(executionState.safeParse(state).success, JSON.stringify(state));
  assert.equal(state.status, 'succeeded');
  assert.equal(state.graphVersion, 'parent-graph-1');
  assert.deepEqual(state.outcomes, ['gate:PASS', 'committed:revision:1']);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 1);
  const events = await h.outbox.pending('tenant-local');
  assert.deepEqual(events.map((event) => [event.type, event.changeRef]), [['workflow.committed', { entity: 'project', id: project, revision: 1 }]]);
});

test('G01–G05 parity: the graph produces exactly the project the legacy runner produces', async (t) => {
  const graph = await setup(t);
  await draftIntent(graph);
  const legacyStore = new MemoryStore();
  const legacy = new WorkflowRunner(legacyStore, () => now);
  await legacy.createProject(people.author, { id: project, name: 'Graph fixture', mode: 'fixture' });
  await legacy.execute(people.author, project, command(0, 'draft_research_intent', intentData));
  assert.deepEqual((await graph.runner.getProject(people.author, project)).project, (await legacy.getProject(people.author, project)).project);
});

test('HOLD pauses with its prerequisites and BLOCK fails with its reasons; neither commits', async (t) => {
  const h = await setup(t);
  const held = await h.orchestrator.activate({ activation: activation('act-hold'), capabilityId: 'workflow.command', input: command(5, 'draft_research_intent', intentData) });
  assert.deepEqual([held.status, held.outcomes], ['paused', ['gate:HOLD:REVISION_CONFLICT']]);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 0);
  // A human author may not approve: the gate blocks the reviewer action outright.
  const { artifact } = await draftIntent(h);
  const blocked = await h.orchestrator.activate({ activation: activation('act-block'), capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) });
  assert.deepEqual([blocked.status, blocked.outcomes, blocked.errors[0]?.code], ['failed', ['gate:BLOCK'], 'GATE_BLOCKED']);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 1, 'only the draft committed');
  assert.equal((await h.outbox.pending('tenant-local')).length, 1, 'only the draft published');
});

test('decisionFor: only a lone HUMAN_APPROVER_REQUIRED block on a non-human proposal awaits a human', () => {
  const finalise = (status: 'PASS' | 'HOLD' | 'BLOCK', reasons: string[]) => ({ status, reasons, stage: 'finalise' });
  assert.equal(decisionFor(finalise('BLOCK', ['HUMAN_APPROVER_REQUIRED']), 'agent'), 'await_decision');
  assert.equal(decisionFor(finalise('BLOCK', ['HUMAN_APPROVER_REQUIRED']), 'human'), 'block');
  assert.equal(decisionFor(finalise('BLOCK', ['HUMAN_APPROVER_REQUIRED', 'SELF_REVIEW']), 'agent'), 'block');
  assert.equal(decisionFor(finalise('BLOCK', ['ROLE_DENIED']), 'agent'), 'block');
  assert.equal(decisionFor(finalise('HOLD', ['REVIEW_STALE']), 'agent'), 'hold');
  assert.equal(decisionFor(finalise('PASS', []), 'agent'), 'await_decision');
  assert.equal(decisionFor(finalise('PASS', []), 'human'), 'commit');
  assert.equal(decisionFor({ status: 'PASS', reasons: [], stage: 'draft' }, 'agent'), 'commit');
});

test('an approval is not an authorisation: the gate reruns as the reviewer and a stale proposal is held, not committed', async (t) => {
  const h = await setup(t);
  const { artifact } = await draftIntent(h);
  const agent = activation('act-stale', 'assistant', 'agent');
  await h.orchestrator.activate({ activation: agent, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) });
  // The project moves on while the proposal waits.
  await h.runner.execute(people.author, project, { ...command(1, 'reopen', { rationale: 'Revise the research intent' }), key: 'command-reopen' });
  const after = await h.orchestrator.resume(agent, 'act-stale', { approved: true, reviewerId: 'reviewer' });
  assert.equal(after.status, 'paused');
  assert.ok(after.outcomes.some((item) => item.startsWith('gate:HOLD:')), JSON.stringify(after.outcomes));
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 2, 'the stale approval did not commit');
  assert.equal((await h.outbox.pending('tenant-local')).length, 1);
});

test('routing is deterministic: identical validated input takes the identical path', async (t) => {
  const first = await setup(t);
  const second = await setup(t);
  const a = await draftIntent(first);
  const b = await draftIntent(second);
  assert.deepEqual(await first.orchestrator.path(activation('act-draft'), a.state.runId), await second.orchestrator.path(activation('act-draft'), b.state.runId));
  assert.deepEqual(await first.orchestrator.path(activation('act-draft'), a.state.runId),
    ['validate_activation', 'evaluate_policy', 'dispatch', 'route_result', 'commit', 'publish']);
});

test('an agent cannot finalise alone: the graph pauses for an independent human decision, then commits', async (t) => {
  const h = await setup(t);
  const { artifact } = await draftIntent(h);
  const agent = activation('act-agent', 'assistant', 'agent');
  const paused = await h.orchestrator.activate({ activation: agent, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) });
  assert.equal(paused.status, 'awaiting_approval');
  assert.ok(paused.checkpointId);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 1, 'nothing committed while paused');
  await assert.rejects(h.orchestrator.resume(agent, paused.runId, { approved: true, reviewerId: 'assistant' }), /HUMAN_REVIEWER_REQUIRED/);
  const done = await h.orchestrator.resume(agent, paused.runId, { approved: true, reviewerId: 'reviewer' });
  assert.equal(done.status, 'succeeded');
  assert.deepEqual(done.outcomes, ['proposal:awaiting_decision', 'decision:approved', 'gate:PASS', 'committed:revision:2']);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 2);
});

test('a rejected decision or a cancellation ends the run without committing', async (t) => {
  const h = await setup(t);
  const { artifact } = await draftIntent(h);
  const rejected = activation('act-reject', 'assistant', 'agent');
  await h.orchestrator.activate({ activation: rejected, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) });
  assert.equal((await h.orchestrator.resume(rejected, 'act-reject', { approved: false, reviewerId: 'reviewer' })).status, 'cancelled');
  const cancelled = activation('act-cancel', 'assistant', 'agent');
  await h.orchestrator.activate({ activation: cancelled, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', { ...review(artifact) }) });
  assert.equal((await h.orchestrator.cancel(cancelled, 'act-cancel')).status, 'cancelled');
  await assert.rejects(h.orchestrator.resume(cancelled, 'act-cancel', { approved: true, reviewerId: 'reviewer' }), /RUN_NOT_PAUSED/);
  assert.equal((await h.runner.getProject(people.author, project)).project.revision, 1);
});

test('a paused run survives a restart from its SQLite checkpoint and commits exactly once', async (t) => {
  const path = tempPath(t);
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: project, name: 'Graph fixture', mode: 'fixture' });
  const firstSaver = new SqliteCheckpointSaver(path);
  const first = await setup(t, { checkpointer: firstSaver, runner, store });
  const { artifact } = await draftIntent(first);
  const agent = activation('act-restart', 'assistant', 'agent');
  await first.orchestrator.activate({ activation: agent, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) });
  firstSaver.close();
  const secondSaver = new SqliteCheckpointSaver(path);
  t.after(() => secondSaver.close());
  const second = await setup(t, { checkpointer: secondSaver, runner, store });
  assert.equal((await second.orchestrator.state(agent, 'act-restart')).status, 'awaiting_approval', 'recovered from the checkpoint');
  assert.equal((await second.orchestrator.resume(agent, 'act-restart', { approved: true, reviewerId: 'reviewer' })).status, 'succeeded');
  assert.equal((await second.orchestrator.activate({ activation: agent, capabilityId: 'workflow.command', input: command(1, 'agree_research_direction', review(artifact)) })).status, 'succeeded', 'replay returns the finished run');
  assert.equal((await runner.journal(people.author, project)).length, 2, 'one draft and one review, no duplicate');
});

test('a deterministic denial at commit time is a gate outcome, not a recoverable failure', async (t) => {
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: project, name: 'Graph fixture', mode: 'fixture' });
  const { WorkflowError } = await import('../server/errors.ts');
  const racing = {
    assess: (...args: Parameters<WorkflowRunner['assess']>) => runner.assess(...args),
    execute: async () => { throw new WorkflowError(409, 'REVISION_CONFLICT', 'The project changed.'); },
  } as unknown as WorkflowRunner;
  const h = await setup(t, { runner: racing, store });
  const state = await h.orchestrator.activate({ activation: activation('act-race'), capabilityId: 'workflow.command', input: command(0, 'draft_research_intent', intentData) });
  assert.deepEqual([state.status, state.recovery], ['paused', 'none']);
  assert.ok(state.outcomes.includes('gate:HOLD:REVISION_CONFLICT'), JSON.stringify(state.outcomes));
  await assert.rejects(h.orchestrator.retry(activation('act-race'), 'act-race'), /RUN_NOT_RECOVERABLE/);
});

test('a failed commit is recoverable and a retry resumes from the checkpoint without duplicating effects', async (t) => {
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: project, name: 'Graph fixture', mode: 'fixture' });
  let failures = 1;
  // The graph uses only assess and execute; delegate both so the runner's private fields stay bound.
  const flaky = {
    assess: (...args: Parameters<WorkflowRunner['assess']>) => runner.assess(...args),
    execute: async (...args: Parameters<WorkflowRunner['execute']>) => {
      if (failures-- > 0) throw new Error('transient store outage');
      return runner.execute(...args);
    },
  } as unknown as WorkflowRunner;
  const h = await setup(t, { runner: flaky, store });
  const failed = await h.orchestrator.activate({ activation: activation('act-retry'), capabilityId: 'workflow.command', input: command(0, 'draft_research_intent', intentData) });
  assert.deepEqual([failed.status, failed.recovery, failed.errors[0].code], ['failed', 'recoverable', 'COMMIT_FAILED']);
  const retried = await h.orchestrator.retry(activation('act-retry'), 'act-retry');
  assert.equal(retried.status, 'succeeded');
  assert.equal(retried.attempts, 2);
  assert.equal((await runner.journal(people.author, project)).length, 1);
  assert.equal((await h.outbox.pending('tenant-local')).length, 1);
});

test('activations are idempotent, unknown capabilities are refused, and invalid activations never start', async (t) => {
  const h = await setup(t);
  const first = await draftIntent(h);
  const again = await h.orchestrator.activate({ activation: activation('act-draft'), capabilityId: 'workflow.command', input: command(0, 'draft_research_intent', intentData) });
  assert.equal(again.runId, first.state.runId);
  assert.equal((await h.runner.journal(people.author, project)).length, 1);
  await assert.rejects(h.orchestrator.activate({ activation: activation('act-x'), capabilityId: 'nope', input: {} }), /CAPABILITY_UNKNOWN/);
  await assert.rejects(h.orchestrator.activate({ activation: { ...activation('act-y'), commandId: null }, capabilityId: 'workflow.command', input: {} }), /ACTIVATION_INVALID/);
});

test('the graph makes no outbound call even when LangSmith tracing variables are set', async (t) => {
  const saved = { ...process.env };
  process.env.LANGSMITH_TRACING = 'true';
  process.env.LANGCHAIN_TRACING_V2 = 'true';
  process.env.LANGSMITH_API_KEY = 'ls-should-never-be-used';
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls += 1; return new Response(null, { status: 202 }); }) as typeof fetch;
  t.after(() => { globalThis.fetch = original; process.env = saved; });
  const h = await setup(t);
  await draftIntent(h);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(calls, 0);
  assert.equal(process.env.LANGSMITH_TRACING, 'true', 'the environment is not modified, so the approved exporter keeps its configuration');
});
