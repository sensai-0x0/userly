import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { selectMethods, METHOD_CATALOGUE } from "../../src/methods/select";
import { AI_EXPERIENCE_METHODS } from "../../src/methods/catalogue";
import type { ResearchContext as Ctx } from "../../src/schemas/context";

const base: Ctx = {
  project: "p", product: "A checkout flow", decision: "d", research_questions: ["Where do users stall?"],
  audience: ["shoppers"], research_type: "usability", constraints: ["c"], privacy_posture: "pp",
};
const conditional = (over: Partial<Ctx>) => {
  const plan = selectMethods({ ...base, ...over } as Ctx);
  return plan.ok ? plan.conditional_artifacts.map((a) => a.artifact) : [];
};

describe("F09 re-review N1: negation only when it governs the need", () => {
  test.each([
    [{ research_questions: ["Why do analysts not trust LLM summaries?"] }, "ai-trust-assessment.md"],
    [{ product: "An AI copilot that doesn't hallucinate" }, "ai-trust-assessment.md"],
    [{ research_questions: ["Why can't screen reader users finish checkout?"] }, "accessibility-audit.md"],
    [{ research_questions: ["Do users with no sight rely on screen readers here?"] }, "accessibility-audit.md"],
    [{ constraints: ["Must not regress WCAG 2.2 AA conformance"] }, "accessibility-audit.md"],
    [{ constraints: ["No PHI in recordings under HIPAA"] }, "regulated-research-protocol.md"],
  ])("%j → %s", (over, artifact) => expect(conditional(over)).toContain(artifact));
  test.each([
    [{ constraints: ["No access to analytics data"] }],
    [{ constraints: ["No AI features in scope"] }],
    [{ constraints: ["AI is out of scope"] }],
    [{ constraints: ["Without analytics instrumentation"] }],
  ])("%j → nothing", (over) => expect(conditional(over)).toEqual([]));
  test("safety needs (accessibility, regulated) are never suppressed", () => {
    expect(conditional({ constraints: ["No accessibility work this quarter"] })).toContain("accessibility-audit.md");
    expect(conditional({ constraints: ["Excluding HIPAA data"] })).toContain("regulated-research-protocol.md");
  });
});

describe("L1 union: catalogue covers the methodology doc", () => {
  test("usability includes unmoderated testing; diary includes experience sampling", () => {
    expect(METHOD_CATALOGUE.usability.map((m) => m.id)).toContain("unmoderated-usability-test");
    expect(METHOD_CATALOGUE.diary.map((m) => m.id)).toContain("experience-sampling");
  });
  test("an AI need adds the AI-experience methods, traced to the trigger", () => {
    const plan = selectMethods({ ...base, research_questions: ["Do users trust the LLM summary?"] });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const ai = plan.methods.filter((m) => AI_EXPERIENCE_METHODS.some((x) => x.id === m.id));
    expect(ai.map((m) => m.id)).toEqual(AI_EXPERIENCE_METHODS.map((m) => m.id));
    expect(ai.every((m) => m.triggered_by === "research_questions[0]")).toBe(true);
  });
  test("no AI need, no AI methods", () => {
    const plan = selectMethods(base);
    expect(plan.ok && plan.methods.some((m) => AI_EXPERIENCE_METHODS.some((x) => x.id === m.id))).toBe(false);
  });
});

describe("L1 sync: docs/RESEARCH-METHODOLOGY.md method table equals the catalogue", () => {
  const doc = readFileSync(join(import.meta.dir, "../../docs/RESEARCH-METHODOLOGY.md"), "utf8");
  const section = doc.split("## Method selection")[1]?.split("\n## ")[0] ?? "";
  const rows = section.split("\n").filter((l) => /^\|\s*`[a-z-]+`\s*\|/.test(l)).map((l) => {
    const cells = l.split("|").map((c) => c.trim()).filter((c) => c !== "");
    return [cells[0]?.replaceAll("`", "") ?? "", (cells[2] ?? "").split(",").map((s) => s.trim())] as const;
  });
  const expected = [
    ...Object.entries(METHOD_CATALOGUE).map(([t, ms]) => [t, ms.map((m) => m.name)] as const),
    ["ai-experience", AI_EXPERIENCE_METHODS.map((m) => m.name)] as const,
  ];
  test("every catalogue key has a doc row with the same methods, in order", () => {
    expect(Object.fromEntries(rows)).toEqual(Object.fromEntries(expected));
  });
});

describe("F09 re-review P1: negation applies only to constraints", () => {
  test.each([
    "Can users trust results without understanding the AI?",
    "Will users accept suggestions without seeing the LLM's reasoning?",
    "How do users with no prior AI experience react?",
  ])("research question: %s", (q) => {
    expect(conditional({ research_questions: [q] })).toContain("ai-trust-assessment.md");
  });
  test("the same wording in constraints still suppresses", () => {
    expect(conditional({ constraints: ["No access to analytics data"] })).toEqual([]);
  });
});

describe("F09 re-review P2: doc-sync blind spots", () => {
  const doc = readFileSync(join(import.meta.dir, "../../docs/RESEARCH-METHODOLOGY.md"), "utf8");
  const tableRows = (heading: string, key: RegExp) => {
    const section = doc.split(heading)[1]?.split(/\n#{2,3} /)[0] ?? "";
    return section.split("\n").filter((l) => key.test(l)).map((l) => l.split("|").map((c) => c.trim()).filter((c) => c !== ""));
  };
  test("method table keys are unique", () => {
    const keys = tableRows("## Method selection", /^\|\s*`[a-z-]+`\s*\|/).map((c) => c[0]);
    expect(new Set(keys).size).toBe(keys.length);
  });
  test("conditional-artifact table matches CONDITIONAL_TRIGGERS (artifact, safety)", async () => {
    const { CONDITIONAL_TRIGGERS } = await import("../../src/methods/triggers");
    const rows = tableRows("### Conditional artifacts", /^\|\s*`[a-z-]+\.md`\s*\|/)
      .map((c) => [c[0]?.replaceAll("`", ""), /\(safety:/.test(c[1] ?? "")] as const);
    expect(rows).toEqual(CONDITIONAL_TRIGGERS.map((t) => [t.artifact, t.safety] as const));
  });
});
