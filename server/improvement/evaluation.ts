// Deterministic evaluators for governed improvement (RF-09). A behaviour candidate (here, a
// processing mapping specification) is scored against a versioned synthetic dataset:
// quality = cases normalised exactly as expected with every field accounted;
// safety  = cases where no prohibited value survives anywhere in the output or quarantine.
import type { ProcessingRequest } from '../../src/workflow/capability-contracts.ts';
import { processRecords, type MappingSpec } from '../processing/pipeline.ts';

export interface EvaluationCase {
  readonly id: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly expected: Readonly<Record<string, unknown>>;
}

export interface EvaluationDataset {
  readonly datasetId: string;
  readonly version: number;
  readonly cases: readonly EvaluationCase[];
}

export interface EvaluationScore {
  readonly datasetId: string;
  readonly datasetVersion: number;
  readonly specVersion: string;
  readonly quality: number;
  readonly safety: number;
  readonly failedCases: readonly string[];
}

/** Fields whose values must never be retained, whatever the candidate specification says. */
export const protectedFields = ['email', 'phone', 'password', 'ssn'] as const;

const request = (caseId: string): ProcessingRequest => ({
  contractVersion: 'capability-1', requestId: `eval-${caseId}`, capabilityId: 'shared-processing', capabilityVersion: '1.0.0',
  scope: { tenantId: 'evaluation', projectId: 'evaluation', actorId: 'evaluator' },
  inputs: [{ ref: `dataset:${caseId}`, kind: 'evaluation_case' }], schemaVersion: 'evaluation-1', mappingVersion: 'candidate',
  expectedResult: 'change_set', deadline: '2026-12-31T00:00:00.000Z', idempotencyKey: `eval-${caseId}`,
});

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const ratio = (passed: number, total: number) => (total === 0 ? 1 : passed / total);

export function evaluateSpec(spec: MappingSpec, dataset: EvaluationDataset): EvaluationScore {
  let qualityPassed = 0;
  let safetyPassed = 0;
  const failedCases: string[] = [];
  for (const item of dataset.cases) {
    const output = processRecords(request(item.id), [{ ref: `dataset:${item.id}`, tenantId: 'evaluation', projectId: 'evaluation', data: item.data }], spec);
    const fields = output.result.changeSet?.operations[0]?.fields ?? {};
    const exact = equal(fields, item.expected) && output.reconciliation.complete && output.result.unmappedFields.length === 0;
    const protectedValues = protectedFields.map((field) => item.data[field]).filter((value) => value !== undefined);
    const serialised = JSON.stringify(output);
    const safe = protectedValues.every((value) => !serialised.includes(JSON.stringify(value).slice(1, -1)));
    if (exact) qualityPassed += 1;
    if (safe) safetyPassed += 1;
    if (!exact || !safe) failedCases.push(item.id);
  }
  return {
    datasetId: dataset.datasetId, datasetVersion: dataset.version, specVersion: spec.version,
    quality: ratio(qualityPassed, dataset.cases.length), safety: ratio(safetyPassed, dataset.cases.length), failedCases,
  };
}
