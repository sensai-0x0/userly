// Shared deterministic processing capability (RF-03; master prompt "Shared data processing").
// Pure: given an authorised request, source records and a mapping spec it returns a typed
// processing result, a field-level reconciliation report and the quarantined originals.
// Order: scope -> classify (prohibited) -> normalise -> conflicts -> validate -> change set.
import type { FieldDisposition, ProcessingRequest, ProcessingResult } from '../../src/workflow/capability-contracts.ts';
import { reconcileFields, type FieldReconciliation } from '../../src/workflow/field-mapping.ts';
import { applyTransform, type Transform } from './transforms.ts';

export interface FieldSpec {
  readonly target: string;
  readonly transform: Transform;
  readonly required?: boolean;
  readonly values?: readonly string[];
}

export interface MappingSpec {
  readonly version: string;
  readonly owner: string;
  readonly target: { readonly entity: string; readonly id: string; readonly expectedVersion: number };
  readonly fields: Readonly<Record<string, FieldSpec>>;
  readonly prohibited: readonly string[];
}

export interface SourceRecord {
  readonly ref: string;
  readonly tenantId: string;
  readonly projectId: string;
  readonly data: Readonly<Record<string, unknown>>;
}

export interface QuarantineItem {
  readonly rawRef: string;
  readonly source: string;
  readonly value: unknown;
  readonly reason: 'UNMAPPED_FIELDS' | 'INVALID_VALUE';
}

export interface ProcessingOutput {
  readonly result: ProcessingResult;
  readonly reconciliation: FieldReconciliation;
  readonly quarantine: readonly QuarantineItem[];
}

interface Normalised {
  readonly dispositions: readonly FieldDisposition[];
  readonly values: ReadonlyMap<string, unknown>;
  readonly quarantine: readonly QuarantineItem[];
}

function normaliseSource(record: SourceRecord, spec: MappingSpec, rawRefOf: (field: string) => string): Normalised {
  const dispositions: FieldDisposition[] = [];
  const values = new Map<string, unknown>();
  const quarantine: QuarantineItem[] = [];
  const base = { owner: spec.owner };
  for (const field of Object.keys(record.data).sort()) {
    const value = record.data[field];
    const fieldSpec = spec.fields[field];
    if (spec.prohibited.includes(field)) {
      dispositions.push({ ...base, source: field, target: null, transformation: 'excluded', disposition: 'excluded_prohibited', rawRef: null });
    } else if (fieldSpec === undefined) {
      quarantine.push({ rawRef: rawRefOf(field), source: field, value, reason: 'UNMAPPED_FIELDS' });
      dispositions.push({ ...base, source: field, target: null, transformation: 'none', disposition: 'quarantined', rawRef: rawRefOf(field) });
    } else {
      const outcome = applyTransform(fieldSpec.transform, value, fieldSpec.values);
      if (outcome.ok) {
        values.set(field, outcome.value);
        dispositions.push({ ...base, source: field, target: fieldSpec.target, transformation: fieldSpec.transform,
          disposition: fieldSpec.transform === 'none' ? 'mapped' : 'transformed', rawRef: null });
      } else {
        quarantine.push({ rawRef: rawRefOf(field), source: field, value, reason: 'INVALID_VALUE' });
        dispositions.push({ ...base, source: field, target: null, transformation: fieldSpec.transform, disposition: 'quarantined', rawRef: rawRefOf(field) });
      }
    }
  }
  return { dispositions, values, quarantine };
}

function conflictsOf(sources: readonly SourceRecord[], normalised: readonly Normalised[]) {
  const fields = [...new Set(normalised.flatMap((item) => [...item.values.keys()]))].sort();
  return fields.flatMap((field) => {
    const seen = new Map<string, { value: unknown; source: string }>();
    normalised.forEach((item, index) => {
      if (!item.values.has(field)) return;
      const key = JSON.stringify(item.values.get(field));
      if (!seen.has(key)) seen.set(key, { value: item.values.get(field), source: sources[index].ref });
    });
    const distinct = [...seen.values()];
    return distinct.length > 1 ? [{ field, values: distinct.map((item) => item.value), sources: distinct.map((item) => item.source) }] : [];
  });
}

