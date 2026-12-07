/**
 * Presentation rules for the Product impact trace (v1.1 FE-00). The trace itself
 * (`trace.ts`) decides what each link's status is; this module only decides how
 * much of it to show. One link is up next: the first that can be moved forward
 * in the browser. Pending links after it collapse to one line, so the page leads
 * with what to do rather than with everything that has not happened. Pure.
 */
import type { OutcomeStep, TraceLink } from './trace.ts';

export type RowDisplay = 'next' | 'open' | 'compact';

export interface TraceRow {
  readonly link: TraceLink;
  readonly display: RowDisplay;
}

/** The first link the browser can move forward. Unsupported and not-recorded links need systems Userly lacks. */
export function nextLink(chain: readonly TraceLink[]): TraceLink | undefined {
  return chain.find((link) => link.status === 'missing');
}

export function traceRows(chain: readonly TraceLink[]): TraceRow[] {
  const next = nextLink(chain);
  const nextIndex = next ? chain.indexOf(next) : chain.length;
  return chain.map((link, index) => {
    if (link === next) return { link, display: 'next' };
    const recorded = link.status === 'supported' || link.status === 'proposed';
    return { link, display: recorded || index < nextIndex ? 'open' : 'compact' };
  });
}

export function traceIntro(chain: readonly TraceLink[]): string {
  return nextLink(chain)?.id === 'intent'
    ? 'Start by establishing what your product needs to achieve.'
    : 'Follow one decision from intent to measured outcome. Each link says what supports it.';
}

/** One shared explanation for the delivery stages Userly cannot record, instead of one per stage. */
export function deliveryNote(stages: readonly OutcomeStep[]): string {
  const unrecorded = stages.filter((step) => !step.reached && step.id !== 'proposed');
  if (!unrecorded.length) return '';
  return 'Approval needs an independent reviewer in the workflow service. Progress, implementation and measurement are '
    + 'recorded elsewhere: a delivery tracker and product analytics are not connected.';
}
