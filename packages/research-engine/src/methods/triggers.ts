import type { ResearchContext } from "../schemas/context";

export interface Trigger {
  readonly artifact: string;
  readonly need: string;
  readonly pattern: RegExp;
  /** Safety needs (ethics, consent, accessibility) are never suppressed by negation: a false positive costs a document, a false negative costs a safeguard. */
  readonly safety: boolean;
}

const AI = /\b(LLMs?|AI|machine[- ]learning|generative (AI|models?)|model[- ]generated|copilots?|chatbots?|(AI|virtual) assistants?|AI agents?)\b/i;
const ACCESSIBILITY = /\b(accessibility|a11y|WCAG|screen[- ]readers?|assistive)\b/i;
const DIARY = /\b(diary|experience sampling|over (several|multiple) (days|weeks)|longitudinal)\b/i;
const ANALYTICS = /\b(analytics|funnel|cohort analysis|telemetry events?|instrumentation)\b/i;
const REGULATED = /\b(clinical|HIPAA|medical devices?|regulated research|health ?care|pharma\w*|patients?\s+(?:with|managing|records?|data|safety))\b/i;

/** Conditional artifacts, added only when the context states a matching need. */
export const CONDITIONAL_TRIGGERS: readonly Trigger[] = [
  { artifact: "ai-trust-assessment.md", need: "AI or LLM experience", pattern: AI, safety: false },
  { artifact: "accessibility-audit.md", need: "accessibility requirement", pattern: ACCESSIBILITY, safety: true },
  { artifact: "diary-protocol.md", need: "behaviour over time", pattern: DIARY, safety: false },
  { artifact: "analytics-instrumentation-plan.md", need: "product analytics", pattern: ANALYTICS, safety: false },
  { artifact: "regulated-research-protocol.md", need: "regulated or clinical research", pattern: REGULATED, safety: true },
];

/** A negator governs a term only when it directly precedes it (≤2 words) or the term is declared out of scope. */
const NEGATOR_BEFORE = /\b(?:no|without|excluding|exclude[sd]?)\s+(?:[\w-]+\s+){0,2}$/i;
const SCOPED_OUT_AFTER = /^\s*(?:[\w-]+\s+){0,2}(?:is|are)\s+(?:out of scope|not in scope|excluded)\b/i;

/** Every free-text context field, with its path for traceability. */
export function scannedFields(ctx: ResearchContext): Array<readonly [string, string]> {
  const list = (name: string, xs: readonly string[] | undefined) =>
    (xs ?? []).map((x, i) => [`${name}[${i}]`, x] as const);
  const one = (name: string, x: string | undefined) => (x === undefined ? [] : [[name, x] as const]);
  return [
    ...one("product", ctx.product), ...one("decision", ctx.decision), ...one("industry", ctx.industry),
    ...list("research_questions", ctx.research_questions), ...list("audience", ctx.audience),
    ...list("constraints", ctx.constraints), ...list("technology", ctx.technology),
    ...list("hypotheses", ctx.hypotheses), ...list("success_metrics", ctx.success_metrics),
    ...list("existing_evidence", ctx.existing_evidence),
  ];
}

function governedByNegation(text: string, index: number, length: number): boolean {
  return NEGATOR_BEFORE.test(text.slice(0, index)) || SCOPED_OUT_AFTER.test(text.slice(index + length));
}

/** Absences are stated in constraints; elsewhere ("trust results without understanding the AI") negation is the research topic. */
export const isNegatableField = (path: string): boolean => path.startsWith("constraints[");

/**
 * True when the text states the trigger's need. In negatable fields a match governed by a negator does
 * not count; safety needs and non-negatable fields count every match.
 */
export function statesNeed(text: string, trigger: Pick<Trigger, "pattern" | "safety">, negatable = true): boolean {
  const global = new RegExp(trigger.pattern.source, `${trigger.pattern.flags.replace("g", "")}g`);
  return [...text.matchAll(global)].some((m) =>
    trigger.safety || !negatable || !governedByNegation(text, m.index ?? 0, m[0].length));
}
