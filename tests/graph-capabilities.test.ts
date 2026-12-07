// RF-07: registered processing capabilities attached to the deterministic parent graph, and one
// complete vertical journey. No capability imports a provider; synthesis uses the intelligence port
// with a deterministic-only alternative; nothing commits without the applicable gate or human decision.
import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { MemorySaver } from '@langchain/langgraph';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { CapabilityRegistry } from '../server/graph/capabilities.ts';
import { processingCapability } from '../server/graph/capability-processing.ts';
import { synthesisCapability } from '../server/graph/capability-synthesis.ts';
import { workflowCommandCapability } from '../server/graph/capability-workflow.ts';
import { createGraphOrchestrator } from '../server/graph/orchestrator.ts';
import { MemoryChangeSetStore } from '../server/ports/change-sets.ts';
import { MemoryEventOutbox } from '../server/ports/event-outbox.ts';
import { createIntelligencePort, type IntelligenceBackend } from '../server/ports/intelligence.ts';
import { MemoryQuarantineStore } from '../server/ports/quarantine.ts';
import type { MappingSpec } from '../server/processing/pipeline.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import type { Activation, ProcessingRequest } from '../src/workflow/capability-contracts.ts';

const now = '2026-12-08T00:00:00.000Z';
const people: Record<string, Principal> = {
  author: { id: 'author', kind: 'human', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('c-author') },
  reviewer: { id: 'reviewer', kind: 'human', role: 'reviewer', projects: ['fixture'], tokenSha256: tokenDigest('c-reviewer') },
  assistant: { id: 'assistant', kind: 'agent', role: 'reviewer', projects: ['fixture'], tokenSha256: tokenDigest('c-assistant') },
};
const activation = (id: string, actor = 'author', kind: Activation['actor']['kind'] = 'human'): Activation => ({
  contractVersion: 'capability-1', activationId: id, source: 'user', tenantId: 'tenant-local', actor: { id: actor, kind },
  projectId: 'fixture', purpose: 'Research journey', commandId: id, eventId: null, causationId: id,
  correlationId: 'journey', policyVersion: 'workflow-policy-1', requestedAt: now,
});
const spec: MappingSpec = {
  version: 'mapping-1', owner: 'src/workflow', target: { entity: 'evidence', id: 'interview-1', expectedVersion: 0 },
  fields: { note: { target: 'note', transform: 'trim', required: true }, participant: { target: 'participant', transform: 'lowercase' } },
  prohibited: ['email'],
};
const request = (id: string, tenantId = 'tenant-local'): ProcessingRequest => ({
  contractVersion: 'capability-1', requestId: id, capabilityId: 'shared-processing', capabilityVersion: '1.0.0',
  scope: { tenantId, projectId: 'fixture', actorId: 'author' }, inputs: [{ ref: 'fixture:interviews/1.json', kind: 'interview' }],
  schemaVersion: 'interview-1', mappingVersion: 'mapping-1', expectedResult: 'change_set', deadline: '2026-12-08T00:01:00.000Z', idempotencyKey: id,
});
const source = (data: Record<string, unknown>, tenantId = 'tenant-local') => ({ ref: 'fixture:interviews/1.json', tenantId, projectId: 'fixture', data });
const intentData = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};

function modelBackend(): IntelligenceBackend & { calls: number } {
  const backend = { calls: 0, async invoke() { backend.calls += 1; return { output: { body: 'Returning buyers hesitate at payment.' }, provider: 'mock', model: 'fixture-model', traceId: 'trace-1' }; } };
  return backend;
}

async function setup(options: { backend?: IntelligenceBackend | null; changeSets?: MemoryChangeSetStore } = {}) {
  const store = new MemoryStore();
  const runner = new WorkflowRunner(store, () => now);
  await runner.createProject(people.author, { id: 'fixture', name: 'Journey fixture', mode: 'fixture' });
  const outbox = new MemoryEventOutbox();
  const changeSets = options.changeSets ?? new MemoryChangeSetStore();
  const quarantine = new MemoryQuarantineStore();
  const intelligence = createIntelligencePort({ backend: options.backend ?? null, outputSchemas: { synthesisSection: z.strictObject({ body: z.string().min(1) }) } });
  const capabilities = new CapabilityRegistry([
    workflowCommandCapability(runner),
    processingCapability({ specs: { 'mapping-1': spec }, changeSets, quarantine }),
    synthesisCapability({ intelligence, changeSets }),
  ]);
  const orchestrator = createGraphOrchestrator({ runner, outbox, principalOf: (id) => people[id] ?? null, checkpointer: new MemorySaver(), capabilities });
  return { runner, outbox, changeSets, quarantine, orchestrator, capabilities };
}

