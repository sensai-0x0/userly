/**
 * Sampling rules approved by the human on 2026-12-05 (docs/RESEARCH-METHODOLOGY.md § Sampling).
 * Every number in a sampling plan comes from one of these rules or from the user.
 */
export interface SamplingRule {
  readonly id: string;
  readonly statement: string;
  readonly source: string;
  readonly per_segment?: number;
}

export const SAMPLING_RULES = {
  usability: {
    id: "usability-5-per-segment",
    statement: "About five participants per distinct user segment per round of moderated usability testing.",
    source: "Nielsen & Landauer (1993), A mathematical model of the finding of usability problems",
    per_segment: 5,
  },
  interviews: {
    id: "interviews-12-then-saturation",
    statement: "Start with twelve interviews per homogeneous segment; continue until saturation.",
    source: "Guest, Bunce & Johnson (2006), How many interviews are enough?",
    per_segment: 12,
  },
  survey: {
    id: "cochran-margin-of-error",
    statement: "n0 = z²·p(1−p)/e² with p = 0.5 (most conservative), then the finite-population correction n = n0 / (1 + (n0 − 1)/N), rounded up.",
    source: "Cochran (1977), Sampling Techniques",
  },
} as const satisfies Record<string, SamplingRule>;

/** Method id → rule. Methods absent here and absent from NO_PARTICIPANTS need a user-supplied size. */
export const METHOD_RULES: Readonly<Record<string, SamplingRule>> = {
  "moderated-usability-test": SAMPLING_RULES.usability,
  "stakeholder-interviews": SAMPLING_RULES.interviews,
  "contextual-inquiry": SAMPLING_RULES.interviews,
  "generative-interviews": SAMPLING_RULES.interviews,
  "moderated-interviews": SAMPLING_RULES.interviews,
  "concept-testing": SAMPLING_RULES.interviews,
};

/** Methods whose stopping rule is thematic saturation, not a fixed count. */
export const QUALITATIVE_METHODS = new Set([
  "assistive-technology-testing", "card-sorting", "co-design", "concept-testing", "contextual-inquiry",
  "diary-study", "error-recovery-testing", "experience-sampling", "generative-interviews",
  "moderated-interviews", "moderated-usability-test", "stakeholder-interviews", "transparency-testing",
  "trust-calibration-testing", "unmoderated-usability-test",
]);

/** Methods that recruit no participants. */
export const NO_PARTICIPANTS = new Set([
  "journey-mapping", "heuristic-review", "segmentation", "funnel-analysis", "cohort-analysis", "wcag-review",
]);

export const SURVEY_METHOD = "survey";

/** Qualitative stopping criteria. No numbers: none was approved beyond the starting sizes. */
export const SATURATION_CRITERIA = [
  "Stop when further sessions add no new codes to the codebook.",
  "Record the session at which saturation was judged and who judged it.",
  "Judge saturation separately for each segment.",
] as const;

export const Z_SCORES: Readonly<Record<0.9 | 0.95 | 0.99, number>> = { 0.9: 1.645, 0.95: 1.96, 0.99: 2.576 };
