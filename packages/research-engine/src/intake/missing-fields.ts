import {
  CRITICAL_FIELDS, ResearchContext, ResearchContextDraft, type CriticalField, type ResearchContextDraft as Draft,
} from "../schemas/context";
import type { RESEARCH_TYPES } from "../schemas/context";

type ResearchTypeName = (typeof RESEARCH_TYPES)[number];

const TYPE_SIGNALS: ReadonlyArray<readonly [ResearchTypeName, RegExp]> = [
  ["usability", /\busability\b|\busability test/i],
  ["survey", /\bsurvey|questionnaire/i],
  ["accessibility", /\baccessib|\bwcag\b|screen reader/i],
  ["analytics", /\banalytics\b|\bfunnel\b|\bcohort\b/i],
  ["diary", /\bdiary\b|experience sampling/i],
  ["discovery", /\bdiscovery\b|\bexplore how\b|contextual inquiry/i],
  ["evaluative", /\bevaluat|concept test/i],
  ["generative", /\bgenerative\b|\bideation\b/i],
];

function isPresent(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some((v) => typeof v === "string" && v.trim().length > 0);
  return true;
}

export type MissingField = CriticalField | "components";

/** Critical fields not yet present; `components` becomes critical for mixed-methods research. */
export function missingCriticalFields(draft: Partial<Draft>): MissingField[] {
  const base: MissingField[] = CRITICAL_FIELDS.filter((f) => !isPresent(draft[f]));
  const needsComponents = draft.research_type === "mixed-methods" && (draft.components?.length ?? 0) < 2;
  return needsComponents ? [...base, "components"] : base;
}

/** Every single research type whose signal appears in the text, in signal order. */
export function matchResearchTypes(text: string): ResearchTypeName[] {
  return TYPE_SIGNALS.filter(([, re]) => re.test(text)).map(([t]) => t);
}

/** Keyword classification. Returns undefined rather than guessing. */
export function classifyResearchType(text: string): ResearchTypeName | undefined {
  const hits = matchResearchTypes(text);
  if (hits.length === 0) return undefined;
  return hits.length === 1 ? hits[0] : "mixed-methods";
}

/** Once nothing is missing, the draft must also satisfy the full schema (no blank list items). */
function strictErrors(draft: Draft): string[] {
  const r = ResearchContext.safeParse(draft);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

export interface IntakeAssessment {
  readonly complete: boolean;
  readonly missing: readonly MissingField[];
  readonly errors: readonly string[];
  readonly suggested_research_type?: ResearchTypeName;
}

export function assessIntake(input: unknown): IntakeAssessment {
  const parsed = ResearchContextDraft.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    return { complete: false, missing: [], errors };
  }
  const draft = parsed.data;
  const missing = missingCriticalFields(draft);
  const fullErrors = missing.length === 0 ? strictErrors(draft) : [];
  const suggestion = draft.research_type
    ? undefined
    : classifyResearchType([draft.product, ...(draft.research_questions ?? [])].join(" "));
  return {
    complete: missing.length === 0 && fullErrors.length === 0,
    missing,
    errors: fullErrors,
    ...(suggestion ? { suggested_research_type: suggestion } : {}),
  };
}