test('the registry validates definitions against the capability contract and refuses duplicates', () => {
  const runner = new WorkflowRunner(new MemoryStore(), () => now);
  const workflow = workflowCommandCapability(runner);
  assert.throws(() => new CapabilityRegistry([workflow, workflow]), /CAPABILITY_DUPLICATE/);
  assert.throws(() => new CapabilityRegistry([{ ...workflow, definition: { ...workflow.definition, budget: { ...workflow.definition.budget, maxModelCalls: 3 } } }]), /CAPABILITY_DEFINITION_INVALID/);
  assert.deepEqual(new CapabilityRegistry([workflow]).ids(), ['workflow.command']);
});

test('shared processing commits a clean record as a versioned change set with no model involved', async () => {
  const h = await setup();
  const state = await h.orchestrator.activate({ activation: activation('proc-1'), capabilityId: 'shared.processing', input: { request: request('proc-1'), sources: [source({ note: ' Hesitated at payment ', participant: 'P-07' })] } });
  assert.equal(state.status, 'succeeded', JSON.stringify(state));
  assert.deepEqual(state.outcomes, ['processing:success', 'committed:revision:1']);
  assert.deepEqual(await h.changeSets.read('tenant-local', 'fixture', 'evidence', 'interview-1'), { version: 1, fields: { note: 'Hesitated at payment', participant: 'p-07' } });
  assert.deepEqual((await h.outbox.pending('tenant-local')).map((event) => event.type), ['processing.committed']);
});

test('a partial result quarantines originals and waits for a human; approval commits, rejection does not', async () => {
  const h = await setup();
  const input = { request: request('proc-2'), sources: [source({ note: 'Paused', legacy_tag: 'x-1', email: 'person@example.com' })] };
  const paused = await h.orchestrator.activate({ activation: activation('proc-2'), capabilityId: 'shared.processing', input });
  assert.equal(paused.status, 'awaiting_approval');
  assert.deepEqual(await h.quarantine.read('tenant-local', 'fixture', 'quarantine:proc-2/legacy_tag', people.reviewer), { value: 'x-1', reason: 'UNMAPPED_FIELDS' });
  await assert.rejects(h.quarantine.read('tenant-local', 'fixture', 'quarantine:proc-2/legacy_tag', people.author), /QUARANTINE_ACCESS_DENIED/);
  assert.equal(JSON.stringify(await h.quarantine.list('tenant-local', 'fixture', people.reviewer)).includes('person@example.com'), false, 'prohibited data never retained');
  assert.equal((await h.orchestrator.resume(activation('proc-2'), 'proc-2', { approved: true, reviewerId: 'reviewer' })).status, 'succeeded');
  assert.equal((await h.changeSets.read('tenant-local', 'fixture', 'evidence', 'interview-1'))?.version, 1);
  const rejected = await setup();
  await rejected.orchestrator.activate({ activation: activation('proc-3'), capabilityId: 'shared.processing', input: { ...input, request: request('proc-3') } });
  assert.equal((await rejected.orchestrator.resume(activation('proc-3'), 'proc-3', { approved: false, reviewerId: 'reviewer' })).status, 'cancelled');
  assert.equal(await rejected.changeSets.read('tenant-local', 'fixture', 'evidence', 'interview-1'), null);
});

test('out-of-scope processing is blocked before anything is stored', async () => {
  const h = await setup();
  const state = await h.orchestrator.activate({ activation: activation('proc-4'), capabilityId: 'shared.processing', input: { request: request('proc-4', 'other-tenant'), sources: [source({ note: 'x' }, 'other-tenant')] } });
  assert.deepEqual([state.status, state.errors[0]?.code], ['failed', 'GATE_BLOCKED']);
  assert.equal(await h.changeSets.read('tenant-local', 'fixture', 'evidence', 'interview-1'), null);
  assert.deepEqual(await h.quarantine.list('tenant-local', 'fixture', people.reviewer), []);
});

test('a change-set store outage is recoverable and the retry commits exactly once', async () => {
  const changeSets = new MemoryChangeSetStore();
  let failures = 1;
  const apply = changeSets.apply.bind(changeSets);
  changeSets.apply = async (...args) => { if (failures-- > 0) throw new Error('store outage'); return apply(...args); };
  const h = await setup({ changeSets });
  const input = { request: request('proc-5'), sources: [source({ note: 'Clean' })] };
  const failed = await h.orchestrator.activate({ activation: activation('proc-5'), capabilityId: 'shared.processing', input });
  assert.deepEqual([failed.status, failed.recovery], ['failed', 'recoverable']);
  assert.equal((await h.orchestrator.retry(activation('proc-5'), 'proc-5')).status, 'succeeded');
  await h.orchestrator.activate({ activation: activation('proc-5'), capabilityId: 'shared.processing', input });
  assert.equal((await changeSets.read('tenant-local', 'fixture', 'evidence', 'interview-1'))?.version, 1, 'no duplicate write');
});

