/**
 * Change propagation on the recorded trace (v1.1 FE-04). Three different things are kept
 * apart: a confirmed invalidation (the service marked work stale), a potential impact (a
 * preview of what a change would reach) and an unsupported link (a reference the service
 * cannot resolve or that loops). Relationships come only from the contract. Pure.
 */
import type { ImpactTrace, TraceStep } from '../workflow/impact.ts';

export interface Related { readonly upstream: ReadonlySet<TraceStep>; readonly downstream: ReadonlySet<TraceStep> }

/** Steps a step builds on and steps that build on it, from the recorded `dependsOn`. */
export function relatedSteps(trace: ImpactTrace, step: TraceStep): Related {
  const node = trace.nodes.find((item) => item.step === step);
  return {
    upstream: new Set(node?.dependsOn ?? []),
    downstream: new Set(trace.nodes.filter((item) => item.dependsOn.includes(step)).map(({ step: other }) => other)),
  };
}

export function relationOf(related: Related | null, step: TraceStep): 'upstream' | 'downstream' | 'both' | undefined {
  if (!related) return undefined;
  const up = related.upstream.has(step);
  const down = related.downstream.has(step);
  return up && down ? 'both' : up ? 'upstream' : down ? 'downstream' : undefined;
}

export interface Invalidation {
  readonly steps: readonly { step: TraceStep; label: string; superseded: number }[];
  readonly message: string | null;
}

/** Confirmed invalidation: steps the service reports as stale. Their earlier versions are kept. */
export function confirmedInvalidation(trace: ImpactTrace): Invalidation {
  const steps = trace.nodes.filter((node) => node.freshness === 'STALE')
    .map((node) => ({ step: node.step, label: node.label, superseded: node.supersededCount }));
  return {
    steps,
    message: steps.length
      ? steps.length + ' step' + (steps.length === 1 ? ' is' : 's are') + ' out of date because an earlier record changed. '
        + 'Earlier versions are kept; nothing was rewritten.'
      : null,
  };
}

export const propagationLegend = [
  { kind: 'confirmed', label: 'Out of date', text: 'The service marked this work stale after an upstream change.' },
  { kind: 'potential', label: 'Would be affected', text: 'A preview of what a change would reach. Nothing changes until a revision is recorded and reviewed.' },
  { kind: 'unsupported', label: 'Cannot be assessed', text: 'A reference the service cannot resolve, or one that loops.' },
] as const;
