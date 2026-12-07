// RF-03: the shared deterministic processing capability (master prompt "Shared data processing").
// Scope before acquisition, prohibited-field exclusion, deterministic normalisation, conflict
// preservation, quarantine instead of silent loss, field-level accounting and a typed change set.
import assert from 'node:assert/strict';
import test from 'node:test';
import { processRecords, type MappingSpec, type SourceRecord } from '../server/processing/pipeline.ts';
import { processingResult, type ProcessingRequest } from '../src/workflow/capability-contracts.ts';

const request: ProcessingRequest = {
  contractVersion: 'capability-1', requestId: 'req-001', capabilityId: 'shared-processing', capabilityVersion: '1.0.0',
  scope: { tenantId: 'tenant-local', projectId: 'fixture', actorId: 'author' },
  inputs: [{ ref: 'fixture:intake/brief.json', kind: 'research_intent' }], schemaVersion: 'intake-1', mappingVersion: 'mapping-1',
  expectedResult: 'change_set', deadline: '2026-12-08T00:00:05.000Z', idempotencyKey: 'req-001',
};

const spec: MappingSpec = {
  version: 'mapping-1', owner: 'src/workflow',
  target: { entity: 'artifact', id: 'intent-1', expectedVersion: 0 },
  fields: {
    title: { target: 'title', transform: 'trim', required: true },
    audience: { target: 'audience', transform: 'split-lines' },
    startedAt: { target: 'startedAt', transform: 'iso-date' },
    priority: { target: 'priority', transform: 'enum', values: ['low', 'medium', 'high'] },
    notes: { target: 'notes', transform: 'trim' },
  },
  prohibited: ['email'],
};

const source = (data: Record<string, unknown>, ref = 'fixture:intake/brief.json', tenantId = 'tenant-local'): SourceRecord =>
  ({ ref, tenantId, projectId: 'fixture', data });

const clean = {
  title: '  Checkout trust ', audience: 'Returning buyers\n\nFirst-time buyers ', startedAt: '2026-12-08',
  priority: 'High', notes: null,
};

test('a clean record normalises deterministically into a typed change set with every field accounted', () => {
  const { result, reconciliation, quarantine } = processRecords(request, [source(clean)], spec);
  assert.ok(processingResult.safeParse(result).success, 'the result satisfies the published contract');
  assert.equal(result.outcome, 'success');
  assert.deepEqual(result.changeSet?.operations[0].fields, {
    title: 'Checkout trust', audience: ['Returning buyers', 'First-time buyers'], startedAt: '2026-12-08T00:00:00.000Z',
    priority: 'high', notes: null,
  });
  assert.equal(reconciliation.complete, true);
  assert.equal(reconciliation.total, 5);
  assert.deepEqual(quarantine, []);
  assert.deepEqual(processRecords(request, [source(clean)], spec), { result, reconciliation, quarantine }, 'repeatable');
});

test('prohibited fields are excluded with a minimal disposition and never retained', () => {
  const { result, quarantine } = processRecords(request, [source({ ...clean, email: 'person@example.com' })], spec);
  const email = result.changeSet?.fieldMappings.find((item) => item.source === 'email');
  assert.deepEqual([email?.disposition, email?.target, email?.rawRef], ['excluded_prohibited', null, null]);
  assert.ok(result.reasonCodes.includes('PROHIBITED_FIELD_EXCLUDED'));
  assert.equal(JSON.stringify({ result, quarantine }).includes('person@example.com'), false);
});

test('unknown fields and invalid values are quarantined with their original content, not coerced or dropped', () => {
  const { result, reconciliation, quarantine } = processRecords(request, [source({ ...clean, priority: 'urgent', legacy_tag: 'x-1' })], spec);
  assert.equal(result.outcome, 'partial');
  assert.deepEqual(result.reasonCodes, ['INVALID_VALUE', 'UNMAPPED_FIELDS']);
  assert.deepEqual(result.unmappedFields, ['legacy_tag']);
  assert.equal('priority' in (result.changeSet?.operations[0].fields ?? {}), false, 'no silent coercion');
  assert.deepEqual(quarantine, [
    { rawRef: 'quarantine:req-001/legacy_tag', source: 'legacy_tag', value: 'x-1', reason: 'UNMAPPED_FIELDS' },
    { rawRef: 'quarantine:req-001/priority', source: 'priority', value: 'urgent', reason: 'INVALID_VALUE' },
  ]);
  assert.equal(reconciliation.complete, true);
});

test('conflicting sources are preserved as a conflict rather than overwritten', () => {
  const { result } = processRecords(request, [source(clean), source({ ...clean, title: 'Checkout confidence' }, 'fixture:intake/second.json')], spec);
  assert.equal(result.outcome, 'partial');
  assert.ok(result.reasonCodes.includes('CONFLICT'));
  assert.deepEqual(result.conflicts, [{
    field: 'title', values: ['Checkout trust', 'Checkout confidence'], sources: ['fixture:intake/brief.json', 'fixture:intake/second.json'],
  }]);
  assert.equal('title' in (result.changeSet?.operations[0].fields ?? {}), false, 'an unresolved conflict is not committed');
});

test('records outside the request scope are rejected before any processing, with no change set', () => {
  const { result, quarantine } = processRecords(request, [source(clean, 'fixture:intake/brief.json', 'other-tenant')], spec);
  assert.equal(result.outcome, 'rejected');
  assert.deepEqual(result.reasonCodes, ['SCOPE_MISMATCH']);
  assert.equal(result.changeSet, null);
  assert.deepEqual(quarantine, [], 'out-of-scope content is not retained');
});

test('a missing required field rejects the record explicitly', () => {
  const { title: _omitted, ...withoutTitle } = clean;
  const { result } = processRecords(request, [source(withoutTitle)], spec);
  assert.equal(result.outcome, 'rejected');
  assert.deepEqual(result.reasonCodes, ['SCHEMA_INVALID']);
  assert.deepEqual(result.errors, [{ code: 'REQUIRED_FIELD_MISSING', message: 'Required field "title" is missing.' }]);
});

test('inputs are never mutated', () => {
  const data = { ...clean, legacy_tag: 'x' };
  const snapshot = structuredClone(data);
  processRecords(request, [source(data)], spec);
  assert.deepEqual(data, snapshot);
});