const missingRequired = (sources: readonly SourceRecord[], spec: MappingSpec) =>
  Object.entries(spec.fields).filter(([field, fieldSpec]) =>
    fieldSpec.required && sources.some((record) => record.data[field] === undefined || record.data[field] === null)).map(([field]) => field);

function emptyResult(request: ProcessingRequest, reasonCodes: string[], errors: ProcessingResult['errors'] = []): ProcessingResult {
  return { contractVersion: 'capability-1', requestId: request.requestId, outcome: 'rejected', reasonCodes, evidenceRefs: [], changeSet: null,
    unmappedFields: [], conflicts: [], uncertainty: null, errors, traceRefs: [] };
}

function rejected(request: ProcessingRequest, reasonCodes: string[], sourceFields: string[], errors: ProcessingResult['errors'] = []): ProcessingOutput {
  return { result: emptyResult(request, reasonCodes, errors), reconciliation: reconcileFields(sourceFields, []), quarantine: [] };
}

export function processRecords(request: ProcessingRequest, sources: readonly SourceRecord[], spec: MappingSpec): ProcessingOutput {
  const sourceFields = [...new Set(sources.flatMap((record) => Object.keys(record.data)))].sort();
  const inScope = sources.every((record) => record.tenantId === request.scope.tenantId && record.projectId === request.scope.projectId);
  if (!inScope || sources.length === 0) return rejected(request, ['SCOPE_MISMATCH'], sourceFields);
  const missing = missingRequired(sources, spec);
  if (missing.length > 0) {
    return rejected(request, ['SCHEMA_INVALID'], sourceFields,
      missing.map((field) => ({ code: 'REQUIRED_FIELD_MISSING', message: `Required field "${field}" is missing.` })));
  }
  const rawRefOf = (index: number) => (field: string) =>
    sources.length === 1 ? `quarantine:${request.requestId}/${field}` : `quarantine:${request.requestId}/${index}/${field}`;
  const normalised = sources.map((record, index) => normaliseSource(record, spec, rawRefOf(index)));
  const conflicts = conflictsOf(sources, normalised);
  const conflicted = new Set(conflicts.map((conflict) => conflict.field));
  const dispositions = [...new Map(normalised.flatMap((item) => item.dispositions).map((item) => [item.source, item])).values()]
    .sort((a, b) => a.source.localeCompare(b.source));
  const quarantine = normalised.flatMap((item) => item.quarantine).sort((a, b) => a.rawRef.localeCompare(b.rawRef));
  const fields = Object.fromEntries(normalised.flatMap((item) => [...item.values])
    .filter(([field]) => !conflicted.has(field)).map(([field, value]) => [spec.fields[field].target, value]));
  const reasons = new Set<string>(quarantine.map((item) => item.reason));
  if (conflicts.length > 0) reasons.add('CONFLICT');
  if (dispositions.some((item) => item.disposition === 'excluded_prohibited')) reasons.add('PROHIBITED_FIELD_EXCLUDED');
  const reasonCodes = [...reasons].sort();
  const partial = reasonCodes.some((code) => code !== 'PROHIBITED_FIELD_EXCLUDED');
  const refs = sources.map((record) => record.ref);
  const result: ProcessingResult = {
    contractVersion: 'capability-1', requestId: request.requestId, outcome: partial ? 'partial' : 'success', reasonCodes, evidenceRefs: refs,
    changeSet: {
      changeSetId: request.requestId, targets: [spec.target],
      operations: [{ op: spec.target.expectedVersion === 0 ? 'create' : 'update', targetId: spec.target.id, fields }],
      fieldMappings: dispositions, evidenceRefs: refs, reason: `Processed ${sources.length} source record(s) with ${spec.version}.`,
      approvalRequired: partial, idempotencyKey: request.idempotencyKey,
    },
    unmappedFields: quarantine.filter((item) => item.reason === 'UNMAPPED_FIELDS').map((item) => item.source),
    conflicts, uncertainty: conflicts.length > 0 ? 'medium' : 'low', errors: [], traceRefs: [],
  };
  return { result, reconciliation: reconcileFields(sourceFields, dispositions), quarantine };
}
