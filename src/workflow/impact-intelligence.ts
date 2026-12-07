// Structured intelligence contract for Product Impact steps (BE-M04, M05). Generated content is
// untrusted: it must match the schema, label every point as observation, inference, hypothesis or
// unknown, and cite only IDs present in the assembled context. Nothing here is ever stored.
import { z } from 'zod';
import { identifier, text } from './artifacts.ts';
import { citableIds, type ImpactContext } from './impact-context.ts';
import { impactContractVersion, traceStep } from './impact.ts';

export const intelligenceTasks = ['explain', 'challenge', 'next_step'] as const;
export const intelligenceTask = z.enum(intelligenceTasks);
export type IntelligenceTask = z.infer<typeof intelligenceTask>;

export const intelligenceRequest = z.strictObject({ task: intelligenceTask, expectedRevision: z.number().int().min(0) });

export const pointKinds = ['observation', 'inference', 'hypothesis', 'unknown'] as const;
export const intelligenceOutput = z.strictObject({
  summary: text,
  points: z.array(z.strictObject({
    statement: text, kind: z.enum(pointKinds), cites: z.array(z.string().min(1).max(64)).min(1).max(12),
  })).min(1).max(8),
  suggestedActions: z.array(z.strictObject({ action: identifier, step: traceStep })).max(3).default([]),
});
export type IntelligenceOutput = z.infer<typeof intelligenceOutput>;

export const intelligenceFailureCodes = [
  'INVALID_MODEL_OUTPUT', 'SCHEMA_VALIDATION_FAILED', 'UNGROUNDED_OUTPUT', 'MODEL_TIMEOUT', 'MODEL_UNAVAILABLE',
  'RATE_LIMITED', 'CANCELLED', 'UNEXPECTED_ERROR',
] as const;

const responseBase = {
  contractVersion: z.literal(impactContractVersion), task: intelligenceTask, step: traceStep,
  revision: z.number().int().min(0), source: z.enum(['deterministic', 'model']), provider: z.string().max(80),
};
export const intelligenceResponse = z.discriminatedUnion('status', [
  z.strictObject({ ...responseBase, status: z.literal('complete'), untrusted: z.literal(true), truncatedContext: z.boolean(), output: intelligenceOutput }),
  z.strictObject({ ...responseBase, status: z.literal('failed'), code: z.enum(intelligenceFailureCodes) }),
]);
export type IntelligenceResponse = z.infer<typeof intelligenceResponse>;

/** Uncited IDs and suggested actions that the focus step does not offer. Empty means grounded. */
export function groundingProblems(output: IntelligenceOutput, context: ImpactContext): string[] {
  const allowed = citableIds(context);
  const offered = new Set(context.focus.actions.map(({ action }) => action));
  return [
    ...output.points.flatMap(({ cites }) => cites.filter((id) => !allowed.has(id)).map((id) => 'unknown citation ' + id)),
    ...output.suggestedActions.filter(({ action, step }) => step !== context.focus.step || !offered.has(action))
      .map(({ action }) => 'unavailable action ' + action),
  ];
}

/** Deterministic answers composed only from the context's derived states. Always grounded. */
export function deterministicAnswer(task: IntelligenceTask, context: ImpactContext): IntelligenceOutput {
  const { focus } = context;
  const own = context.artifacts.filter(({ step }) => step === focus.step).map(({ id }) => id);
  const cite = [focus.step, ...own].slice(0, 12);
  if (task === 'explain') {
    return {
      summary: focus.label + ': ' + focus.because.execution,
      points: [
        'Readiness is ' + focus.readiness + '. ' + focus.because.readiness,
        'Evidence support is ' + focus.evidenceSupport + '. ' + focus.because.evidenceSupport,
        'Freshness is ' + focus.freshness + '. ' + focus.because.freshness,
      ].map((statement) => ({ statement: statement.slice(0, 1200), kind: 'observation' as const, cites: cite })),
      suggestedActions: [],
    };
  }
  if (task === 'challenge') {
    const gaps = focus.blockers.map(({ message, step }) => ({ statement: message, kind: 'unknown' as const, cites: [step ?? focus.step] }));
    const support = focus.evidenceSupport === 'SUPPORTED' ? [] : [{
      statement: 'This step is not shown to be supported by reviewed evidence (' + focus.evidenceSupport + ').',
      kind: 'unknown' as const, cites: cite,
    }];
    const points = [...gaps, ...support].slice(0, 8);
    return {
      summary: points.length ? 'Open questions that could change this step.' : 'No recorded gaps or blockers on this step.',
      points: points.length ? points : [{ statement: 'No blockers are recorded, and evidence support is ' + focus.evidenceSupport + '.', kind: 'observation', cites: cite }],
      suggestedActions: [],
    };
  }
  const enabled = focus.actions.filter(({ enabled: on }) => on);
  return {
    summary: enabled.length ? 'You can act on this step now.' : 'Nothing on this step can be done with your role now.',
    points: [{ statement: focus.because.readiness, kind: 'observation', cites: cite }],
    suggestedActions: enabled.slice(0, 3).map(({ action }) => ({ action, step: focus.step })),
  };
}
