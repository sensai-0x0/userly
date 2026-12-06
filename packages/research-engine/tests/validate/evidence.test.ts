import { describe, expect, test } from "bun:test";
import { validateEvidence, citedIds } from "../../src/validate/evidence";
import { GOOD_BRIEF, GOOD_EVIDENCE } from "./helpers";

const codes = (brief: string, ev: unknown) => validateEvidence(brief, ev).map((i) => i.code);

describe("citedIds", () => {
  test("collects ids, including grouped citations", () => {
    expect(citedIds("a [E1] b [E2, E3] c [E2]")).toEqual(["E1", "E2", "E3"]);
  });
});

describe("validateEvidence", () => {
  test("good brief + register has no errors", () => {
    expect(validateEvidence(GOOD_BRIEF, GOOD_EVIDENCE).filter((i) => i.severity === "error")).toEqual([]);
  });
  test("citation to a missing id", () => {
    expect(codes(GOOD_BRIEF.replace("[E2]", "[E9]"), GOOD_EVIDENCE)).toContain("CITATION_UNRESOLVED");
  });
  test("invalid register shape", () => {
    expect(codes(GOOD_BRIEF, [{ id: "bad" }])).toContain("EVIDENCE_SCHEMA");
  });
  test("register must be an array", () => {
    expect(codes(GOOD_BRIEF, { E1: {} })).toContain("EVIDENCE_SCHEMA");
  });
  test("duplicate ids", () => {
    expect(codes(GOOD_BRIEF, [...GOOD_EVIDENCE, GOOD_EVIDENCE[0]])).toContain("EVIDENCE_DUPLICATE");
  });
  test("assumption evidence cannot support a finding outside Assumptions", () => {
    expect(codes(GOOD_BRIEF.replace("New self-serve admins [E1]", "New self-serve admins [E3]"), GOOD_EVIDENCE)).toContain("ASSUMPTION_AS_EVIDENCE");
  });
  test("unused evidence is a warning, not an error", () => {
    const extra = [...GOOD_EVIDENCE, { id: "E4", source: "doc:x", kind: "doc", summary: "x", confidence: "low" }];
    const issues = validateEvidence(GOOD_BRIEF, extra);
    expect(issues.find((i) => i.code === "EVIDENCE_UNUSED")?.severity).toBe("warning");
  });
});
