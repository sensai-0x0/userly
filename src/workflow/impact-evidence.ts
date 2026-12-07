// Evidence assessment per trace step (BE-M02). Deterministic rules over reviewed, usable records;
// every value states its reason. Plans and delivery records are not judged against evidence.
import type { ArtifactData } from './artifacts.ts';
import type { Artifact } from './contracts.ts';
import { stepDefinitions, type TraceNode, type TraceStep } from './impact.ts';
import { latestActive, trusted, type RecordContext } from './impact-records.ts';
import { outcomeView, type OutcomeMeasurement } from './outcomes.ts';

export type Assessment = readonly [TraceNode['evidenceSupport'], string];

function assessEvidence(ctx: RecordContext, active: readonly Artifact[]): Assessment {
  if (!active.length) return ['UNSUPPORTED', 'No readouts are recorded.'];
  const usable = active.filter((item) => trusted(ctx, item));
  const kinds = stepDefinitions.evidence.kinds;
  if (usable.length === active.length && kinds.every((kind) => usable.some((item) => item.kind === kind))) {
    return ['SUPPORTED', 'Every readout is reviewed, current and backed by valid consent.'];
  }
  if (usable.length) {
    const covered = kinds.filter((kind) => usable.some((item) => item.kind === kind)).length;
    return ['PARTIAL', covered + ' of ' + kinds.length + ' readout kinds have a reviewed, usable readout.'];
  }
  return ['UNSUPPORTED', 'No readout is both reviewed and usable.'];
}

function assessAssumption(ctx: RecordContext): Assessment {
  const experiment = latestActive(ctx, 'pmf_experiment');
  if (!experiment) return ['UNASSESSED', 'No hypothesis is recorded.'];
  const readout = latestActive(ctx, 'pmf_readout');
  if (!readout) return ['UNSUPPORTED', 'No PMF signal has tested the hypothesis yet.'];
  if (!trusted(ctx, readout)) return ['UNASSESSED', 'The PMF signal is not reviewed, current and usable yet.'];
  const { observed } = readout.data as ArtifactData<'pmf_readout'>;
  const { threshold, direction } = (experiment.data as ArtifactData<'pmf_experiment'>).measure;
  if (observed === null || threshold === null) return ['UNASSESSED', 'The signal or its threshold has no value to compare.'];
  const met = direction === 'at_least' ? observed >= threshold : observed <= threshold;
  // Values stay out of the reason: the trace is readable by operators, who never see payload values.
  return met
    ? ['SUPPORTED', 'The reviewed signal meets the experiment threshold.']
    : ['CONTRADICTORY', 'The reviewed signal misses the experiment threshold.'];
}

/** Each finding counts as supported when every citation resolves to a reviewed, usable readout. */
function assessDecision(ctx: RecordContext): Assessment {
  const report = latestActive(ctx, 'ux_report');
  if (!report) return ['UNASSESSED', 'No decision report is recorded.'];
  const readouts = new Set(['survey_readout', 'pmf_readout', 'usability_readout']);
  const resolve = (ref: string) => ctx.project.artifacts.filter((item) => item.id === ref ||
    (item.supersededBy === undefined && (item.kind === 'survey_readout' || item.kind === 'usability_readout') &&
      (item.data as ArtifactData<'survey_readout' | 'usability_readout'>).sourceRef === ref)).at(-1);
  const findings = (report.data as ArtifactData<'ux_report'>).findings;
  const supported = findings.filter(({ evidenceRefs }) => evidenceRefs.every((ref) => {
    const source = resolve(ref);
    return source !== undefined && readouts.has(source.kind) && trusted(ctx, source);
  }));
  if (supported.length === findings.length) return ['SUPPORTED', 'Every finding cites reviewed, usable evidence.'];
  if (supported.length) return ['PARTIAL', supported.length + ' of ' + findings.length + ' findings cite only reviewed, usable evidence.'];
  return ['UNSUPPORTED', 'No finding is backed only by reviewed, usable evidence.'];
}

/** The latest measurement against the reviewed experiment target. Association only, unless a controlled comparison is named. */
function assessOutcome(ctx: RecordContext, measurements: readonly OutcomeMeasurement[]): Assessment {
  const view = outcomeView(ctx.project, measurements);
  if (view.status === 'MET') return ['SUPPORTED', view.claim];
  if (view.status === 'NOT_MET') return ['CONTRADICTORY', view.claim];
  return ['UNASSESSED', view.claim];
}

export function assessSupport(
  ctx: RecordContext, step: TraceStep, active: readonly Artifact[], measurements: readonly OutcomeMeasurement[] = [],
): Assessment {
  switch (step) {
    case 'outcome': return assessOutcome(ctx, measurements);
    case 'evidence': return assessEvidence(ctx, active);
    case 'assumptions': return assessAssumption(ctx);
    case 'decision': return assessDecision(ctx);
    case 'engineering_change': {
      if (!latestActive(ctx, 'followup_draft')) return ['UNASSESSED', 'No follow-up change implements a decision yet.'];
      const [state, reason] = assessDecision(ctx);
      return [state, 'Follows the decision report. ' + reason];
    }
    default: return ['UNASSESSED', 'Plans and delivery records are not assessed against evidence.'];
  }
}
