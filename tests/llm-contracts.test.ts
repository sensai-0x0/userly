import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { z } from 'zod';
import { lastEventId, llmEvent, llmHttpContract, queueInstructionInput } from '../src/workflow/llm-http-contracts.ts';
import { llmProviderVersion, providerRequest, providerResult } from '../server/llm-provider-contracts.ts';

const fixtures = z.strictObject({
  success: z.array(llmEvent), approval: z.array(llmEvent), cancelled: z.array(llmEvent), error: z.array(llmEvent),
  reconnect: z.strictObject({ firstConnection: z.array(llmEvent), lastEventId: z.string(), secondConnection: z.array(llmEvent) }),
}).parse(JSON.parse(readFileSync(new URL('../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/events-v1.json', import.meta.url), 'utf8')));

test('event fixtures distinguish durable results from provisional text and approval', () => {
  assert.deepEqual(fixtures.success.map(({ sequence }) => sequence), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(fixtures.success[3].durability, 'provisional');
  assert.equal(fixtures.success.at(-1)?.type, 'run.completed');
  assert.equal(fixtures.approval.find((event) => event.type === 'approval.required')?.durability, 'durable');
  assert.equal(fixtures.cancelled.at(-1)?.type, 'run.cancelled');
  assert.equal(fixtures.error.at(-1)?.type, 'run.failed');
  assert.equal(llmEvent.safeParse({ ...fixtures.success[3], durability: 'durable' }).success, false);
  assert.equal(llmEvent.safeParse({ ...fixtures.success[0], schemaVersion: 'llm-event-2' }).success, false);
  assert.equal(llmEvent.safeParse({ ...fixtures.success[0], data: { stage: 'ideation', reasoning: 'private' } }).success, false);
});

test('reconnect cursors advance on durable events and protect safe integer boundaries', () => {
  const { firstConnection, lastEventId: cursor, secondConnection } = fixtures.reconnect;
  const after = lastEventId.parse(cursor);
  assert.equal(firstConnection.filter((event) => event.durability === 'durable').at(-1)?.sequence, after);
  assert.deepEqual(fixtures.success.filter((event) => event.durability === 'durable' && event.sequence > after), secondConnection);
  for (const invalid of ['1.2', '01', '-1', ' 1', '9007199254740992']) assert.equal(lastEventId.safeParse(invalid).success, false);
});

test('instruction inputs contain no caller-supplied authority or ordering', () => {
  assert.deepEqual(queueInstructionInput.parse({ key: 'local-edit', text: '  Keep the boundary.  ' }), { key: 'local-edit', text: 'Keep the boundary.' });
  assert.equal(queueInstructionInput.safeParse({ key: 'local-edit', text: 'update', author: 'reviewer' }).success, false);
  assert.equal(llmHttpContract().existingRoutes.resume, 'POST /projects/:id/stages/:stage/retry');
});

test('provider inputs and receipts reject schema skew, policy violations and incomplete results', () => {
  const taskId = '9d3fcf57-9f07-4fb0-8e89-4e353982f3e0';
  const attemptId = '80a8cd33-cf4d-4961-a722-a551ddb82fd3';
  const traceId = 'cc35eafc-0c80-4f11-b558-c6b990adad70';
  const runId = 'run_fixture01';
  const request = {
    version: llmProviderVersion, attemptId, traceId,
    task: {
      scope: { tenantId: 'local', projectId: 'fixture' }, actor: { id: 'author', role: 'author' },
      owner: { kind: 'stage_run', id: runId, stage: 'ideation' }, taskId, kind: 'generate_document',
      idempotencyKey: 'fixture-run', contextDigest: '0'.repeat(64), prompt: { id: 'document', revision: 1 },
      outputSchema: { id: 'document_sections', revision: 1 }, profile: { id: 'balanced', revision: 1 },
      createdAt: '2026-12-07T10:00:00.000Z', deadline: '2026-12-07T10:01:00.000Z',
    },
    system: 'Prepare the requested document.', input: 'synthetic data', dataClass: 'synthetic', maxOutputTokens: 500,
    output: { kind: 'json', schema: { type: 'object', additionalProperties: false } },
  };
  assert.deepEqual(providerRequest.parse(request), request);
  assert.equal(providerRequest.safeParse({ ...request, version: 'llm-provider-2' }).success, false);
  assert.equal(providerRequest.safeParse({ ...request, dataClass: 'raw_participant_data' }).success, false);
  const receipt = {
    version: llmProviderVersion, runId, taskId, attemptId, traceId, provider: 'mock', model: 'scripted-v1',
    usage: { status: 'unknown' }, status: 'succeeded', finishReason: 'stop', evidence: [], output: { sections: [] },
  };
  assert.deepEqual(providerResult.parse(receipt), receipt);
  assert.equal(providerResult.safeParse({ ...receipt, finishReason: 'length' }).success, false);
  assert.equal(providerResult.safeParse({ ...receipt, output: undefined }).success, false);
  assert.equal(providerResult.safeParse({ ...receipt, runId: 'invalid' }).success, false);
  assert.doesNotThrow(() => JSON.stringify(z.toJSONSchema(providerRequest)));
});
