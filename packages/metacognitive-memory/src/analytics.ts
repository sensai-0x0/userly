import { z } from 'zod';
import { type MetacognitiveObservation, SCHEMA_VERSION } from './contracts.ts';

export const EpochFeatureRowSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  scope: z.string().min(1),
  epochId: z.string().min(1),
  observationCount: z.number().int().nonnegative(),
  innerCount: z.number().int().nonnegative(),
  middleCount: z.number().int().nonnegative(),
  outerCount: z.number().int().nonnegative(),
  concerningRatio: z.number().min(0).max(1),
  interestingRatio: z.number().min(0).max(1),
  neutralRatio: z.number().min(0).max(1),
  severityLowCount: z.number().int().nonnegative(),
  severityMediumCount: z.number().int().nonnegative(),
  severityHighCount: z.number().int().nonnegative(),
  severityCriticalCount: z.number().int().nonnegative(),
  actionContinueCount: z.number().int().nonnegative(),
  actionPivotCount: z.number().int().nonnegative(),
  actionHedgeCount: z.number().int().nonnegative(),
  actionEscalateCount: z.number().int().nonnegative(),
  actionAbstainCount: z.number().int().nonnegative(),
  actionRollbackCount: z.number().int().nonnegative(),
  pivotToContinueRatio: z.number().nonnegative(),
  meanSunkCostRisk: z.number().min(0).max(1),
  maxSunkCostRisk: z.number().min(0).max(1),
  p90SunkCostRisk: z.number().min(0).max(1),
  challengedRatio: z.number().min(0).max(1),
  provisionalRatio: z.number().min(0).max(1),
  validatedRatio: z.number().min(0).max(1),
  sunkCostTrapFlag: z.union([z.literal(0), z.literal(1)]),
});
export type EpochFeatureRow = z.infer<typeof EpochFeatureRowSchema>;

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx]!;
}

function round4(n: number): number {
  return Number(n.toFixed(4));
}

/**
 * Deterministically transforms `Metacognitive_observations` rows into tabular,
 * PII-free numeric features per (scope, epochId) for traditional ML models.
 */
export function extractEpochFeatures(
  observations: readonly MetacognitiveObservation[],
): EpochFeatureRow[] {
  const groups = new Map<string, MetacognitiveObservation[]>();
  for (const obs of observations) {
    const key = `${obs.scope}\0${obs.epochId}`;
    const list = groups.get(key) ?? [];
    list.push(obs);
    groups.set(key, list);
  }

  const rows: EpochFeatureRow[] = [];
  for (const key of [...groups.keys()].sort()) {
    const items = groups.get(key)!;
    const { scope, epochId } = items[0]!;
    const total = items.length;

    const inner = items.filter((o) => o.layer === 'inner');
    const middle = items.filter((o) => o.layer === 'middle');
    const outer = items.filter((o) => o.layer === 'outer');

    const classified = inner.filter((o) => o.classification !== null);
    const classDenom = Math.max(1, classified.length);
    const concerningCount = classified.filter((o) => o.classification === 'concerning').length;
    const interestingCount = classified.filter((o) => o.classification === 'interesting').length;
    const neutralCount = classified.filter((o) => o.classification === 'neutral').length;

    const risks = items
      .map((o) => o.sunkCostRisk)
      .filter((r): r is number => typeof r === 'number')
      .sort((a, b) => a - b);

    const meanRisk = risks.length > 0 ? risks.reduce((a, b) => a + b, 0) / risks.length : 0;
    const maxRisk = risks.length > 0 ? risks[risks.length - 1]! : 0;
    const p90Risk = percentile(risks, 0.9);

    const actionContinueCount = items.filter((o) => o.pathwayAction === 'continue').length;
    const actionPivotCount = items.filter((o) => o.pathwayAction === 'pivot').length;
    const actionHedgeCount = items.filter((o) => o.pathwayAction === 'hedge').length;
    const actionEscalateCount = items.filter((o) => o.pathwayAction === 'escalate').length;
    const actionAbstainCount = items.filter((o) => o.pathwayAction === 'abstain').length;
    const actionRollbackCount = items.filter((o) => o.pathwayAction === 'rollback').length;

    const pivotToContinueRatio =
      actionContinueCount > 0 ? actionPivotCount / actionContinueCount : actionPivotCount;

    const challengedCount = items.filter((o) => o.epistemicStatus === 'challenged').length;
    const provisionalCount = items.filter((o) => o.epistemicStatus === 'provisional').length;
    const validatedCount = items.filter((o) => o.epistemicStatus === 'validated').length;

    const sunkCostTrapFlag: 0 | 1 =
      meanRisk >= 0.6 && actionPivotCount === 0 && actionRollbackCount === 0 ? 1 : 0;

    rows.push(
      EpochFeatureRowSchema.parse({
        schemaVersion: SCHEMA_VERSION,
        scope,
        epochId,
        observationCount: total,
        innerCount: inner.length,
        middleCount: middle.length,
        outerCount: outer.length,
        concerningRatio: round4(concerningCount / classDenom),
        interestingRatio: round4(interestingCount / classDenom),
        neutralRatio: round4(neutralCount / classDenom),
        severityLowCount: items.filter((o) => o.severity === 'low').length,
        severityMediumCount: items.filter((o) => o.severity === 'medium').length,
        severityHighCount: items.filter((o) => o.severity === 'high').length,
        severityCriticalCount: items.filter((o) => o.severity === 'critical').length,
        actionContinueCount,
        actionPivotCount,
        actionHedgeCount,
        actionEscalateCount,
        actionAbstainCount,
        actionRollbackCount,
        pivotToContinueRatio: round4(pivotToContinueRatio),
        meanSunkCostRisk: round4(meanRisk),
        maxSunkCostRisk: round4(maxRisk),
        p90SunkCostRisk: round4(p90Risk),
        challengedRatio: round4(challengedCount / total),
        provisionalRatio: round4(provisionalCount / total),
        validatedRatio: round4(validatedCount / total),
        sunkCostTrapFlag,
      }),
    );
  }

  return rows;
}

const FEATURE_COLUMNS: readonly (keyof EpochFeatureRow)[] = [
  'schemaVersion',
  'scope',
  'epochId',
  'observationCount',
  'innerCount',
  'middleCount',
  'outerCount',
  'concerningRatio',
  'interestingRatio',
  'neutralRatio',
  'severityLowCount',
  'severityMediumCount',
  'severityHighCount',
  'severityCriticalCount',
  'actionContinueCount',
  'actionPivotCount',
  'actionHedgeCount',
  'actionEscalateCount',
  'actionAbstainCount',
  'actionRollbackCount',
  'pivotToContinueRatio',
  'meanSunkCostRisk',
  'maxSunkCostRisk',
  'p90SunkCostRisk',
  'challengedRatio',
  'provisionalRatio',
  'validatedRatio',
  'sunkCostTrapFlag',
];

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function epochFeaturesToCsv(rows: readonly EpochFeatureRow[]): string {
  const header = FEATURE_COLUMNS.join(',');
  const body = rows.map((row) => FEATURE_COLUMNS.map((c) => escapeCsvCell(row[c])).join(','));
  return [header, ...body].join('\n');
}
