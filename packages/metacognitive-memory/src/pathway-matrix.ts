import {
  type InnerEventInput,
  type LoopStatsSnapshot,
  type PathwayAction,
  type PathwayCandidate,
  type PathwayEvaluation,
  PathwayEvaluationSchema,
  type SignalClassification,
  type SunkCostIndicators,
  type ThreatModel,
  type ThreatSeverity,
} from './contracts.ts';

export interface PathwayRule {
  id: string;
  classification: SignalClassification;
  minSeverity: ThreatSeverity;
  minSunkCostRisk: number;
  action: PathwayAction;
  baseScore: number;
  requiresHumanApproval?: boolean;
  rationale: string;
}

const SEVERITY_RANK: Record<ThreatSeverity, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

export const DEFAULT_PATHWAY_MATRIX: readonly PathwayRule[] = [
  {
    id: 'critical-escalate',
    classification: 'concerning',
    minSeverity: 'critical',
    minSunkCostRisk: 0,
    action: 'escalate',
    baseScore: 0.98,
    requiresHumanApproval: true,
    rationale: 'Critical threat signal requires immediate human escalation.',
  },
  {
    id: 'critical-rollback',
    classification: 'concerning',
    minSeverity: 'critical',
    minSunkCostRisk: 0,
    action: 'rollback',
    baseScore: 0.88,
    rationale: 'Rollback limits blast radius while escalation is pending.',
  },
  {
    id: 'concerning-sunk-cost-pivot',
    classification: 'concerning',
    minSeverity: 'medium',
    minSunkCostRisk: 0.6,
    action: 'pivot',
    baseScore: 0.92,
    rationale: 'High sunk-cost pressure with concerning signal: pivot to avoid sunk-cost trap.',
  },
  {
    id: 'concerning-hedge',
    classification: 'concerning',
    minSeverity: 'low',
    minSunkCostRisk: 0.25,
    action: 'hedge',
    baseScore: 0.74,
    rationale: 'Moderate concern: hedge with bounded probe before full commitment.',
  },
  {
    id: 'concerning-abstain',
    classification: 'concerning',
    minSeverity: 'high',
    minSunkCostRisk: 0,
    action: 'abstain',
    baseScore: 0.8,
    rationale: 'High-severity concern with insufficient clarity: abstain rather than guess.',
  },
  {
    id: 'interesting-pivot',
    classification: 'interesting',
    minSeverity: 'low',
    minSunkCostRisk: 0.55,
    action: 'pivot',
    baseScore: 0.85,
    rationale: 'Interesting signal plus diminishing returns on current path favors pivot.',
  },
  {
    id: 'interesting-hedge',
    classification: 'interesting',
    minSeverity: 'low',
    minSunkCostRisk: 0,
    action: 'hedge',
    baseScore: 0.82,
    rationale: 'Interesting signal warrants a bounded parallel probe (hedge).',
  },
  {
    id: 'neutral-sunk-cost-pivot',
    classification: 'neutral',
    minSeverity: 'low',
    minSunkCostRisk: 0.75,
    action: 'pivot',
    baseScore: 0.78,
    rationale: 'Persistent sunk-cost pressure even without external threat warrants pivot.',
  },
  {
    id: 'neutral-continue',
    classification: 'neutral',
    minSeverity: 'low',
    minSunkCostRisk: 0,
    action: 'continue',
    baseScore: 0.7,
    rationale: 'No threat signal and acceptable marginal gain: continue current path.',
  },
];

export function classifyInnerEvent(
  event: InnerEventInput,
  threatModel: ThreatModel,
): { classification: SignalClassification; severity: ThreatSeverity } {
  const tags = new Set(event.tags);
  const hasCritical = threatModel.criticalTags.some((t) => tags.has(t));
  const hasConcerning = threatModel.concerningTags.some((t) => tags.has(t));
  const hasInteresting = threatModel.interestingTags.some((t) => tags.has(t));

  if (hasCritical) return { classification: 'concerning', severity: 'critical' };
  if (hasConcerning) {
    const severity: ThreatSeverity =
      event.sunkCost.consecutiveFailures >= threatModel.sunkCostFailureThreshold ? 'high' : 'medium';
    return { classification: 'concerning', severity };
  }
  if (hasInteresting) return { classification: 'interesting', severity: 'low' };
  return { classification: 'neutral', severity: 'low' };
}

export function computeSunkCostRisk(
  sunkCost: SunkCostIndicators,
  threatModel: ThreatModel,
): number {
  const stepRatio = Math.min(1, sunkCost.stepsInvested / threatModel.sunkCostStepThreshold);
  const failRatio = Math.min(1, sunkCost.consecutiveFailures / threatModel.sunkCostFailureThreshold);
  const diminishing = 1 - sunkCost.marginalGainRatio;
  const raw = 0.35 * stepRatio + 0.4 * failRatio + 0.25 * diminishing;
  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}

export function evaluatePathwayMatrix(
  event: InnerEventInput,
  threatModel: ThreatModel,
  stats?: LoopStatsSnapshot,
  matrix: readonly PathwayRule[] = DEFAULT_PATHWAY_MATRIX,
): PathwayEvaluation {
  const { classification, severity } = classifyInnerEvent(event, threatModel);
  const sunkCostRisk = computeSunkCostRisk(event.sunkCost, threatModel);

  const byAction = new Map<PathwayAction, PathwayCandidate>();

  for (const rule of matrix) {
    if (rule.classification !== classification) continue;
    if (SEVERITY_RANK[severity] < SEVERITY_RANK[rule.minSeverity]) continue;
    if (sunkCostRisk < rule.minSunkCostRisk) continue;

    let adjusted = rule.baseScore;
    if (stats?.status === 'sufficient') {
      if (rule.action === 'pivot' && (stats.concerningRate ?? 0) > 0.4) {
        adjusted = Math.min(1, adjusted + 0.04);
      }
      if (rule.action === 'abstain' && stats.challengedThemeCount > 0) {
        adjusted = Math.min(1, adjusted + 0.05);
      }
    }

    const candidate: PathwayCandidate = {
      action: rule.action,
      score: Number(adjusted.toFixed(4)),
      rationale: rule.rationale,
      invocable: true,
      requiresHumanApproval: rule.requiresHumanApproval ?? false,
    };

    const existing = byAction.get(rule.action);
    if (!existing || candidate.score > existing.score) {
      byAction.set(rule.action, candidate);
    }
  }

  if (byAction.size === 0) {
    byAction.set('abstain', {
      action: 'abstain',
      score: 0.5,
      rationale: 'No matrix rule matched; default to safe abstention.',
      invocable: true,
      requiresHumanApproval: false,
    });
  }

  const ORDER: Record<PathwayAction, number> = {
    escalate: 0,
    rollback: 1,
    abstain: 2,
    pivot: 3,
    hedge: 4,
    continue: 5,
  };

  const alternatives = [...byAction.values()].sort(
    (a, b) => b.score - a.score || ORDER[a.action] - ORDER[b.action],
  );

  const tieBreakerApplied =
    alternatives.length > 1 && alternatives[0]!.score === alternatives[1]!.score
      ? 'conservative-action-precedence'
      : null;

  return PathwayEvaluationSchema.parse({
    eventId: event.id,
    classification,
    severity,
    sunkCostRisk,
    recommended: alternatives[0]!.action,
    alternatives,
    tieBreakerApplied,
  });
}
