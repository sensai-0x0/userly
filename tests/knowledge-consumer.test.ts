// RF-08: committed domain events drive knowledge propagation. The consumer reads the outbox per
// tenant, propagates each committed change once, acknowledges delivery, and is idempotent under
// redelivery (at-least-once delivery reconciled to exactly-once effect).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createKnowledgeConsumer } from '../server/knowledge/consumer.ts';
import { MemoryKnowledgeStore } from '../server/knowledge/store.ts';
import { MemoryEventOutbox } from '../server/ports/event-outbox.ts';
import type { DomainEvent } from '../src/workflow/capability-contracts.ts';

const event = (id: string, entityId: string, revision: number, tenantId = 't1'): DomainEvent => ({
  contractVersion: 'capability-1', eventId: id, scope: { tenantId, projectId: 'p1', actorId: 'author' },
  type: 'processing.committed', typeVersion: 1, changeRef: { entity: 'survey_readout', id: entityId, revision },
  causationId: 'cmd-1', correlationId: 'corr-1', committedAt: '2026-12-08T00:00:00.000Z', delivery: 'at_least_once',
  dedupeKey: `processing.committed:${tenantId}:${entityId}:${revision}`,
});

function store() {
  const knowledge = new MemoryKnowledgeStore();
  const base = { tenantId: 't1', projectId: 'p1', version: 1, facts: {} };
  knowledge.save({ ...base, id: 'intent-1', kind: 'research_intent', dependsOn: [], unknowns: ['audience'] });
  knowledge.save({ ...base, id: 'instrument-1', kind: 'survey_instrument', dependsOn: ['intent-1'], unknowns: [] });
  knowledge.save({ ...base, id: 'readout-1', kind: 'survey_readout', dependsOn: ['instrument-1'], unknowns: [] });
  return knowledge;
}

test('a committed event is propagated once and acknowledged; redelivery has no further effect', async () => {
  const outbox = new MemoryEventOutbox();
  const knowledge = store();
  const factsOf = async () => ({ audience: 'Returning buyers' });
  const consumer = createKnowledgeConsumer({ outbox, knowledge, factsOf });
  await outbox.append(event('evt-1', 'readout-1', 2));
  const first = await consumer.drain('t1');
  assert.equal(first.length, 1);
  assert.deepEqual(first[0].proposals.map((proposal) => [proposal.targetId, proposal.field]), [['intent-1', 'audience']]);
  assert.deepEqual(await outbox.pending('t1'), [], 'acknowledged after propagation');
  assert.deepEqual(await consumer.drain('t1'), []);
  assert.deepEqual(await consumer.handle(event('evt-1', 'readout-1', 2)), null, 'a redelivered event is recognised and skipped');
});

test('events for unknown knowledge records are acknowledged without effect, and tenants stay separate', async () => {
  const outbox = new MemoryEventOutbox();
  const consumer = createKnowledgeConsumer({ outbox, knowledge: store(), factsOf: async () => ({}) });
  await outbox.append(event('evt-x', 'not-in-graph', 1));
  await outbox.append(event('evt-t2', 'readout-1', 2, 't2'));
  const reports = await consumer.drain('t1');
  assert.deepEqual(reports.map((report) => report.stale.length), [0]);
  assert.deepEqual((await outbox.pending('t2')).map((item) => item.eventId), ['evt-t2'], 'another tenant is not drained');
});

test('a propagation failure leaves the event pending for a later retry', async () => {
  const outbox = new MemoryEventOutbox();
  let fail = true;
  const consumer = createKnowledgeConsumer({ outbox, knowledge: store(), factsOf: async () => { if (fail) throw new Error('facts unavailable'); return {}; } });
  await outbox.append(event('evt-1', 'readout-1', 2));
  await assert.rejects(consumer.drain('t1'), /facts unavailable/);
  assert.equal((await outbox.pending('t1')).length, 1);
  fail = false;
  assert.equal((await consumer.drain('t1')).length, 1);
  assert.deepEqual(await outbox.pending('t1'), []);
});
