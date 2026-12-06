import { describe, expect, test } from "bun:test";
import { missingCriticalFields, classifyResearchType, assessIntake } from "../../src/intake/missing-fields";

describe("missingCriticalFields", () => {
  test("lists every critical field for an empty draft", () => {
    expect(missingCriticalFields({})).toEqual([
      "project", "product", "decision", "research_questions", "audience",
      "research_type", "constraints", "privacy_posture",
    ]);
  });
  test("treats empty arrays and blank strings as missing", () => {
    expect(missingCriticalFields({ project: "p", product: "  ", audience: [] })).toContain("product");
    expect(missingCriticalFields({ project: "p", product: "  ", audience: [] })).toContain("audience");
  });
  test("never asks for optional fields", () => {
    const m = missingCriticalFields({ project: "p" });
    expect(m).not.toContain("industry");
    expect(m).not.toContain("success_metrics");
  });
});

describe("classifyResearchType", () => {
  test.each([
    ["We need to test usability of the checkout flow", "usability"],
    ["Run a survey of 500 customers about pricing", "survey"],
    ["Audit WCAG accessibility of the dashboard", "accessibility"],
    ["Explore how analysts work today, discovery interviews", "discovery"],
    ["Analyse funnel analytics drop-off", "analytics"],
  ] as const)("%s → %s", (text, type) => expect(classifyResearchType(text)).toBe(type));
  test("returns mixed-methods when several types match", () => {
    expect(classifyResearchType("survey plus usability testing")).toBe("mixed-methods");
  });
  test("returns undefined when nothing matches — never guesses", () => {
    expect(classifyResearchType("a product")).toBeUndefined();
  });
});

describe("assessIntake", () => {
  test("fills research_type from the description only when absent", () => {
    const a = assessIntake({ project: "p", product: "usability study of onboarding" });
    expect(a.suggested_research_type).toBe("usability");
    expect(a.missing).toContain("research_type");
  });
  test("is complete when every critical field is present and valid", () => {
    const a = assessIntake({
      project: "p", product: "x", decision: "d", research_questions: ["q"], audience: ["a"],
      research_type: "survey", constraints: ["c"], privacy_posture: "pp",
    });
    expect(a.complete).toBe(true);
    expect(a.missing).toEqual([]);
  });
  test("reports schema errors for invalid drafts", () => {
    const a = assessIntake({ project: "../x" } as never);
    expect(a.complete).toBe(false);
    expect(a.errors.length).toBeGreaterThan(0);
  });
});

describe("review L2: intake agrees with full validation", () => {
  test("a blank list item is not complete", () => {
    const a = assessIntake({
      project: "p", product: "x", decision: "d", research_questions: ["q", ""], audience: ["a"],
      research_type: "survey", constraints: ["c"], privacy_posture: "pp",
    });
    expect(a.complete).toBe(false);
    expect(a.errors.join(" ")).toContain("research_questions");
  });
});
