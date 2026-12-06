import { matchResearchTypes } from "../intake/missing-fields";
import { SINGLE_TYPES, type ResearchContext } from "../schemas/context";
import {
  AI_EXPERIENCE_METHODS, BASELINE_ARTIFACTS, METHOD_CATALOGUE, type MethodSpec, type SingleType,
} from "./catalogue";
import { CONDITIONAL_TRIGGERS, isNegatableField, scannedFields, statesNeed } from "./triggers";

export { BASELINE_ARTIFACTS, METHOD_CATALOGUE } from "./catalogue";

export interface SelectedMethod extends MethodSpec {
  readonly rationale: string;
  readonly triggered_by: string;
}
export interface ConditionalArtifact { readonly artifact: string; readonly need: string; readonly triggered_by: string }
export interface SuggestedComponent { readonly type: SingleType; readonly from: string }

export type MethodPlan =
  | {
    readonly ok: true;
    readonly research_type: ResearchContext["research_type"];
    readonly components: readonly SingleType[];
    readonly methods: readonly SelectedMethod[];
    readonly artifacts: readonly string[];
    readonly conditional_artifacts: readonly ConditionalArtifact[];
  }
  | { readonly ok: false; readonly ask: string; readonly suggested_components: readonly SuggestedComponent[] };

interface Part { readonly type: SingleType; readonly trigger: string }

const isSingle = (t: string): t is SingleType => (SINGLE_TYPES as readonly string[]).includes(t);

function parts(ctx: ResearchContext): Part[] | undefined {
  if (ctx.research_type !== "mixed-methods") return [{ type: ctx.research_type, trigger: `research_type=${ctx.research_type}` }];
  if (!ctx.components) return undefined;
  return SINGLE_TYPES.filter((t) => ctx.components?.includes(t))
    .map((t) => ({ type: t, trigger: `components[${ctx.components?.indexOf(t)}]=${t}` }));
}

function suggestions(ctx: ResearchContext): SuggestedComponent[] {
  const all = ctx.research_questions.flatMap((q, i) =>
    matchResearchTypes(q).filter(isSingle).map((type) => ({ type, from: `research_questions[${i}]` })));
  return all.filter((s, i) => all.findIndex((x) => x.type === s.type) === i);
}

const methodsFor = (ps: readonly Part[], ctx: ResearchContext): SelectedMethod[] =>
  ps.flatMap(({ type, trigger }) => METHOD_CATALOGUE[type].map((m) => ({
    ...m, rationale: `${m.name} to ${m.purpose}, informing: ${ctx.decision}`, triggered_by: trigger,
  })));

/** Artifacts whose need the context states, with the first field that stated it. */
function statedNeeds(ctx: ResearchContext): ConditionalArtifact[] {
  const fields = scannedFields(ctx);
  return CONDITIONAL_TRIGGERS.flatMap((trigger) => {
    const hit = fields.find(([path, text]) => statesNeed(text, trigger, isNegatableField(path)));
    return hit ? [{ artifact: trigger.artifact, need: trigger.need, triggered_by: hit[0] }] : [];
  });
}

/** AI-experience methods, when an AI need is stated. */
function aiMethods(needs: readonly ConditionalArtifact[], ctx: ResearchContext): SelectedMethod[] {
  const ai = needs.find((n) => n.artifact === "ai-trust-assessment.md");
  return ai ? AI_EXPERIENCE_METHODS.map((m) => ({
    ...m, rationale: `${m.name} to ${m.purpose}, informing: ${ctx.decision}`, triggered_by: ai.triggered_by,
  })) : [];
}

/** Stated needs, then non-baseline instruments of selected methods; first trigger wins. */
function conditionalArtifacts(byNeed: readonly ConditionalArtifact[], methods: readonly SelectedMethod[]): ConditionalArtifact[] {
  const baseline = new Set<string>(BASELINE_ARTIFACTS);
  const byMethod = methods.flatMap((m) => m.instruments.filter((i) => !baseline.has(i))
    .map((artifact) => ({ artifact, need: `instrument for ${m.name}`, triggered_by: `method=${m.id}` })));
  const all = [...byNeed, ...byMethod];
  return all.filter((a, i) => all.findIndex((x) => x.artifact === a.artifact) === i);
}

/** Deterministic method selection (F09). Never guesses: mixed-methods without components asks. */
export function selectMethods(ctx: ResearchContext): MethodPlan {
  const ps = parts(ctx);
  if (!ps) {
    return {
      ok: false,
      ask: "Mixed-methods research: which research types should be combined? Set `components` in context.json (at least two).",
      suggested_components: suggestions(ctx),
    };
  }
  const needs = statedNeeds(ctx);
  const methods = [...methodsFor(ps, ctx), ...aiMethods(needs, ctx)];
  return {
    ok: true,
    research_type: ctx.research_type,
    components: ps.map((p) => p.type),
    methods,
    artifacts: [...BASELINE_ARTIFACTS],
    conditional_artifacts: conditionalArtifacts(needs, methods),
  };
}
