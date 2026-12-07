// RF-06: per-run routing between the graph and the legacy runtime. New runs follow the switch;
// runs already in the graph stay readable and resumable when it is switched off; each activation
// takes exactly one route, so legacy and graph never both write.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MemorySaver } from '@langchain/langgraph';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createGraphOrchestrator } from '../server/graph/orchestrator.ts';
import { createRoutingOrchestrator } from '../server/graph/routing.ts';
import { MemoryEventOutbox } from '../server/ports/event-outbox.ts';
import { createLegacyOrchestrator } from '../server/ports/orchestration.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';
import { MemoryStore } from '../server/store.ts';
import type { Activation } from '../src/workflow/capability-contracts.ts';

const now = '2026-12-08T00:00:00.000Z';
const people: Record<string, Principal> = {
  author: { id: 'author', kind: 'human', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('r-author') },
  reviewer: { id: 'reviewer', kind: 'human', role: 'reviewer', projects: ['fixture'], tokenSha256: tokenDigest('r-reviewer') },
  assistant: { id: 'assistant', kind: 'agent', role: 'reviewer', projects: ['fixture'], tokenSha256: tokenDigest('r-assistant') },
};
const intentData = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};
const activation = (id: string, actor = 'author', kind: Activation['actor']['kind'] = 'human'): Activation => ({
  contractVersion: 'capability-1', activationId: id, source: 'user', tenantId: 'tenant-local', actor: { id: actor, kind },
  projectId: 'fixture', purpose: 'Advance the research workflow', commandId: id, eventId: null, causationId: id,
  correlationId: 'corr-' + id, policyVersion: 'workflow-policy-1', requestedAt: now,
});
const draft = { key: 'command-1', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', data: intentData, inputs: [] };

async function setup(graphEnabled: { value: boolean }) {
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: 'fixture', name: 'Routing fixture', mode: 'fixture' });
  let executes = 0;
  const counted = {
    assess: (...args: Parameters<WorkflowRunner['assess']>) => runner.assess(...args),
    execute: (...args: Parameters<WorkflowRunner['execute']>) => { executes += 1; return runner.execute(...args); },
  } as unknown as WorkflowRunner;
  const principalOf = (id: string) => people[id] ?? null;
  const graph = createGraphOrchestrator({ runner: counted, outbox: new MemoryEventOutbox(), principalOf, checkpointer: new MemorySaver() });
  const stages = new StageService({ store: new MemoryStageStore(), projects: store, provider: null, sleep: async () => {}, random: () => 0 });
  const legacy = createLegacyOrchestrator({ stages, principalOf: (value) => people[value.actor.id] });
  const routing = createRoutingOrchestrator({ graph, legacy, runner: counted, principalOf, graphEnabled: () => graphEnabled.value });
  return { runner, routing, graph, stages, legacyPort: legacy, executes: () => executes };
}

test('with the graph switched off, a workflow command runs on the legacy runner and leaves no graph run', async () => {
  const h = await setup({ value: false });
  const state = await h.routing.activate({ activation: activation('act-1'), capabilityId: 'workflow.command', input: draft });
  assert.deepEqual([state.status, state.graphVersion, state.outcomes], ['succeeded', 'legacy-runner', ['committed:revision:1']]);
  await assert.rejects(h.graph.state(activation('act-1'), 'act-1'), /RUN_NOT_FOUND/);
  assert.equal(h.executes(), 1);
});

test('with the graph switched on, the same command runs in the graph and produces the identical project', async () => {
  const legacyRoute = await setup({ value: false });
  const graphRoute = await setup({ value: true });
  await legacyRoute.routing.activate({ activation: activation('act-1'), capabilityId: 'workflow.command', input: draft });
  const state = await graphRoute.routing.activate({ activation: activation('act-1'), capabilityId: 'workflow.command', input: draft });
  assert.equal(state.graphVersion, 'parent-graph-1');
  assert.equal(graphRoute.executes(), 1, 'one write per activation: no shadow run');
  assert.deepEqual((await graphRoute.runner.getProject(people.author, 'fixture')).project, (await legacyRoute.runner.getProject(people.author, 'fixture')).project);
});

test('a run already in the graph stays readable and resumable after the switch is turned off', async () => {
  const flag = { value: true };
  const h = await setup(flag);
  await h.routing.activate({ activation: activation('act-1'), capabilityId: 'workflow.command', input: draft });
  const artifact = (await h.runner.getProject(people.reviewer, 'fixture')).project.artifacts[0];
  const agent = activation('act-agent', 'assistant', 'agent');
  const review = { key: 'command-2', expectedRevision: 1, phase: 'ideation', action: 'agree_research_direction', data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Independent fixture review' }, inputs: [] };
  assert.equal((await h.routing.activate({ activation: agent, capabilityId: 'workflow.command', input: review })).status, 'awaiting_approval');
  flag.value = false;
  assert.equal((await h.routing.state(agent, 'act-agent')).status, 'awaiting_approval');
  assert.equal((await h.routing.resume(agent, 'act-agent', { approved: true, reviewerId: 'reviewer' })).status, 'succeeded');
  assert.equal((await h.runner.getProject(people.author, 'fixture')).project.revision, 2);
});

test('a graph-only capability is refused while the graph is off, never run on the wrong legacy path', async () => {
  const flag = { value: false };
  const h = await setup(flag);
  const graphOnly = { ...h.graph, capabilities: () => ['shared.processing', 'workflow.command'] };
  const { createRoutingOrchestrator: routingFor } = await import('../server/graph/routing.ts');
  const routing = routingFor({ graph: graphOnly, legacy: h.legacyPort, runner: h.runner, principalOf: (id) => people[id] ?? null, graphEnabled: () => flag.value });
  await assert.rejects(routing.activate({ activation: activation('act-proc'), capabilityId: 'shared.processing', input: {} }), /GRAPH_DISABLED/);
  assert.equal(h.executes(), 0);
});

test('documentation stays on the legacy stage executor regardless of the switch', async () => {
  const h = await setup({ value: true });
  const state = await h.routing.activate({ activation: activation('act-doc'), capabilityId: 'stage.documentation', input: { stage: 'ideation', expectedRevision: 0 } });
  assert.equal(state.graphVersion, 'legacy-stage-executor');
  await h.stages.executor.idle();
});
