// Field-level accounting for ingest and migration (RF-02). Pure functions: they inspect a source
// record and a set of dispositions and report whether every source field is accounted exactly once.
import { fieldDispositions, type FieldDisposition } from './capability-contracts.ts';

type Disposition = (typeof fieldDispositions)[number];

export interface FieldReconciliation {
  readonly total: number;
  readonly accounted: number;
  readonly complete: boolean;
  readonly counts: Readonly<Record<Disposition, number>>;
  readonly unaccounted: readonly string[];
  readonly duplicated: readonly string[];
  readonly unknown: readonly string[];
  /** Accounted fields left `unmapped`: kept visible for a human mapping decision. */
  readonly needsReview: readonly string[];
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Dotted leaf paths of a record. Arrays, scalars, null and empty objects are leaves. */
export function sourceFieldPaths(record: Readonly<Record<string, unknown>>, prefix = ''): string[] {
  const paths = Object.entries(record).flatMap(([key, value]) => {
    const path = prefix === '' ? key : prefix + '.' + key;
    return isPlainObject(value) && Object.keys(value).length > 0 ? sourceFieldPaths(value, path) : [path];
  });
  return [...paths].sort();
}

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

export function reconcileFields(sourceFields: readonly string[], dispositions: readonly FieldDisposition[]): FieldReconciliation {
  const fields = new Set(sourceFields);
  const seen = new Map<string, number>();
  for (const item of dispositions) seen.set(item.source, (seen.get(item.source) ?? 0) + 1);
  const duplicated = sorted([...seen].filter(([, count]) => count > 1).map(([source]) => source));
  const unknown = sorted([...seen.keys()].filter((source) => !fields.has(source)));
  const unaccounted = sorted([...fields].filter((field) => !seen.has(field)));
  const accountedOnce = dispositions.filter((item) => fields.has(item.source) && seen.get(item.source) === 1);
  const counts = Object.fromEntries(fieldDispositions.map((kind) => [kind, accountedOnce.filter((item) => item.disposition === kind).length])) as
    Record<Disposition, number>;
  return {
    total: fields.size,
    accounted: accountedOnce.length,
    complete: unaccounted.length === 0 && duplicated.length === 0 && unknown.length === 0,
    counts,
    unaccounted,
    duplicated,
    unknown,
    needsReview: sorted(accountedOnce.filter((item) => item.disposition === 'unmapped').map((item) => item.source)),
  };
}
