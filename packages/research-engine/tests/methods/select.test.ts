import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { selectMethods, BASELINE_ARTIFACTS, METHOD_CATALOGUE } from "../../src/methods/select";
import { RESEARCH_TYPES, type ResearchContext } from "../../src/schemas/context";

const base: ResearchContext = {
  project: "p", product: "A checkout flow", decision: "d", research_questions: ["Where do users stall?"],
  audience: ["shoppers"], research_type: "usability", constraints: ["c"], privacy_posture: "pp",
};

describe("catalogue", () => {
  test.each(RESEARCH_TYPES.filter((t) => t !== "mixed-methods"))("%s maps to at least one method", (t) => {
    expect(METHOD_CATALOGUE[t].length).toBeGreaterThan(0);
  });
});

describe("selectMethods", () => {
  test("always includes the fixed baseline artifacts", () => {
    const plan = selectMethods(base);
    expect(plan.ok && plan.artifacts.slice(0, BASELINE_ARTIFACTS.length)).toEqual([...BASELINE_ARTIFACTS]);
  });
  test("usability selects usability testing with a rationale tied to the context", () => {
    const plan = selectMethods(base);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.methods.map((m) => m.id)).toContain("moderated-usability-test");
    expect(plan.methods.every((m) => m.rationale.length > 0 && m.triggered_by.length > 0)).toBe(true);
  });
  test("adds no conditional artifacts without a matching need", () => {
    const plan = selectMethods(base);
    expect(plan.ok && plan.conditional_artifacts).toEqual([]);
  });
  test("an AI need adds the AI-trust assessment, citing what triggered it", () => {
    const plan = selectMethods({ ...base, research_questions: ["Do users trust the LLM summary?"] });
    expect(plan.ok && plan.conditional_artifacts.map((a) => a.artifact)).toEqual(["ai-trust-assessment.md"]);
    expect(plan.ok && plan.conditional_artifacts[0]?.triggered_by).toContain("research_questions[0]");
  });
  test("an accessibility need adds the accessibility audit", () => {
    const plan = selectMethods({ ...base, constraints: ["Must meet WCAG 2.2 AA"] });
    expect(plan.ok && plan.conditional_artifacts.map((a) => a.artifact)).toContain("accessibility-audit.md");
  });
  test("mixed-methods combines its explicit components", () => {
    const plan = selectMethods({ ...base, research_type: "mixed-methods", components: ["survey", "usability"] });
    expect(plan.ok).toBe(true);
    expect(plan.ok && plan.components).toEqual(["usability", "survey"]);
  });
  test("mixed-methods with fewer than two classifiable parts asks instead of guessing", () => {
    const plan = selectMethods({ ...base, research_type: "mixed-methods" });
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.ask).toMatch(/components/i);
  });
  test("is deterministic", () => {
    expect(selectMethods(base)).toEqual(selectMethods(base));
  });
});

describe("golden fixtures", () => {
  test.each(["sentinel-cyber", "butler"])("%s matches expected-methods.json", (name) => {
    const dir = join(import.meta.dir, "../../fixtures", name);
    const ctx = JSON.parse(readFileSync(join(dir, "context.json"), "utf8"));
    const expected = JSON.parse(readFileSync(join(dir, "expected-methods.json"), "utf8"));
    const plan = selectMethods(ctx);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.methods.map((m) => m.id)).toEqual(expected.methods);
    expect(plan.conditional_artifacts.map((a) => a.artifact)).toEqual(expected.conditional_artifacts);
  });
});
