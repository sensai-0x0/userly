import {
  type InnerEventRecord,
  type LoopStatsSnapshot,
  LoopStatsSnapshotSchema,
  type OuterThemeRecord,
  type SessionMemoryRecord,
} from './contracts.ts';

export interface WilsonInterval {
  lower: number;
  upper: number;
  point: number;
  n: number;
}

export interface CrossLoopPattern {
  code:
    | 'sunk_cost_persistence'
    | 'threat_escalation_cluster'
    | 'theme_contradiction_drift'
    | 'pivot_thrashing';
  severity: 'info' | 'warn' | 'alert';
  evidenceCount: number;
  detail: string;
}

/** Deterministic Wilson score interval (default z = 1.96 for 95% CI). */
export function computeWilsonInterval(
  successes: number,
  total: number,
  z = 1.96,
): WilsonInterval | null {
  if (total <= 0 || successes < 0 || successes > total) return null;
  const p = successes / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  return {
    lower: Number(Math.max(0, center - margin).toFixed(4)),
    upper: Number(Math.min(1, center + margin).toFixed(4)),
    point: Number(p.toFixed(4)),
    n: total,
  };
}

export function computeLoopStats(params: {
  scope: string;
  epochId: string;
  innerEvents: readonly InnerEventRecord[];
  checkpoints: readonly SessionMemoryRecord[];
  outerThemes: readonly OuterThemeRecord[];
  minSampleThreshold?: number;
}): LoopStatsSnapshot {
  const minSampleThreshold = params.minSampleThreshold ?? 5;
  const n = params.innerEvents.length;
  const challengedThemeCount = params.outerThemes.filter((t) => t.status === 'challenged').length;

  if (n < minSampleThreshold) {
    return LoopStatsSnapshotSchema.parse({
      scope: params.scope,
      epochId: params.epochId,
      sampleSize: n,
      minSampleThreshold,
      concerningRate: null,
      interestingRate: null,
      pivotRate: null,
      meanSunkCostRisk: null,
      challengedThemeCount,
      status: 'unknown',
    });
  }

  const concerningCount = params.innerEvents.filter((e) => e.classification === 'concerning').length;
  const interestingCount = params.innerEvents.filter((e) => e.classification === 'interesting').length;
  const meanRisk =
    params.innerEvents.reduce((acc, e) => acc + e.sunkCostRisk, 0) / n;

  const pivotCheckpoints = params.checkpoints.filter(
    (c) => c.activePathway === 'pivot' || c.activePathway === 'rollback',
  ).length;
  const pivotRate =
    params.checkpoints.length > 0 ? pivotCheckpoints / params.checkpoints.length : 0;

  return LoopStatsSnapshotSchema.parse({
    scope: params.scope,
    epochId: params.epochId,
    sampleSize: n,
    minSampleThreshold,
    concerningRate: Number((concerningCount / n).toFixed(4)),
    interestingRate: Number((interestingCount / n).toFixed(4)),
    pivotRate: Number(pivotRate.toFixed(4)),
    meanSunkCostRisk: Number(meanRisk.toFixed(4)),
    challengedThemeCount,
    status: 'sufficient',
  });
}

export function detectCrossLoopPatterns(params: {
  innerEvents: readonly InnerEventRecord[];
  checkpoints: readonly SessionMemoryRecord[];
  outerThemes: readonly OuterThemeRecord[];
  stats: LoopStatsSnapshot;
}): CrossLoopPattern[] {
  const patterns: CrossLoopPattern[] = [];
  const { innerEvents, checkpoints, outerThemes, stats } = params;

  const highSunkEvents = innerEvents.filter((e) => e.sunkCostRisk >= 0.65);
  const pivots = checkpoints.filter(
    (c) => c.activePathway === 'pivot' || c.activePathway === 'rollback',
  );
  if (highSunkEvents.length >= 2 && pivots.length === 0) {
    patterns.push({
      code: 'sunk_cost_persistence',
      severity: 'alert',
      evidenceCount: highSunkEvents.length,
      detail: 'Multiple high sunk-cost inner events with zero pivots recorded in middle loop.',
    });
  }

  if (stats.status === 'sufficient' && (stats.concerningRate ?? 0) >= 0.5) {
    patterns.push({
      code: 'threat_escalation_cluster',
      severity: 'alert',
      evidenceCount: innerEvents.filter((e) => e.classification === 'concerning').length,
      detail: `Concerning event rate (${stats.concerningRate}) reached >= 0.50 in epoch ${stats.epochId}.`,
    });
  }

  const challenged = outerThemes.filter((t) => t.status === 'challenged');
  if (challenged.length > 0 && innerEvents.some((e) => e.classification === 'concerning')) {
    patterns.push({
      code: 'theme_contradiction_drift',
      severity: 'warn',
      evidenceCount: challenged.length,
      detail: `${challenged.length} outer-loop theme(s) are challenged alongside active concerning signals.`,
    });
  }

  if (pivots.length >= 3 && checkpoints.length > 0 && pivots.length / checkpoints.length >= 0.6) {
    patterns.push({
      code: 'pivot_thrashing',
      severity: 'warn',
      evidenceCount: pivots.length,
      detail: 'High pivot ratio in session checkpoints indicates potential oscillation; consider abstain or escalate.',
    });
  }

  return patterns;
}
