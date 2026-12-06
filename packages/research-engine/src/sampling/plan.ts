import { selectMethods, type SelectedMethod } from "../methods/select";
import type { ResearchContext } from "../schemas/context";
import {
  METHOD_RULES, NO_PARTICIPANTS, QUALITATIVE_METHODS, SATURATION_CRITERIA, SAMPLING_RULES, SURVEY_METHOD,
  type SamplingRule,
} from "./rules";
import { surveySampleSize, type SurveySize } from "./survey";

export { SAMPLING_RULES } from "./rules";
export { surveySampleSize } from "./survey";

export interface Segment { readonly id: string; readonly description: string; readonly from: string }
export interface Requirement {
  readonly method: string;
  readonly per_segment: number | null;
  readonly total: number;
  readonly rule: Pick<SamplingRule, "id" | "statement" | "source">;
}
export interface Ask { readonly method: string; readonly question: string }
export interface Criterion { readonly criterion: string; readonly from: string }
export interface SurveyPlan extends SurveySize {
  readonly sampling_frame: string;
  readonly non_response_risks: readonly string[];
}

export type SamplingPlan =
  | {
    readonly ok: true;
    readonly segments: readonly Segment[];
    readonly requirements: readonly Requirement[];
    readonly asks: readonly Ask[];
    readonly saturation: readonly string[];
    readonly survey?: SurveyPlan;
    readonly screener: readonly Criterion[];
    readonly limitations: readonly Criterion[];
  }
  | { readonly ok: false; readonly ask: string }
  | { readonly ok: false; readonly error: string };

interface Outcome { readonly req?: Requirement; readonly ask?: Ask; readonly size?: SurveyPlan }

const USER_RULE = { id: "user-supplied", statement: "Size supplied by the user.", source: "context.sample_sizes" };
const cite = (r: SamplingRule) => ({ id: r.id, statement: r.statement, source: r.source });

function segmentsOf(ctx: ResearchContext): Segment[] {
  return ctx.audience.map((a, i) => ({ id: `S${i + 1}`, description: a, from: `audience[${i}]` }));
}

function surveyRequirement(ctx: ResearchContext): Outcome {
  const sp = ctx.survey_parameters;
  if (!sp) {
    return { ask: { method: SURVEY_METHOD, question: "Survey sizing needs the population, confidence (0.9, 0.95 or 0.99), margin of error, sampling frame and non-response risks. Set `survey_parameters`." } };
  }
  const size = surveySampleSize(sp.population, sp.confidence, sp.margin);
  return {
    size: { ...size, sampling_frame: sp.sampling_frame, non_response_risks: sp.non_response_risks },
    req: { method: SURVEY_METHOD, per_segment: null, total: size.n, rule: cite(SAMPLING_RULES.survey) },
  };
}

function methodRequirement(m: SelectedMethod, ctx: ResearchContext, segments: number): Outcome {
  const rule = METHOD_RULES[m.id];
  if (rule?.per_segment !== undefined) {
    return { req: { method: m.id, per_segment: rule.per_segment, total: rule.per_segment * segments, rule: cite(rule) } };
  }
  const user = ctx.sample_sizes?.[m.id];
  if (user !== undefined) return { req: { method: m.id, per_segment: user, total: user * segments, rule: USER_RULE } };
  return { ask: { method: m.id, question: `No approved sampling rule for ${m.name}. How many participants per segment? Set \`sample_sizes["${m.id}"]\`.` } };
}

function screenerOf(ctx: ResearchContext): Criterion[] {
  return [
    ...ctx.audience.map((a, i) => ({ criterion: `Belongs to segment: ${a}`, from: `audience[${i}]` })),
    { criterion: `Agrees to the study's data handling: ${ctx.privacy_posture}`, from: "privacy_posture" },
  ];
}

function limitationsOf(ctx: ResearchContext): Criterion[] {
  return ctx.constraints.map((c, i) => ({ criterion: c, from: `constraints[${i}]` }));
}

/** Deterministic sampling plan (F10). Every number comes from an approved rule or the user. */
export function planSampling(ctx: ResearchContext): SamplingPlan {
  const methods = selectMethods(ctx);
  if (!methods.ok) return { ok: false, ask: methods.ask };
  const selected = new Set(methods.methods.map((m) => m.id));
  const sized = new Set(methods.methods
    .filter((m) => !NO_PARTICIPANTS.has(m.id) && m.id !== SURVEY_METHOD && !METHOD_RULES[m.id])
    .map((m) => m.id));
  const invalid = Object.keys(ctx.sample_sizes ?? {}).filter((id) => !sized.has(id));
  if (invalid.length > 0) {
    return { ok: false, error: `sample_sizes may only name selected methods without an approved rule: ${invalid.join(", ")}` };
  }
  if (ctx.survey_parameters && !selected.has(SURVEY_METHOD)) {
    return { ok: false, error: "survey_parameters is set but survey is not selected" };
  }
  const segments = segmentsOf(ctx);
  const results: Outcome[] = methods.methods.filter((m) => !NO_PARTICIPANTS.has(m.id)).map((m) =>
    m.id === SURVEY_METHOD ? surveyRequirement(ctx) : methodRequirement(m, ctx, segments.length));
  const survey = results.find((r) => r.size !== undefined)?.size;
  const saturation = methods.methods.some((m) => QUALITATIVE_METHODS.has(m.id)) ? [...SATURATION_CRITERIA] : [];
  return {
    ok: true,
    segments,
    requirements: results.flatMap((r) => (r.req ? [r.req] : [])),
    asks: results.flatMap((r) => (r.ask ? [r.ask] : [])),
    saturation,
    ...(survey ? { survey } : {}),
    screener: screenerOf(ctx),
    limitations: limitationsOf(ctx),
  };
}
