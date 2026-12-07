// RF-03: the single application intelligence port. Vendor- and graph-independent; the result is a
// validated proposal or an explicit invalid/unavailable status. Deterministic callers keep working
// when no backend is configured.
import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { createIntelligencePort, type IntelligenceBackend } from '../server/ports/intelligence.ts';
import { intelligenceResult, type IntelligenceRequest } from '../src/workflow/capability-contracts.ts';

const request: IntelligenceRequest = {
  contractVersion: 'capability-1', requestId: 'int-001', capabilityProfile: 'documentation.synthesis',
  purpose: 'Draft a synthesis section', scope: { tenantId: 'tenant-local', projectId: 'fixture', actorId: 'author' },
  allowedContext: ['E1'], outputSchema: 'synthesisSection', constraints: { maxOutputTokens: 800, deadlineMs: 50 },
};
const outputSchemas = { synthesisSection: z.strictObject({ body: z.string().min(1) }) };
const backend = (output: unknown, delayMs = 0): IntelligenceBackend & { calls: number; signals: AbortSignal[] } => {
  const value = {
    calls: 0, signals: [] as AbortSignal[],
    async invoke(_request: IntelligenceRequest, signal: AbortSignal) {
      value.calls += 1;
      value.signals.push(signal);
      if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
      return { output, provider: 'mock', model: 'fixture-model', traceId: 'trace-1' };
    },
  };
  return value;
};

test('without a backend the port reports unavailable and makes no call', async () => {
  const port = createIntelligencePort({ backend: null, outputSchemas });
  const result = await port.invoke(request);
  assert.ok(intelligenceResult.safeParse(result).success);
  assert.deepEqual([result.status, result.result, result.trace.provider], ['unavailable', null, 'none']);
});

test('a valid backend output is returned as a validated proposal with route metadata', async () => {
  const port = createIntelligencePort({ backend: backend({ body: 'Buyers hesitate at payment.' }), outputSchemas });
  const result = await port.invoke(request);
  assert.equal(result.status, 'validated');
  assert.deepEqual(result.result, { body: 'Buyers hesitate at payment.' });
  assert.deepEqual(result.trace, { traceId: 'trace-1', provider: 'mock', model: 'fixture-model' });
});

test('output that fails its schema is reported invalid and never returned', async () => {
  const port = createIntelligencePort({ backend: backend({ body: '' }), outputSchemas });
  const result = await port.invoke(request);
  assert.deepEqual([result.status, result.result], ['invalid', null]);
});

test('the deadline aborts the backend and reports unavailable', async () => {
  const slow = backend({ body: 'late' }, 200);
  const result = await createIntelligencePort({ backend: slow, outputSchemas }).invoke(request);
  assert.equal(result.status, 'unavailable');
  assert.equal(slow.signals[0].aborted, true);
});

test('malformed requests and unregistered output schemas are refused before any call', async () => {
  const spy = backend({ body: 'x' });
  const port = createIntelligencePort({ backend: spy, outputSchemas });
  await assert.rejects(port.invoke({ ...request, capabilityProfile: 'Bad Profile' }), /INTELLIGENCE_REQUEST_INVALID/);
  await assert.rejects(port.invoke({ ...request, outputSchema: 'unregistered' }), /OUTPUT_SCHEMA_UNKNOWN/);
  assert.equal(spy.calls, 0);
});

test('a backend failure is contained as unavailable without leaking the error text', async () => {
  const failing: IntelligenceBackend = { async invoke() { throw new Error('secret upstream detail sk-123'); } };
  const result = await createIntelligencePort({ backend: failing, outputSchemas }).invoke(request);
  assert.equal(result.status, 'unavailable');
  assert.equal(JSON.stringify(result).includes('sk-123'), false);
});
