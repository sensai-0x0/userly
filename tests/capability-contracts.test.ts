// RF-02: the versioned capability contracts (master prompt "Required capability contracts").
// Valid fixtures round-trip unchanged; each invariant rejects the invalid variant.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  activation, capabilityContractVersion, capabilityDefinition, changeSet, domainEvent, executionState,
  fieldDisposition, intelligenceRequest, intelligenceResult, preference, processingRequest, processingResult,
} from '../src/workflow/capability-contracts.ts';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/contracts/capability-1.json', import.meta.url), 'utf8')) as Record<string, any>;
const schemas = {
  activation, capability: capabilityDefinition, processingRequest, processingResult, executionState,
  intelligenceRequest, intelligenceResult, preference, event: domainEvent,
} as const;

const clone = <T>(value: T): T => structuredClone(value);
const rejects = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) =>
  assert.equal(schema.safeParse(value).success, false, JSON.stringify(value).slice(0, 120));

test('the contract version is pinned and every family has a fixture', () => {
  assert.equal(capabilityContractVersion, 'capability-1');
  assert.deepEqual(Object.keys(schemas).sort(), Object.keys(fixtures).sort());
});

test('every valid fixture parses and round-trips through JSON without loss', () => {
  for (const [name, schema] of Object.entries(schemas)) {
    const parsed = schema.parse(fixtures[name]);
    assert.deepEqual(JSON.parse(JSON.stringify(parsed)), fixtures[name], name);
  }
});

test('unknown fields are rejected rather than silently dropped', () => {
  for (const [name, schema] of Object.entries(schemas)) rejects(schema, { ...fixtures[name], surprise: true });
});

test('activation sources carry their own causing identifier', () => {
  rejects(activation, { ...fixtures.activation, commandId: null });
  rejects(activation, { ...fixtures.activation, source: 'event', eventId: null });
  assert.ok(activation.safeParse({ ...fixtures.activation, source: 'event', commandId: null, eventId: 'evt-001' }).success);
});

test('a capability that uses no model has no model-call budget', () => {
  rejects(capabilityDefinition, { ...fixtures.capability, budget: { ...fixtures.capability.budget, maxModelCalls: 2 } });
  assert.ok(capabilityDefinition.safeParse({ ...fixtures.capability, usesModel: true, budget: { ...fixtures.capability.budget, maxModelCalls: 2 } }).success);
});

test('processing outcomes are explicit: success has no errors, partial/rejected/quarantined give reasons', () => {
  rejects(processingResult, { ...fixtures.processingResult, outcome: 'success', errors: [{ code: 'X', message: 'x' }] });
  rejects(processingResult, { ...fixtures.processingResult, outcome: 'rejected', reasonCodes: [], changeSet: null });
  rejects(processingResult, { ...fixtures.processingResult, outcome: 'rejected' });
  assert.ok(processingResult.safeParse({ ...fixtures.processingResult, outcome: 'rejected', changeSet: null }).success);
});

test('field dispositions keep mapped targets and never give quarantined or prohibited fields a target', () => {
  const [mapped, , quarantined] = fixtures.processingResult.changeSet.fieldMappings;
  rejects(fieldDisposition, { ...mapped, target: null });
  rejects(fieldDisposition, { ...quarantined, target: 'title' });
  rejects(fieldDisposition, { ...quarantined, rawRef: null });
  rejects(fieldDisposition, { ...quarantined, disposition: 'excluded_prohibited', rawRef: 'raw:kept' });
  assert.ok(fieldDisposition.safeParse({ ...quarantined, disposition: 'excluded_prohibited', rawRef: null }).success);
});

test('a change set operates only on declared targets', () => {
  const value = clone(fixtures.processingResult.changeSet);
  value.operations[0].targetId = 'undeclared';
  rejects(changeSet, value);
});

test('inferred preferences are tentative until reviewed, need evidence and consent', () => {
  const inferred = { ...fixtures.preference, origin: 'inferred', reviewState: 'tentative', evidenceRefs: ['E9'], consentRef: 'consent-1' };
  assert.ok(preference.safeParse(inferred).success);
  rejects(preference, { ...inferred, evidenceRefs: [] });
  rejects(preference, { ...inferred, consentRef: null });
});

test('execution state checkpoints are references, and terminal failures carry errors', () => {
  rejects(executionState, { ...fixtures.executionState, status: 'failed', errors: [] });
  rejects(executionState, { ...fixtures.executionState, attempts: -1 });
});

test('the exported catalogue carries the version and a JSON Schema for every contract family', async () => {
  const { capabilityContracts } = await import('../src/workflow/capability-contracts.ts');
  const catalogue = capabilityContracts();
  assert.equal(catalogue.version, 'capability-1');
  assert.deepEqual(Object.keys(catalogue.schemas).sort(), [
    'activation', 'capabilityDefinition', 'changeSet', 'domainEvent', 'executionState', 'fieldDisposition',
    'intelligenceRequest', 'intelligenceResult', 'preference', 'processingRequest', 'processingResult',
  ]);
  for (const schema of Object.values(catalogue.schemas)) assert.equal((schema as { type?: string }).type, 'object');
});
