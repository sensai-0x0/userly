// RF-03: the orchestration port with the legacy documentation runtime behind it. The same port is
// implemented by the deterministic graph in RF-06; callers do not change.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createLegacyOrchestrator } from '../server/ports/orchestration.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';
import { executionState, type Activation } from '../src/workflow/capability-contracts.ts';

const author: Principal = { id: 'author', kind: 'human', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('orch-author') };
const activation: Activation = {
  contractVersion: 'capability-1', activationId: 'act-1', source: 'user', tenantId: 'tenant-local',
  actor: { id: 'author', kind: 'human' }, projectId: 'fixture', purpose: 'Draft ideation', commandId: 'cmd-1', eventId: null,
  causationId: 'cmd-1', correlationId: 'corr-1', policyVersion: 'workflow-policy-1', requestedAt: '2026-12-08T00:00:00.000Z',
};

async function setup() {
  const projects = new SqliteStore(':memory:');
  await new WorkflowRunner(projects).createProject(author, { id: 'fixture', name: 'Fixture', mode: 'fixture' });
  const stages = new StageService({ store: new MemoryStageStore(), projects, provider: null, sleep: async () => {}, random: () => 0 });
  return { stages, projects, orchestrator: createLegacyOrchestrator({ stages, principalOf: () => author }) };
}

test('a documentation activation runs through the legacy runtime and returns a valid execution state', async (t) => {
  const { stages, projects, orchestrator } = await setup();
  t.after(async () => { await stages.executor.idle(); await projects.close(); });
  const state = await orchestrator.activate({ activation, capabilityId: 'stage.documentation', input: { stage: 'ideation', expectedRevision: 0 } });
  assert.ok(executionState.safeParse(state).success, JSON.stringify(state));
  assert.equal(state.graphVersion, 'legacy-stage-executor');
  assert.equal(state.threadId, 'fixture-ideation');
  assert.equal(state.currentStep, 'generate_document');
  await stages.executor.idle();
  const settled = await orchestrator.state(activation, state.runId);
  assert.equal(settled.status, 'paused', 'the deterministic template waits for decision-critical input');
});

test('replaying the same activation does not start a second run', async (t) => {
  const { stages, projects, orchestrator } = await setup();
  t.after(async () => { await stages.executor.idle(); await projects.close(); });
  const request = { activation, capabilityId: 'stage.documentation', input: { stage: 'ideation', expectedRevision: 0 } };
  const first = await orchestrator.activate(request);
  const second = await orchestrator.activate(request);
  assert.equal(second.runId, first.runId);
});

test('an unregistered capability or invalid input is refused without side effects', async (t) => {
  const { stages, projects, orchestrator } = await setup();
  t.after(async () => { await stages.executor.idle(); await projects.close(); });
  await assert.rejects(orchestrator.activate({ activation, capabilityId: 'unknown.capability', input: {} }), /CAPABILITY_UNKNOWN/);
  await assert.rejects(orchestrator.activate({ activation, capabilityId: 'stage.documentation', input: { stage: 'nope' } }), /INPUT_INVALID/);
  assert.deepEqual((await stages.store.listRuns('fixture', 10)), []);
});
