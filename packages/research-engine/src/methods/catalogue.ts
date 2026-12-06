import type { RESEARCH_TYPES } from "../schemas/context";

export type ResearchTypeName = (typeof RESEARCH_TYPES)[number];
export type SingleType = Exclude<ResearchTypeName, "mixed-methods">;

export interface MethodSpec {
  readonly id: string;
  readonly name: string;
  readonly purpose: string;
  readonly instruments: readonly string[];
}

const method = (id: string, name: string, purpose: string, ...instruments: string[]): MethodSpec =>
  ({ id, name, purpose, instruments });

/** docs/RESEARCH-METHODOLOGY.md § Method selection, as data. Order is the recommended order. */
export const METHOD_CATALOGUE: Readonly<Record<SingleType, readonly MethodSpec[]>> = {
  discovery: [
    method("stakeholder-interviews", "Stakeholder interviews", "frame the decision and constraints", "03-interview-guide.md"),
    method("contextual-inquiry", "Contextual inquiry", "observe current work in context", "03-interview-guide.md"),
    method("journey-mapping", "Journey mapping", "synthesise end-to-end experience", "06-analysis-plan.md"),
  ],
  generative: [
    method("generative-interviews", "Generative interviews", "uncover needs and mental models", "03-interview-guide.md"),
    method("co-design", "Co-design workshop", "generate options with users", "03-interview-guide.md"),
  ],
  evaluative: [
    method("concept-testing", "Concept testing", "test a concept against the decision", "05-usability-test-script.md"),
    method("moderated-interviews", "Moderated interviews", "probe reactions and reasons", "03-interview-guide.md"),
    method("card-sorting", "Card sorting", "test information structure", "05-usability-test-script.md"),
  ],
  usability: [
    method("moderated-usability-test", "Moderated usability testing", "observe task success and friction", "05-usability-test-script.md"),
    method("unmoderated-usability-test", "Unmoderated usability testing", "measure task success at larger scale", "05-usability-test-script.md"),
    method("heuristic-review", "Heuristic review", "find known usability problems before sessions", "06-analysis-plan.md"),
  ],
  survey: [
    method("survey", "Survey", "measure attitudes at scale", "04-survey-instrument.md"),
    method("segmentation", "Segmentation analysis", "compare groups", "06-analysis-plan.md"),
  ],
  diary: [
    method("diary-study", "Diary study", "capture behaviour over time", "diary-protocol.md"),
    method("experience-sampling", "Experience sampling", "capture in-the-moment experience", "diary-protocol.md"),
  ],
  analytics: [
    method("funnel-analysis", "Funnel analysis", "locate drop-off", "analytics-instrumentation-plan.md"),
    method("cohort-analysis", "Cohort analysis", "compare behaviour over time", "analytics-instrumentation-plan.md"),
  ],
  accessibility: [
    method("wcag-review", "WCAG review", "check conformance", "accessibility-audit.md"),
    method("assistive-technology-testing", "Assistive-technology testing", "test with screen readers and other AT", "accessibility-audit.md"),
  ],
};

/** Added when the context states an AI or LLM experience need (methodology row "Evaluate AI experiences"). */
export const AI_EXPERIENCE_METHODS: readonly MethodSpec[] = [
  method("trust-calibration-testing", "Trust calibration testing", "check users rely on AI output as much as it deserves", "ai-trust-assessment.md"),
  method("transparency-testing", "Transparency testing", "check users understand what the AI did and why", "ai-trust-assessment.md"),
  method("error-recovery-testing", "Error-recovery testing", "check users notice and recover from AI mistakes", "ai-trust-assessment.md"),
];

/** The fixed baseline set (plans/auto-uiux.md). Always produced. */
export const BASELINE_ARTIFACTS = [
  "00-research-brief.md", "01-research-plan.md", "02-participant-screener.md", "03-interview-guide.md",
  "04-survey-instrument.md", "05-usability-test-script.md", "06-analysis-plan.md", "07-findings-report.md",
  "08-insight-register.md", "09-recommendations-and-roadmap.md", "10-research-ops-log.md",
  "11-eval-report.md", "12-improvement-backlog.md",
] as const;
