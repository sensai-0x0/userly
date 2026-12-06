// Artifact payload contracts. Each kind is the data an author writes for one workflow transition.
import { z } from 'zod';
import { missingCriticalFields } from '../../packages/research-engine/src/intake/missing-fields.ts';
import { ResearchContext } from '../../packages/research-engine/src/schemas/context.ts';
import { EvidenceId } from '../../packages/research-engine/src/schemas/evidence.ts';

export const identifier = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);
export const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const text = z.string().trim().min(1).max(1200);
export const label = z.string().trim().min(1).max(180);
const count = z.number().int().min(0).max(1_000_000);
const sha = z.string().regex(/^[a-f0-9]{40}$/);
export const items = z.array(text).min(1).max(25);
const references = z.array(identifier).min(1).max(100);
const evidenceReference = z.union([EvidenceId, identifier]);
const https = z.url({ protocol: /^https$/ }).max(1000);
const deploymentEnvironment = z.enum(['local', 'test', 'staging', 'production']);
const path = z.string().regex(/^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[a-zA-Z0-9_./@+ -]{1,240}$/);
export const checkpoint = z.strictObject({ artifactId: identifier, digest, rationale: text });
const metric = z.strictObject({
  name: label, measure: label, baseline: z.number().finite().nullable(),
  threshold: z.number().finite().nullable(), direction: z.enum(['at_least', 'at_most']),
});
const finding = z.strictObject({
  id: identifier, observation: text, interpretation: text, confidence: z.enum(['low', 'medium', 'high']),
});
const evidence = {
  protocolId: identifier, sourceRef: evidenceReference, total: count, valid: count,
  consentRefs: z.array(identifier).max(100), limitations: items,
  findings: z.array(finding).max(25),
};
const trace = z.strictObject({ contextId: identifier, paths: z.array(path).min(1).max(25) });
const verification = z.array(z.strictObject({
  check: label, outcome: z.enum(['pass', 'fail', 'not_run']), evidenceRef: evidenceReference,
})).min(1).max(25);

export const researchIntentInput = z.strictObject({ problem: text, journey: label, context: ResearchContext })
  .superRefine(({ context }, issues) => {
    for (const field of missingCriticalFields(context)) {
      issues.addIssue({ code: 'custom', path: ['context', field], message: 'Required for completed research intake' });
    }
  });
const legacyResearchIntent = z.strictObject({
  problem: text, decision: text, audience: items, journey: label, questions: items, constraints: z.array(text).max(25),
});

export const artifactContracts = {
  research_intent: z.union([researchIntentInput, legacyResearchIntent]),
  snapshot: z.strictObject({
    repository: z.string().regex(/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9][a-z0-9_.-]{0,99}$/),
    commit: sha, journey: label, objective: text.nullable(), scopeRef: identifier,
    coverage: z.enum(['partial', 'reviewed']), gaps: z.array(text).max(25),
  }),
  survey_instrument: z.strictObject({
    studyId: identifier, decision: text, segments: items, questions: z.array(z.strictObject({
      id: identifier, wording: text, objective: label, response: z.enum(['open', 'single_choice', 'multiple_choice', 'scale']),
      options: z.array(label).max(15),
    })).min(1).max(30),
    sampling: z.strictObject({ method: label, planned: count.nullable(), limitations: items }),
    consentPolicyRef: identifier, retentionUntil: z.iso.datetime(),
  }),
  survey_readout: z.strictObject({ ...evidence, studyId: identifier, missing: count }),
  pmf_experiment: z.strictObject({
    hypothesis: text, alternatives: items, measure: metric, method: text,
    evidenceStrategy: text, decisionIfUnsupported: text,
  }),
  pmf_readout: z.strictObject({
    hypothesisId: identifier, observed: z.number().finite().nullable(), denominator: count,
    surveyReadoutId: identifier, limitations: items, interpretation: text,
  }),
  design_brief: z.strictObject({
    decision: text, journey: label, needs: items, alternatives: items, accessibility: items,
    requirementIds: references, evidenceGaps: z.array(text).max(25),
  }),
  prototype: z.strictObject({
    briefId: identifier, ref: https, revision: label, taskFlows: items, resolvedRequirements: references, limitations: items,
  }),
  development_handoff: z.strictObject({
    prototypeId: identifier, affectedCode: trace, acceptance: items, dependencies: z.array(identifier).max(25),
    risks: items, retest: text,
  }),
  build_receipt: z.strictObject({
    handoffId: identifier, commit: sha, environment: z.enum(['local', 'test', 'staging']),
    changedPaths: z.array(path).min(1).max(25), verification,
  }),
  usability_protocol: z.strictObject({
    buildId: identifier, decision: text, hypothesis: text, journey: label, tasks: items,
    successCriteria: items, consentPolicyRef: identifier, retentionUntil: z.iso.datetime(), accessibilityPlan: items,
  }),
  usability_readout: z.strictObject({
    ...evidence, buildId: identifier, completed: count,
    automatedAccessibility: z.enum(['pass', 'fail', 'not_run']), manualCoverage: z.array(text).max(25),
  }),
  ux_report: z.strictObject({
    decision: text, findings: z.array(z.strictObject({
      ...finding.shape, evidenceRefs: z.array(evidenceReference).min(1).max(100),
    })).min(1).max(25), limitations: items, recommendations: items,
  }),
  followup_draft: z.strictObject({
    reportId: identifier, action: text, affectedCode: trace, acceptance: items, retest: text,
  }),
  deployment_plan: z.strictObject({
    buildId: identifier, handoffId: identifier, environment: deploymentEnvironment,
    readinessChecks: items, rollback: text,
  }),
  deployment_receipt: z.strictObject({
    planId: identifier, commit: sha, environment: deploymentEnvironment, url: https,
    observedAt: z.iso.datetime(), verification,
  }),
  live_plan: z.strictObject({
    reportId: identifier, purpose: text, eventNames: references, allowedProperties: z.array(identifier).max(25),
    retentionDays: z.number().int().min(1).max(365), baseline: text.nullable(), replay: z.literal(false),
  }),
} as const;

export type ArtifactKind = keyof typeof artifactContracts;
export type ArtifactData<K extends ArtifactKind> = z.infer<(typeof artifactContracts)[K]>;

export const artifactKinds = Object.keys(artifactContracts) as ArtifactKind[];
export const artifactKind = z.enum(artifactKinds as [ArtifactKind, ...ArtifactKind[]]);
