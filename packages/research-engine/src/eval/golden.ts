import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { appendFeedback, readFeedback } from "../feedback/capture";
import { assessIntake } from "../intake/missing-fields";
import { selectMethods } from "../methods/select";
import { planSampling } from "../sampling/plan";
import { ResearchContext } from "../schemas/context";
import { checkReview, recordReview } from "../review/guard";
import { resume, writeCheckpoint } from "../state/checkpoint";
import type { Clock } from "../util/clock";
import { validateProject } from "../validate/project";
import { GOLDEN_FILES, readJsonFile } from "./workspace";

export interface StepResult { readonly step: string; readonly ok: boolean; readonly detail?: string }

const AUTHOR = "research-author";
const REVIEWER = "independent-reviewer";

function attempt(step: string, fn: () => boolean | string): StepResult {
  try {
    const r = fn();
    return r === true ? { step, ok: true } : { step, ok: false, detail: r === false ? "check failed" : r };
  } catch (e) {
    return { step, ok: false, detail: (e as Error).message };
  }
}

const review = (reviewer: string, clock: Clock) => ({
  artifact: "brief.md", author: AUTHOR, reviewer, verdict: "approve", findings: [],
  reviewed_at: clock().toISOString(),
});

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** F09: the deterministic method plan matches the fixture's expected-methods.json. */
function methodSelectionMatches(work: string): true | string {
  const expected = readJsonFile<{ methods: string[]; conditional_artifacts: string[] }>(join(work, "expected-methods.json"));
  const plan = selectMethods(ResearchContext.parse(readJsonFile(join(work, "context.json"))));
  if (!plan.ok) return plan.ask;
  const methods = plan.methods.map((m) => m.id);
  const conditional = plan.conditional_artifacts.map((a) => a.artifact);
  return (sameList(methods, expected.methods) && sameList(conditional, expected.conditional_artifacts))
    || `got methods=${methods.join(",")} conditional=${conditional.join(",")}`;
}

/** F10: the sampling plan matches the fixture's expected-sampling.json. */
export function samplingMatches(work: string): true | string {
  const expected = readJsonFile<unknown>(join(work, "expected-sampling.json"));
  const plan = planSampling(ResearchContext.parse(readJsonFile(join(work, "context.json"))));
  if (!plan.ok) return "error" in plan ? plan.error : plan.ask;
  const got = JSON.stringify({
    segments: plan.segments.map((s) => [s.id, s.from]),
    requirements: plan.requirements.map((r) => [r.method, r.per_segment, r.total]),
    asks: plan.asks.map((a) => a.method),
    saturation: plan.saturation,
    screener: plan.screener.map((c) => [c.criterion, c.from]),
    limitations: plan.limitations.map((c) => [c.criterion, c.from]),
    survey: plan.survey ?? null,
  });
  return got === JSON.stringify(expected) || `got ${got}`;
}

/** Runs the M0 vertical slice against a workspace copy of a golden fixture. */
export function runGoldenSteps(work: string, clock: Clock): StepResult[] {
  const project = String(readJsonFile<{ project?: unknown }>(join(work, "context.json")).project);
  return [
    attempt("intake", () => {
      const a = assessIntake(readJsonFile(join(work, "context.json")));
      return a.complete || `missing: ${[...a.missing, ...a.errors].join(", ")}`;
    }),
    attempt("method-selection", () => methodSelectionMatches(work)),
    attempt("sampling", () => samplingMatches(work)),
    attempt("validate", () => {
      const r = validateProject(work);
      return r.ok || r.issues.filter((i) => i.severity === "error").map((i) => i.code).join(", ");
    }),
    attempt("independent-review", () => {
      const r = recordReview(work, review(REVIEWER, clock));
      return r.ok || r.issues.map((i) => i.code).join(", ");
    }),
    attempt("self-review-rejected", () =>
      checkReview(work, review(AUTHOR, clock)).some((i) => i.code === "SELF_REVIEW")),
    attempt("namespaced-self-review-rejected", () =>
      checkReview(work, review(`sensai-uiux:${AUTHOR}@sonnet`, clock)).some((i) => i.code === "SELF_REVIEW")),
    attempt("feedback", () => {
      appendFeedback(join(work, "feedback.jsonl"), {
        loop: "fast", kind: "outcome", scope: `project:${project}`, summary: "M0 slice completed",
        provenance: { actor: "agent:supervisor", evidence: ["test:eval-golden"] },
      }, clock);
      return readFeedback(join(work, "feedback.jsonl")).length === 1;
    }),
    attempt("checkpoint-resume", () => {
      writeCheckpoint(work, "reviewed", [...GOLDEN_FILES, "reviews.jsonl", "feedback.jsonl"], clock);
      const r = resume(work);
      return r.status === "ok" || r.status;
    }),
    attempt("stale-detected", () => {
      writeFileSync(join(work, "brief.md"), `${readFileSync(join(work, "brief.md"), "utf8")}\n`);
      return resume(work).status === "stale";
    }),
  ];
}