test('synthesis without a model uses the deterministic template and still needs human review', async () => {
  const h = await setup({ backend: null });
  const paused = await h.orchestrator.activate({ activation: activation('syn-1'), capabilityId: 'synthesis.draft', input: { synthesisId: 'synthesis-1', evidenceRefs: ['E1', 'E2'], question: 'Where do buyers hesitate?' } });
  assert.equal(paused.status, 'awaiting_approval');
  assert.ok(paused.outcomes.includes('synthesis:deterministic'), JSON.stringify(paused.outcomes));
  assert.ok(paused.outcomes.includes('trace:none'));
  await h.orchestrator.resume(activation('syn-1'), 'syn-1', { approved: true, reviewerId: 'reviewer' });
  const committed = await h.changeSets.read('tenant-local', 'fixture', 'synthesis', 'synthesis-1');
  assert.match(String(committed?.fields.body), /Where do buyers hesitate\?/);
  assert.deepEqual(committed?.fields.evidenceRefs, ['E1', 'E2']);
});

test('model-backed synthesis records its route for trace coverage and is never re-run on approval', async () => {
  const backend = modelBackend();
  const h = await setup({ backend });
  const paused = await h.orchestrator.activate({ activation: activation('syn-2'), capabilityId: 'synthesis.draft', input: { synthesisId: 'synthesis-2', evidenceRefs: ['E1'], question: 'Where do buyers hesitate?' } });
  assert.ok(paused.outcomes.includes('synthesis:model'));
  assert.ok(paused.outcomes.includes('trace:trace-1') && paused.outcomes.includes('route:mock/fixture-model'), JSON.stringify(paused.outcomes));
  await h.orchestrator.resume(activation('syn-2'), 'syn-2', { approved: true, reviewerId: 'reviewer' });
  assert.equal(backend.calls, 1, 'approval commits the reviewed proposal; the model is not called again');
  assert.equal((await h.changeSets.read('tenant-local', 'fixture', 'synthesis', 'synthesis-2'))?.fields.body, 'Returning buyers hesitate at payment.');
});

test('vertical journey: intent -> evidence -> synthesis -> agent decision proposal -> human governance -> revision', async () => {
  const h = await setup({ backend: null });
  const intent = await h.orchestrator.activate({ activation: activation('j-intent'), capabilityId: 'workflow.command',
    input: { key: 'command-1', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', data: intentData, inputs: [] } });
  assert.equal(intent.status, 'succeeded');
  const evidence = await h.orchestrator.activate({ activation: activation('j-evidence'), capabilityId: 'shared.processing',
    input: { request: request('j-evidence'), sources: [source({ note: 'Hesitated at payment', participant: 'P-07' })] } });
  assert.equal(evidence.status, 'succeeded');
  const synthesis = await h.orchestrator.activate({ activation: activation('j-synthesis'), capabilityId: 'synthesis.draft',
    input: { synthesisId: 'synthesis-1', evidenceRefs: ['evidence:interview-1'], question: 'Should the checkout flow change?' } });
  await h.orchestrator.resume(activation('j-synthesis'), synthesis.runId, { approved: true, reviewerId: 'reviewer' });
  const artifact = (await h.runner.getProject(people.reviewer, 'fixture')).project.artifacts[0];
  const proposal = await h.orchestrator.activate({ activation: activation('j-decision', 'assistant', 'agent'), capabilityId: 'workflow.command',
    input: { key: 'command-2', expectedRevision: 1, phase: 'ideation', action: 'agree_research_direction', data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Evidence supports the direction' }, inputs: [] } });
  assert.equal(proposal.status, 'awaiting_approval', 'the agent proposes; it cannot decide');
  assert.equal((await h.orchestrator.resume(activation('j-decision', 'assistant', 'agent'), proposal.runId, { approved: true, reviewerId: 'reviewer' })).status, 'succeeded');
  assert.equal((await h.runner.getProject(people.author, 'fixture')).project.revision, 2);
  assert.deepEqual((await h.outbox.pending('tenant-local')).map((event) => event.type),
    ['workflow.committed', 'processing.committed', 'synthesis.committed', 'workflow.committed']);
});
