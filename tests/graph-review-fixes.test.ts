// Regression tests for the RF-06/RF-07 review findings: no lost update between concurrent synthesis
// proposals, no stuck run when an assessment throws, and BLOCK/HOLD always refused before any human
// decision is offered.
import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { MemorySaver } from '@langchain/langgraph';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { CapabilityRegistry, type CapabilityHandler } from '../server/graph/capabilities.ts';
import { synthesisCapability } from '../server/graph/capability-synthesis.ts';
import { workflowCommandCapability } from '../server/graph/capability-workflow.ts';
import { createGraphOrchestrator } from '../server/graph/orchestrator.ts';
import { MemoryChangeSetStore } from '../server/ports/change-sets.ts';
import { MemoryEventOutbox } from '../server/ports/event-outbox.ts';
import { createIntelligencePort } from '../server/ports/intelligence.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import type { Activation } from '../src/workflow/capability-contracts.ts';

const now = '2026-12-08T00:00:00.000Z';
const people: Record<string, Principal> = {
  author: { id: 'author', kind: 'human', role: 'author', projects: '*', tokenSha256: tokenDigest('f-author') },
  reviewer: { id: 'reviewer', kind: 'human', role: 'reviewer', projects: '*', tokenSha256: tokenDigest('f-reviewer') },
};
const activation = (id: string, projectId = 'fixture'): Activation => ({
  contractVersion: 'capability-1', activationId: id, source: 'user', tenantId: 'tenant-local', actor: { id: 'author', kind: 'human' },
  projectId, purpose: 'Review findings', commandId: id, eventId: null, causationId: id, correlationId: 'c', policyVersion: 'p', requestedAt: now,
});

const probe = (behaviour: () => Promise<ReturnType<CapabilityHandler['assess']> extends Promise<infer A> ? A : never>): CapabilityHandler => ({
  id: 'probe.capability',
  definition: {
    capabilityId: 'probe-capability', version: '1.0.0', purpose: 'Test probe', inputSchema: 'probeInput', outputSchema: 'probeOutput',
    preconditions: [], dependencies: [], authority: 'propose', effects: ['proposal'], failureModes: [], budget: { maxModelCalls: 0, deadlineMs: 1000, maxRetries: 1 },
    evaluation: [], usesModel: false,
  },
  input: z.strictObject({}),
  reassessOnApproval: false,
  assess: behaviour,
  async commit() { return { eventType: 'probe.committed', changeRef: { entity: 'probe', id: 'probe-1', revision: 1 } }; },
});

async function setup(extra: CapabilityHandler[] = []) {
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: 'fixture', name: 'Fix fixture', mode: 'fixture' });
  const changeSets = new MemoryChangeSetStore();
  const intelligence = createIntelligencePort({ backend: null, outputSchemas: { synthesisSection: z.strictObject({ body: z.string().min(1) }) } });
  const capabilities = new CapabilityRegistry([workflowCommandCapability(runner), synthesisCapability({ intelligence, changeSets }), ...extra]);
  const orchestrator = createGraphOrchestrator({ runner, outbox: new MemoryEventOutbox(), principalOf: (id) => people[id] ?? null, checkpointer: new MemorySaver(), capabilities });
  return { orchestrator, changeSets };
}

test('two concurrent synthesis proposals for one target: the second approval holds instead of overwriting', async () => {
  const h = await setup();
  const draft = (question: string) => ({ synthesisId: 'synthesis-1', evidenceRefs: ['E1'], question });
  await h.orchestrator.activate({ activation: activation('syn-a'), capabilityId: 'synthesis.draft', input: draft('Question A?') });
  await h.orchestrator.activate({ activation: activation('syn-b'), capabilityId: 'synthesis.draft', input: draft('Question B?') });
  assert.equal((await h.orchestrator.resume(activation('syn-b'), 'syn-b', { approved: true, reviewerId: 'reviewer' })).status, 'succeeded');
  const late = await h.orchestrator.resume(activation('syn-a'), 'syn-a', { approved: true, reviewerId: 'reviewer' });
  assert.equal(late.status, 'paused');
  assert.ok(late.outcomes.includes('gate:HOLD:VERSION_CONFLICT'), JSON.stringify(late.outcomes));
  const stored = await h.changeSets.read('tenant-local', 'fixture', 'synthesis', 'synthesis-1');
  assert.deepEqual([stored?.version, stored?.fields.question], [1, 'Question B?'], 'the reviewed synthesis B is not silently overwritten');
});

test('a workflow error during assessment is a gate outcome, not a run stuck in dispatch', async () => {
  const h = await setup();
  const state = await h.orchestrator.activate({ activation: activation('wf-missing', 'missing-project'), capabilityId: 'workflow.command',
    input: { key: 'command-1', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', data: {}, inputs: [] } });
  assert.notEqual(state.status, 'running');
  assert.ok(['paused', 'failed'].includes(state.status), JSON.stringify(state));
  assert.equal(state.recovery, 'none');
});

test('an unexpected assessment failure is recoverable and a retry re-enters at dispatch', async () => {
  let failures = 1;
  const h = await setup([probe(async () => {
    if (failures-- > 0) throw new Error('assessment dependency unavailable');
    return { status: 'PASS', reasons: [], stage: 'execute', needsHuman: false, outcomes: ['probe:ok'] };
  })]);
  const failed = await h.orchestrator.activate({ activation: activation('probe-1'), capabilityId: 'probe.capability', input: {} });
  assert.deepEqual([failed.status, failed.recovery, failed.errors[0]?.code], ['failed', 'recoverable', 'ASSESS_FAILED']);
  const retried = await h.orchestrator.retry(activation('probe-1'), 'probe-1');
  assert.equal(retried.status, 'succeeded', JSON.stringify(retried));
});

test('a handler cannot route a BLOCK or HOLD to a human decision', async () => {
  const h = await setup([probe(async () => ({ status: 'BLOCK', reasons: ['POLICY'], stage: 'execute', needsHuman: true, outcomes: [] }))]);
  const state = await h.orchestrator.activate({ activation: activation('probe-2'), capabilityId: 'probe.capability', input: {} });
  assert.deepEqual([state.status, state.errors[0]?.code], ['failed', 'GATE_BLOCKED']);
});
