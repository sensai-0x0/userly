/**
 * Rules for asking about one Product Impact step (v1.1 FE-03). The service decides
 * the answer and enforces every rule again; this module only says what can be asked,
 * by whom, what is sent, and where a citation leads. Pure.
 */
import type { ImpactTrace, TraceNode, TraceStep } from '../workflow/impact.ts';
import type { IntelligenceTask } from '../workflow/impact-intelligence.ts';
import type { PrincipalRole } from '../workflow/machine.ts';

export interface AskTask {
  readonly id: IntelligenceTask | 'compare' | 'refine';
  readonly label: string;
  /** Null when the service supports it; otherwise why it is not offered. */
  readonly unavailable: string | null;
}

export const askTasks: readonly AskTask[] = [
  { id: 'explain', label: 'Explain this step', unavailable: null },
  { id: 'challenge', label: 'Challenge this step', unavailable: null },
  { id: 'next_step', label: 'What can I do next?', unavailable: null },
  { id: 'compare', label: 'Compare versions', unavailable: 'The workflow service has no comparison task yet. Change detection lists what a revision changed.' },
  { id: 'refine', label: 'Refine an artifact', unavailable: 'Artifacts change only through a reviewed revision in the workflow service, never through an answer.' },
];

/** Whether this caller may ask at all. Mirrors the service rule (operators and research projects are refused). */
export function askAllowed(role: PrincipalRole, mode: 'fixture' | 'research'): string | null {
  if (role === 'operator') return 'Operator credentials cannot request research intelligence.';
  if (mode !== 'fixture') return 'Intelligence runs only for synthetic fixture projects, so research data never leaves this service.';
  return null;
}

/** A plain description of the context the service assembles for this step. */
export function contextSummary(trace: ImpactTrace, node: TraceNode): { sent: string[]; withheld: string[] } {
  const near = new Set<TraceStep>([node.step, ...node.dependsOn, ...trace.nodes.filter((item) => item.dependsOn.includes(node.step)).map(({ step }) => step)]);
  const artifacts = trace.nodes.filter(({ step }) => near.has(step)).reduce((total, item) => total + item.artifacts.length, 0);
  return {
    sent: [
      'The states and reasons of ' + node.label.toLowerCase() + '.',
      (near.size - 1) + ' neighbouring step' + (near.size - 1 === 1 ? '' : 's') + ' it builds on or feeds.',
      artifacts + ' artifact header' + (artifacts === 1 ? '' : 's') + ' (ID, kind, review, freshness).',
      'Evidence IDs, and finding text from reviewed decision reports.',
    ],
    withheld: ['Artifact contents', 'Evidence summaries', 'Consent records', 'Code paths', 'Participant data'],
  };
}

/** Where a cited ID leads: a step anchors in the trace, an artifact opens its lineage, evidence has no page yet. */
export function citationHref(trace: ImpactTrace, id: string, artifactHref: (id: string) => string): string | null {
  if (trace.nodes.some(({ step }) => step === id)) return '#impact/trace/' + id;
  if (trace.nodes.some(({ artifacts }) => artifacts.some((artifact) => artifact.id === id))) return artifactHref(id);
  return null;
}

export const pointKindLabels = {
  observation: 'Observation', inference: 'Inference', hypothesis: 'Hypothesis', unknown: 'Unknown',
} as const;

export const failureMessages: Record<string, string> = {
  CANCELLED: 'Cancelled. Nothing was saved.',
  MODEL_TIMEOUT: 'The model did not answer in time. Try again.',
  MODEL_UNAVAILABLE: 'No model is available for this request.',
  RATE_LIMITED: 'The model is busy. Try again shortly.',
  INVALID_MODEL_OUTPUT: 'The answer could not be read, so it was discarded.',
  SCHEMA_VALIDATION_FAILED: 'The answer did not match the expected structure, so it was discarded.',
  UNGROUNDED_OUTPUT: 'The answer cited records that do not exist here, so it was discarded.',
  UNEXPECTED_ERROR: 'The request failed. Try again.',
};
