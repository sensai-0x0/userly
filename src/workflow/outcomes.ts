// Outcome measurements (outcome-1, BE-M11). Stored outside the workflow-3 project body, like the
// documentation tables (ADR 0003 D-2). A measurement shows association with a change unless it
// names a reviewed controlled comparison. No analytics source is connected: values are entered
// manually or come from synthetic fixtures.
import { z } from 'zod';
import { identifier, items, label, type ArtifactData } from './artifacts.ts';
import type { Project } from './contracts.ts';
import { isActive, isApproved } from './impact-records.ts';

export const outcomeContractVersion = 'outcome-1';
export const comparisonKinds = ['pmf_readout', 'usability_readout'] as const;

export const measurementInput = z.strictObject({
  /** Idempotency key, unique per project. */
  key: identifier,
  metric: label,
  value: z.number().finite(),
  period: z.strictObject({ from: z.iso.datetime(), to: z.iso.datetime() })
    .refine(({ from, to }) => Date.parse(from) < Date.parse(to), 'The period must end after it starts'),
  source: z.enum(['manual', 'fixture']),
  attribution: z.enum(['association', 'controlled_comparison']).default('association'),
  /** A reviewed readout that compared against a control. Required for a causal reading. */
  comparisonRef: identifier.optional(),
  limitations: items,
}).refine((input) => input.attribution !== 'controlled_comparison' || input.comparisonRef !== undefined,
  { path: ['comparisonRef'], message: 'A controlled comparison must name its reviewed readout' });
export type MeasurementInput = z.input<typeof measurementInput>;

export const outcomeMeasurement = z.strictObject({
  id: z.string().regex(/^m-\d{1,9}$/),
  projectId: identifier,
  key: identifier,
  metric: label,
  value: z.number().finite(),
  period: z.strictObject({ from: z.iso.datetime(), to: z.iso.datetime() }),
  source: z.enum(['manual', 'fixture']),
  attribution: z.enum(['association', 'controlled_comparison']),
  comparisonRef: identifier.nullable(),
  limitations: z.array(z.string()),
  actor: identifier,
  recordedAt: z.iso.datetime(),
});
export type OutcomeMeasurement = z.infer<typeof outcomeMeasurement>;

export const outcomeStatuses = ['NO_TARGET', 'NO_MEASUREMENTS', 'MET', 'NOT_MET'] as const;

export const outcomesResponse = z.strictObject({
  contractVersion: z.literal(outcomeContractVersion),
  projectId: identifier,
  target: z.strictObject({
    metric: z.string(), measure: z.string(), baseline: z.number().nullable(), threshold: z.number(),
    direction: z.enum(['at_least', 'at_most']), sourceArtifactId: identifier,
  }).nullable(),
  measurements: z.array(outcomeMeasurement),
  status: z.enum(outcomeStatuses),
  /** The strongest claim the records allow. Never causal without a reviewed controlled comparison. */
  claim: z.string(),
  integration: z.literal('DISCONNECTED'),
});
export type OutcomesView = z.infer<typeof outcomesResponse>;

/** The reviewed experiment measure is the outcome target. */
function targetOf(project: Project): OutcomesView['target'] {
  const experiment = project.artifacts.filter((item) => item.kind === 'pmf_experiment' && isActive(item) && isApproved(item)).at(-1);
  if (!experiment) return null;
  const { name, measure, baseline, threshold, direction } = (experiment.data as ArtifactData<'pmf_experiment'>).measure;
  return threshold === null ? null : { metric: name, measure, baseline, threshold, direction, sourceArtifactId: experiment.id };
}

/** Latest by measured period, then by recording time. */
function latestFor(measurements: readonly OutcomeMeasurement[], metric: string): OutcomeMeasurement | undefined {
  return [...measurements].filter((item) => item.metric === metric)
    .sort((a, b) => a.period.to.localeCompare(b.period.to) || a.recordedAt.localeCompare(b.recordedAt)).at(-1);
}

const association = 'Measured values show association with the change, not cause.';

export function outcomeView(project: Project, measurements: readonly OutcomeMeasurement[]): OutcomesView {
  const target = targetOf(project);
  const base: Omit<OutcomesView, 'status' | 'claim'> = {
    contractVersion: outcomeContractVersion, projectId: project.id, target, measurements: [...measurements], integration: 'DISCONNECTED',
  };
  if (!target) return { ...base, status: 'NO_TARGET', claim: 'No reviewed experiment defines a target to measure against.' };
  const latest = latestFor(measurements, target.metric);
  if (!latest) return { ...base, status: 'NO_MEASUREMENTS', claim: 'No measurement of ' + target.metric + ' is recorded.' };
  const met = target.direction === 'at_least' ? latest.value >= target.threshold : latest.value <= target.threshold;
  const claim = latest.attribution === 'controlled_comparison'
    ? 'A reviewed controlled comparison (' + latest.comparisonRef + ') supports a causal reading of this measurement.'
    : association;
  return { ...base, status: met ? 'MET' : 'NOT_MET', claim: (met ? 'The latest value meets the target. ' : 'The latest value misses the target. ') + claim };
}

/** A comparison must be an active, reviewed readout of this project. */
export function isValidComparison(project: Project, ref: string): boolean {
  const kinds: readonly string[] = comparisonKinds;
  return project.artifacts.some((item) => item.id === ref && kinds.includes(item.kind) && isActive(item) && isApproved(item));
}
