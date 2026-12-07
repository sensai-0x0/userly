/**
 * Presentation of the recorded Product Impact trace (`impact-1`, v1.1 FE-01). The
 * workflow service derives every state; this module only names them and decides how
 * much to show. It never infers a state the contract does not carry. Pure.
 */
import type { ImpactTrace, TraceNode, TraceStep } from '../workflow/impact.ts';

export type NodeDisplay = 'next' | 'open' | 'compact';
export type Tone = 'done' | 'ready' | 'waiting' | 'blocked' | 'stale' | 'idle';

export const executionLabels: Record<TraceNode['execution'], string> = {
  INACTIVE: 'Not started', ACTIVE: 'In progress', FINISHED: 'Finished', ERROR: 'Failed',
};
export const readinessLabels: Record<TraceNode['readiness'], string> = {
  READY: 'Ready', PENDING: 'Waiting for review', BLOCKED: 'Blocked',
};
export const supportLabels: Record<TraceNode['evidenceSupport'], string> = {
  SUPPORTED: 'Supported by evidence', PARTIAL: 'Partly supported', UNSUPPORTED: 'Not supported yet',
  CONTRADICTORY: 'Contradicted by evidence', UNASSESSED: 'Not assessed',
};
export const reviewLabels: Record<NonNullable<TraceNode['review']>, string> = {
  DRAFT: 'Draft', IN_REVIEW: 'Awaiting review', APPROVED: 'Approved', REJECTED: 'Rejected',
};
export const freshnessLabels: Record<TraceNode['freshness'], string> = {
  CURRENT: 'Current', STALE: 'Out of date', UNKNOWN: 'Nothing recorded',
};
export const integrationLabels: Record<TraceNode['integration'], string> = {
  CONNECTED: 'Connected', DISCONNECTED: 'Not connected', DEGRADED: 'Entered manually', NOT_REQUIRED: 'Recorded in Userly',
};

/** One headline per step, in priority order: stale and blocked work is named before progress. */
export function toneOf(node: TraceNode): { tone: Tone; label: string } {
  if (node.freshness === 'STALE') return { tone: 'stale', label: 'Out of date' };
  if (node.execution === 'FINISHED') return { tone: 'done', label: 'Finished' };
  if (node.readiness === 'BLOCKED') return { tone: 'blocked', label: 'Blocked' };
  if (node.readiness === 'PENDING') return { tone: 'waiting', label: 'Waiting for review' };
  if (node.execution === 'ACTIVE') return { tone: 'ready', label: 'In progress' };
  return { tone: node.readiness === 'READY' ? 'ready' : 'idle', label: node.readiness === 'READY' ? 'Ready to start' : 'Not started' };
}

/** The recommended step is next; steps with records, and steps before it, stay open; the rest fold. */
export function nodeDisplays(trace: ImpactTrace): Map<TraceStep, NodeDisplay> {
  const next = trace.recommended?.step;
  const nextIndex = next ? trace.nodes.findIndex(({ step }) => step === next) : -1;
  return new Map(trace.nodes.map((node, index) => {
    if (node.step === next) return [node.step, 'next'] as const;
    const recorded = node.artifacts.length > 0 || node.supersededCount > 0;
    return [node.step, recorded || index < nextIndex ? 'open' : 'compact'] as const;
  }));
}

export function traceSummary(trace: ImpactTrace): string {
  const next = trace.recommended && trace.nodes.find(({ step }) => step === trace.recommended!.step);
  if (trace.nodes.every((node) => !node.artifacts.length && !node.supersededCount)) {
    return 'Nothing is recorded for this study yet. ' + (next ? 'Start with ' + next.label.toLowerCase() + '.' : '');
  }
  if (next) return 'Up next: ' + next.label.toLowerCase() + '. ' + trace.recommended!.reason;
  return trace.counts.blocked ? 'Nothing can move forward right now. Each blocked step says why.' : 'Every step that can be recorded here is finished.';
}

/** A step continues the one before it only when it really depends on it and that step is finished and current. */
export function connectorTo(trace: ImpactTrace, index: number): 'solid' | 'dashed' {
  const previous = trace.nodes[index - 1];
  const node = trace.nodes[index];
  if (!previous || !node) return 'dashed';
  return node.dependsOn.includes(previous.step) && previous.execution === 'FINISHED' && previous.freshness === 'CURRENT' ? 'solid' : 'dashed';
}

const words = (identifier: string) => identifier.replaceAll('_', ' ');
export const actionLabel = (action: string) => words(action).replace(/^./, (first) => first.toUpperCase());
export const kindLabel = (kind: string) => words(kind);

export function stepLabel(trace: ImpactTrace, step: TraceStep): string {
  return trace.nodes.find((node) => node.step === step)?.label ?? words(step);
}
