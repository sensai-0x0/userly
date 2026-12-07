/**
 * Delivery and outcome presentation (v1.1 FE-05). The service compares measurements with
 * the reviewed target and words the claim; this module states the uncertainty around it
 * and the research step it should lead to. It shows values as recorded: no percentages,
 * trends or charts from a handful of manual entries. Pure.
 */
import type { MeasurementInput, OutcomesView } from '../workflow/outcomes.ts';
import { measurementInput } from '../workflow/outcomes.ts';

export function outcomeHeadline(view: OutcomesView): string {
  switch (view.status) {
    case 'NO_TARGET': return 'No reviewed experiment sets a target yet.';
    case 'NO_MEASUREMENTS': return 'Nothing is measured yet.';
    case 'MET': return 'The latest value meets the target.';
    default: return 'The latest value misses the target.';
  }
}

export function targetText(target: NonNullable<OutcomesView['target']>): string {
  const direction = target.direction === 'at_least' ? 'at least' : 'at most';
  return target.metric + ': ' + direction + ' ' + target.threshold + ' (' + target.measure + '). Baseline: '
    + (target.baseline === null ? 'not recorded' : String(target.baseline)) + '.';
}

/** What limits the reading. Always includes that measurements here are entered by hand. */
export function uncertainty(view: OutcomesView): string[] {
  if (!view.measurements.length) return [];
  const limits = new Set<string>(['Values are entered by hand or come from synthetic fixtures. No analytics source is connected.']);
  if (view.measurements.length === 1) limits.add('One measurement is not a trend.');
  for (const item of view.measurements) for (const limitation of item.limitations) limits.add(limitation);
  return [...limits];
}

/** Outcomes feed the next research iteration rather than a rewritten conclusion. */
export function nextIteration(view: OutcomesView): { text: string; href: string; label: string } | null {
  if (view.status === 'NOT_MET') {
    return { text: 'The outcome missed its target. Reopen research rather than editing the conclusion.', href: '#impact/propagate', label: 'Plan what to revisit' };
  }
  if (view.status === 'MET') {
    return { text: 'Keep measuring: one result can change, and association is not cause.', href: '#studio', label: 'Update the brief' };
  }
  return null;
}

export interface MeasurementFields {
  readonly metric: string; readonly value: string; readonly from: string; readonly to: string; readonly limitations: string;
}

/** Build and validate one measurement from form fields. Returns the input or the problems to show. */
export function measurementFrom(fields: MeasurementFields, key: string): { input: MeasurementInput } | { problems: string[] } {
  const value = Number(fields.value);
  const day = (date: string) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? date + 'T00:00:00.000Z' : date);
  const candidate = {
    key, metric: fields.metric.trim(), value, source: 'manual' as const,
    period: { from: day(fields.from), to: day(fields.to) },
    limitations: fields.limitations.split('\n').map((line) => line.trim()).filter(Boolean),
  };
  const parsed = measurementInput.safeParse(candidate);
  if (parsed.success && fields.value.trim() !== '') return { input: candidate };
  const problems = new Set<string>();
  if (fields.value.trim() === '' || !Number.isFinite(value)) problems.add('Enter the measured value as a number.');
  for (const issue of parsed.success ? [] : parsed.error.issues) {
    const field = String(issue.path[0] ?? '');
    if (field === 'metric') problems.add('Name the metric.');
    else if (field === 'period') problems.add('Give a period that ends after it starts.');
    else if (field === 'limitations') problems.add('Say at least one limitation of this measurement.');
  }
  return { problems: problems.size ? [...problems] : ['Check the measurement.'] };
}
