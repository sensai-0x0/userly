/**
 * Motion for the recorded trace (v1.1 FE-06). Motion marks a validated change only:
 * a step whose state or artifacts changed between two service responses. The first
 * load, a different project, or an unchanged step never animates.
 */
import type { ImpactTrace, TraceNode, TraceStep } from '../workflow/impact.ts';
import { toneOf } from './impact-view.ts';

const signature = (node: TraceNode) =>
  toneOf(node).tone + '|' + node.evidenceSupport + '|' + node.artifacts.map(({ id, review, freshness, history }) =>
    id + ':' + review + ':' + freshness + ':' + history.length).join(',');

export function changedSteps(previous: ImpactTrace | null, next: ImpactTrace): ReadonlySet<TraceStep> {
  if (!previous || previous.projectId !== next.projectId) return new Set();
  const before = new Map(previous.nodes.map((node) => [node.step, signature(node)]));
  return new Set(next.nodes.filter((node) => before.get(node.step) !== signature(node)).map(({ step }) => step));
}

interface TransitionDocument { startViewTransition?: (update: () => void) => unknown }

/**
 * Run a state update inside a View Transition when the browser supports one and the person
 * has not asked for reduced motion; otherwise run it directly. Never required for function.
 */
export function withViewTransition(update: () => void, environment: { document?: unknown; reducedMotion?: boolean } = browserEnvironment()): void {
  const transitions = environment.document as TransitionDocument | undefined;
  if (!transitions?.startViewTransition || environment.reducedMotion) {
    update();
    return;
  }
  transitions.startViewTransition(update);
}

function browserEnvironment() {
  if (typeof document === 'undefined') return {};
  return { document, reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches };
}
