import { describe, expect, test } from "bun:test";
import { selectMethods } from "../../src/methods/select";
import { assessIntake } from "../../src/intake/missing-fields";
import { ResearchContext, type ResearchContext as Ctx } from "../../src/schemas/context";

const base: Ctx = {
  project: "p", product: "A checkout flow", decision: "d", research_questions: ["Where do users stall?"],
  audience: ["shoppers"], research_type: "usability", constraints: ["c"], privacy_posture: "pp",
};
const conditional = (over: Partial<Ctx>) => {
  const plan = selectMethods({ ...base, ...over } as Ctx);
  return plan.ok ? plan.conditional_artifacts.map((a) => a.artifact) : ["<ask>"];
};

describe("M1: every instrument of a selected method is produced", () => {
  test.each([
    ["accessibility", "accessibility-audit.md"],
    ["diary", "diary-protocol.md"],
    ["analytics", "analytics-instrumentation-plan.md"],
  ] as const)("%s → %s", (type, artifact) => {
    const plan = selectMethods({ ...base, research_type: type, research_questions: ["Can keyboard-only users finish?"] });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const produced = new Set([...plan.artifacts, ...plan.conditional_artifacts.map((a) => a.artifact)]);
    plan.methods.flatMap((m) => m.instruments).forEach((i) => expect(produced.has(i)).toBe(true));
    expect(plan.conditional_artifacts.find((a) => a.artifact === artifact)?.triggered_by).toMatch(/^method=/);
  });
});

describe("M2: negations and ordinary words do not trigger", () => {
  test.each([
    [{ constraints: ["No access to analytics data"] }],
    [{ constraints: ["No AI features in scope"] }],
    [{ product: "Make billing data accessible via the API" }],
    [{ research_questions: ["Are users patient while sync completes?"] }],
    [{ research_questions: ["Is a cohort of beta testers enough?"] }],
    [{ research_type: "generative" as const, research_questions: ["What do generative interviews reveal?"] }],
  ])("%j", (over) => expect(conditional(over)).toEqual([]));
});

describe("M3: real needs in any free-text field trigger", () => {
  test.each([
    // F09 re-review N1: "not" no longer suppresses a clause; this hypothesis is about an ML experience.
    [{ hypotheses: ["Users do not care whether a machine learning model is used"] }, "ai-trust-assessment.md"],
    [{ audience: ["Patients managing diabetes"] }, "regulated-research-protocol.md"],
    [{ industry: "Healthcare" }, "regulated-research-protocol.md"],
    [{ success_metrics: ["Funnel conversion up"] }, "analytics-instrumentation-plan.md"],
    [{ research_questions: ["Do users trust the copilot's suggestions?"] }, "ai-trust-assessment.md"],
    [{ existing_evidence: ["Screen reader users reported issues"] }, "accessibility-audit.md"],
  ])("%j → %s", (over, artifact) => expect(conditional(over)).toContain(artifact));
});

describe("M4: mixed-methods uses explicit components", () => {
  test("components field is accepted and must name two or more single types", () => {
    expect(ResearchContext.safeParse({ ...base, research_type: "mixed-methods", components: ["survey", "usability"] }).success).toBe(true);
    expect(ResearchContext.safeParse({ ...base, research_type: "mixed-methods", components: ["survey"] }).success).toBe(false);
    expect(ResearchContext.safeParse({ ...base, research_type: "mixed-methods", components: ["survey", "mixed-methods"] }).success).toBe(false);
  });
  test("explicit components are used, in catalogue order, with traceable triggers", () => {
    const plan = selectMethods({ ...base, research_type: "mixed-methods", components: ["usability", "survey"] });
    expect(plan.ok && plan.components).toEqual(["usability", "survey"]);
    expect(plan.ok && plan.methods[0]?.triggered_by).toBe("components[0]=usability");
  });
  test("without components, keyword matches are only a suggestion, with question indices", () => {
    const plan = selectMethods({ ...base, research_type: "mixed-methods",
      research_questions: ["Combine a survey with a usability test?"] });
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.suggested_components).toEqual([
      { type: "usability", from: "research_questions[0]" }, { type: "survey", from: "research_questions[0]" },
    ]);
    expect(!plan.ok && plan.ask).toMatch(/components/);
  });
  test("intake treats components as critical for mixed-methods", () => {
    const a = assessIntake({ ...base, research_type: "mixed-methods" });
    expect(a.complete).toBe(false);
    expect(a.missing).toContain("components");
  });
  test("components on a single-type study is rejected", () => {
    expect(ResearchContext.safeParse({ ...base, components: ["survey", "usability"] }).success).toBe(false);
  });
});
