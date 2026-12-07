// Bounded, project-scoped context for one Product Impact step (BE-M03). Holds derived states,
// artifact headers, evidence IDs and the text of findings in reviewed decision reports. It never
// holds artifact payloads, evidence summaries, consent authorities or participant data. Pure.
import { z } from 'zod';
import type { ArtifactData } from './artifacts.ts';
import type { Project } from './contracts.ts';
import {
  artifactReference, blocker, impactContractVersion, stepDefinitions, stepOf, traceNode, traceStep, traceSteps,
  type ImpactTrace, type TraceNode, type TraceStep,
} from './impact.ts';

export const contextLimits = { artifacts: 40, findings: 25, evidence: 50, serializedChars: 24_000 } as const;

const stepSummary = z.strictObject({
  step: traceStep, label: z.string(), execution: traceNode.shape.execution, readiness: traceNode.shape.readiness,
  evidenceSupport: traceNode.shape.evidenceSupport, review: traceNode.shape.review, freshness: traceNode.shape.freshness,
  integration: traceNode.shape.integration,
});
const contextArtifact = artifactReference.pick({ id: true, kind: true, revision: true, review: true, freshness: true })
  .extend({ step: traceStep });

export const impactContext = z.strictObject({
  contractVersion: z.literal(impactContractVersion),
  projectId: z.string(), revision: z.number().int().min(0), evaluatedAt: z.iso.datetime(),
  focus: stepSummary.extend({
    purpose: z.string(), because: traceNode.shape.because, blockers: z.array(blocker),
    actions: z.array(z.strictObject({ action: z.string(), role: z.string(), enabled: z.boolean(), unavailableBecause: z.string().nullable() })),
  }),
  upstream: z.array(stepSummary),
  downstream: z.array(stepSummary),
  artifacts: z.array(contextArtifact).max(contextLimits.artifacts),
  evidence: z.array(z.strictObject({ id: z.string(), kind: z.string(), phase: z.string() })).max(contextLimits.evidence),
  findings: z.array(z.strictObject({
    id: z.string(), reportId: z.string(), observation: z.string(), interpretation: z.string(),
    confidence: z.enum(['low', 'medium', 'high']), evidenceRefs: z.array(z.string()),
  })).max(contextLimits.findings),
  /** True when items were dropped to stay within the limits. */
  truncated: z.boolean(),
});
export type ImpactContext = z.infer<typeof impactContext>;

const summarise = ({ step, label, execution, readiness, evidenceSupport, review, freshness, integration }: TraceNode) =>
  ({ step, label, execution, readiness, evidenceSupport, review, freshness, integration });

/** Steps that list `step` among their dependencies. */
function dependantsOf(trace: ImpactTrace, step: TraceStep): TraceNode[] {
  return trace.nodes.filter((node) => node.dependsOn.includes(step));
}

function reviewedFindings(project: Project): ImpactContext['findings'] {
  return project.artifacts
    .filter((item) => item.kind === 'ux_report' && item.supersededBy === undefined && item.review?.digest === item.digest)
    .flatMap((report) => (report.data as ArtifactData<'ux_report'>).findings.map(({ id, observation, interpretation, confidence, evidenceRefs }) => ({
      id, reportId: report.id, observation, interpretation, confidence, evidenceRefs: [...evidenceRefs],
    })));
}

export function assembleContext(project: Project, trace: ImpactTrace, step: TraceStep): ImpactContext {
  const node = trace.nodes.find((item) => item.step === step)!;
  const upstream = trace.nodes.filter((item) => node.dependsOn.includes(item.step));
  const downstream = dependantsOf(trace, step);
  const near = new Set<TraceStep>([step, ...upstream.map((item) => item.step), ...downstream.map((item) => item.step)]);
  const artifacts = traceSteps.filter((item) => near.has(item))
    .flatMap((item) => trace.nodes.find((candidate) => candidate.step === item)!.artifacts
      .map(({ id, kind, revision, review, freshness }) => ({ id, kind, revision, review, freshness, step: stepOf(kind) })));
  const evidence = (project.evidence ?? []).map(({ item, phase }) => ({ id: item.id, kind: item.kind, phase }));
  const findings = reviewedFindings(project);
  const base: ImpactContext = {
    contractVersion: impactContractVersion, projectId: project.id, revision: project.revision, evaluatedAt: trace.evaluatedAt,
    focus: {
      ...summarise(node), purpose: stepDefinitions[step].purpose, because: node.because, blockers: node.blockers,
      actions: node.actions.map(({ action, role, enabled, unavailableBecause }) => ({ action, role, enabled, unavailableBecause })),
    },
    upstream: upstream.map(summarise), downstream: downstream.map(summarise),
    artifacts: artifacts.slice(0, contextLimits.artifacts),
    evidence: evidence.slice(0, contextLimits.evidence),
    findings: findings.slice(0, contextLimits.findings),
    truncated: artifacts.length > contextLimits.artifacts || evidence.length > contextLimits.evidence || findings.length > contextLimits.findings,
  };
  return fitWithinLimit(base);
}

/** Drop the least relevant items (downstream artifacts, then findings, then evidence) until it fits. */
function fitWithinLimit(context: ImpactContext): ImpactContext {
  let current = context;
  const size = () => JSON.stringify(current).length;
  while (size() > contextLimits.serializedChars) {
    const focus = current.focus.step;
    const farArtifact = current.artifacts.reduce((last, item, index) => (item.step !== focus ? index : last), -1);
    if (farArtifact >= 0) current = { ...current, truncated: true, artifacts: current.artifacts.filter((_, index) => index !== farArtifact) };
    else if (current.findings.length) current = { ...current, truncated: true, findings: current.findings.slice(0, -1) };
    else if (current.evidence.length) current = { ...current, truncated: true, evidence: current.evidence.slice(0, -1) };
    else break;
  }
  return current;
}

/** Every ID a generated answer may cite: steps, artifacts, evidence, findings and reports in this context. */
export function citableIds(context: ImpactContext): ReadonlySet<string> {
  return new Set<string>([
    ...traceSteps,
    ...context.artifacts.map(({ id }) => id),
    ...context.evidence.map(({ id }) => id),
    ...context.findings.flatMap(({ id, reportId }) => [id, reportId]),
  ]);
}
