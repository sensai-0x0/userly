import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { z } from 'zod';
import { acceptRunEvent, emptyRunPreview, InvalidRunEvent, readRunEvents } from '../src/research/llm-events.ts';
import { lastEventId, llmEvent, llmHttpContract, queueInstructionInput, type LlmEvent } from '../src/workflow/llm-http-contracts.ts';

const cases = z.strictObject({
  success: z.array(llmEvent),
  approval: z.array(llmEvent),
  cancelled: z.array(llmEvent),
  error: z.array(llmEvent),
  reconnect: z.strictObject({
    firstConnection: z.array(llmEvent), lastEventId: lastEventId, secondConnection: z.array(llmEvent),
  }),
}).parse(JSON.parse(readFileSync(new URL('../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/events-v1.json', import.meta.url), 'utf8')));

function frame(event: LlmEvent, id = event.durability === 'durable' ? String(event.sequence) : '') {
  return (id ? 'id: ' + id + '\r\n' : '') + 'event: ' + event.type + '\r\ndata: ' + JSON.stringify(event) + '\r\n\r\n';
}

async function decode(raw: string) {
  const bytes = new TextEncoder().encode(raw);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  return Array.fromAsync(readRunEvents(stream, new AbortController().signal));
}

test('published LLM fixtures decode across split UTF-8 and CRLF boundaries', async () => {
  for (const events of [cases.success, cases.approval, cases.cancelled, cases.error, cases.reconnect.secondConnection]) {
    assert.deepEqual(await decode(': heartbeat\r\n\r\n' + events.map((event) => frame(event)).join('')), events);
  }
  assert.equal(llmHttpContract().version, 'llm-event-1');
  assert.equal(queueInstructionInput.safeParse({ key: 'test', text: 'x', projectId: 'other' }).success, false);
});

test('invalid SSE payloads, schema versions and cursors fail closed', async () => {
  await assert.rejects(decode(frame(cases.success[0], '99')), InvalidRunEvent);
  await assert.rejects(decode(frame(cases.success[0], '')), InvalidRunEvent);
  await assert.rejects(decode(frame(cases.success[3], '4')), InvalidRunEvent);
  await assert.rejects(decode(frame(cases.success[0]).replace('llm-event-1', 'llm-event-2')), InvalidRunEvent);
  await assert.rejects(decode('data: [ invalid\n\n'), InvalidRunEvent);
});

test('run preview ignores duplicates and other runs and yields to the durable result', () => {
  const { firstConnection, lastEventId: cursor, secondConnection } = cases.reconnect;
  const { runId } = firstConnection[0];
  const fold = (state: typeof emptyRunPreview, event: LlmEvent) => acceptRunEvent(state, runId, event);
  const before = firstConnection.reduce(fold, emptyRunPreview);
  assert.equal(before.cursor, cursor);
  assert.ok(before.text);
  assert.equal(fold(before, firstConnection.at(-1)!), before);
  assert.equal(fold(before, { ...secondConnection[0], runId: 'run_otherfixture' }), before);
  const after = secondConnection.reduce(fold, { ...before, seen: before.cursor, text: '' });
  assert.equal(after.terminal, true);
  assert.equal(after.text, '');
  assert.equal(after.lastEvent?.type, 'run.completed');
  assert.equal(fold(after, { ...firstConnection[0], sequence: after.seen + 1 }), after);
});
