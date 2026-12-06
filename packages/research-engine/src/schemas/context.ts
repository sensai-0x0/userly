import { z } from "zod";
import { NonBlank, Slug } from "./common.ts";

export const RESEARCH_TYPES = [
  "discovery", "generative", "evaluative", "usability", "survey", "diary",
  "analytics", "accessibility", "mixed-methods",
] as const;
export const ResearchType = z.enum(RESEARCH_TYPES);
export const SINGLE_TYPES = RESEARCH_TYPES.filter((t) => t !== "mixed-methods");
export const SingleResearchType = z.enum(RESEARCH_TYPES).exclude(["mixed-methods"]);

/** Decision-critical fields, in the order intake asks for them (docs/RESEARCH-METHODOLOGY.md). */
export const CRITICAL_FIELDS = [
  "project", "product", "decision", "research_questions", "audience",
  "research_type", "constraints", "privacy_posture",
] as const;
export type CriticalField = (typeof CRITICAL_FIELDS)[number];

const NonEmptyList = z.array(NonBlank).min(1);

export const SUPPORTED_CONFIDENCE = [0.9, 0.95, 0.99] as const;
export const SurveyParameters = z.strictObject({
  population: z.number().int().positive(),
  confidence: z.union([z.literal(0.9), z.literal(0.95), z.literal(0.99)]),
  margin: z.number().gt(0).lt(0.5),
  /** How the population is reached; always from the user, never assumed. */
  sampling_frame: NonBlank,
  /** Known risks to response; always from the user, never assumed. */
  non_response_risks: z.array(NonBlank).min(1),
});

const shape = {
  project: Slug,
  product: NonBlank,
  decision: NonBlank,
  research_questions: NonEmptyList,
  audience: NonEmptyList,
  research_type: ResearchType,
  constraints: NonEmptyList,
  privacy_posture: NonBlank,
  industry: NonBlank.optional(),
  technology: z.array(NonBlank).optional(),
  success_metrics: z.array(NonBlank).optional(),
  existing_evidence: z.array(NonBlank).optional(),
  hypotheses: z.array(NonBlank).optional(),
  /** User answers for methods with no approved sampling rule: method id → participants per segment. */
  sample_sizes: z.record(z.string().regex(/^[a-z0-9-]+$/), z.number().int().positive()).optional(),
  /** Survey sizing inputs; always from the user, never assumed (Cochran). */
  survey_parameters: SurveyParameters.optional(),
  /** Mixed-methods only: the single research types to combine (at least two, no repeats). */
  components: z.array(SingleResearchType).min(2).optional(),
};

export const ResearchContext = z.strictObject(shape).superRefine((ctx, issues) => {
  if (ctx.components && ctx.research_type !== "mixed-methods") {
    issues.addIssue({ code: "custom", path: ["components"], message: "components are only for mixed-methods research" });
  }
  if (ctx.components && new Set(ctx.components).size !== ctx.components.length) {
    issues.addIssue({ code: "custom", path: ["components"], message: "components must not repeat" });
  }
});
export type ResearchContext = z.infer<typeof ResearchContext>;

/** Intake draft: any subset; blank values allowed so intake can report them as missing. */
export const ResearchContextDraft = z.strictObject({
  project: Slug.optional(),
  product: z.string().optional(),
  decision: z.string().optional(),
  research_questions: z.array(z.string()).optional(),
  audience: z.array(z.string()).optional(),
  research_type: ResearchType.optional(),
  constraints: z.array(z.string()).optional(),
  privacy_posture: z.string().optional(),
  industry: z.string().optional(),
  technology: z.array(z.string()).optional(),
  success_metrics: z.array(z.string()).optional(),
  existing_evidence: z.array(z.string()).optional(),
  hypotheses: z.array(z.string()).optional(),
  components: z.array(ResearchType).optional(),
  sample_sizes: z.record(z.string(), z.number()).optional(),
  survey_parameters: z.object({
    population: z.number().optional(),
    confidence: z.number().optional(),
    margin: z.number().optional(),
    sampling_frame: z.string().optional(),
    non_response_risks: z.array(z.string()).optional(),
  }).optional(),
});
export type ResearchContextDraft = z.infer<typeof ResearchContextDraft>;
