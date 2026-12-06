import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFixture, runAll, gatesPass } from "../../src/eval/run";
import { samplingMatches } from "../../src/eval/golden";
import { fixedClock } from "../fixture-dir";

const ROOT = join(import.meta.dir, "../../fixtures");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

describe("runFixture on golden fixtures", () => {
  test.each(["sentinel-cyber", "butler"])("%s passes end to end and rejects its bad case", (name) => {
    const r = runFixture(join(ROOT, name), fixedClock());
    expect(r.golden.steps.every((s) => s.ok)).toBe(true);
    expect(r.golden.ok).toBe(true);
    expect(r.bad.rejected).toBe(true);
    expect(r.bad.missing_codes).toEqual([]);
  });
  test("does not modify the fixture directory", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "butler"), { recursive: true });
    runFixture(join(tmp, "butler"), fixedClock());
    expect(Bun.file(join(tmp, "butler", "feedback.jsonl")).size).toBe(0);
  });
});

describe("gate failures are reported, not hidden", () => {
  test("a bad case missing an expected code is not counted as rejected", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "butler"), { recursive: true });
    writeFileSync(join(tmp, "butler", "bad", "expected.json"),
      JSON.stringify({ validation_codes: ["QUOTE_UNCITED_NEVER"], review_codes: ["SELF_REVIEW"] }));
    const r = runFixture(join(tmp, "butler"), fixedClock());
    expect(r.bad.rejected).toBe(false);
    expect(r.bad.missing_codes).toEqual(["QUOTE_UNCITED_NEVER"]);
  });
  test("a broken golden brief fails the golden run", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "butler"), { recursive: true });
    writeFileSync(join(tmp, "butler", "brief.md"), "# broken");
    expect(runFixture(join(tmp, "butler"), fixedClock()).golden.ok).toBe(false);
  });
});

describe("runAll", () => {
  test("produces a card whose gates pass for the committed fixtures", () => {
    const card = runAll(ROOT, fixedClock());
    expect(card.fixtures.map((f) => f.name).sort()).toEqual(["butler", "sentinel-cyber"]);
    expect(card.metrics.citation_validity).toBe(1);
    expect(gatesPass(card)).toBe(true);
  });
  test("an empty fixtures root fails the gate", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    expect(gatesPass(runAll(tmp, fixedClock()))).toBe(false);
  });
});

describe("review L3: the gate cannot pass silently", () => {
  test("an unreadable evidence register fails the citation gate", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "f", "butler"), { recursive: true });
    cpSync(join(ROOT, "sentinel-cyber"), join(tmp, "f", "sentinel-cyber"), { recursive: true });
    writeFileSync(join(tmp, "f", "butler", "evidence.json"), "{");
    const card = runAll(join(tmp, "f"), fixedClock());
    expect(card.gates.find((g) => g.name.startsWith("citation"))?.pass).toBe(false);
  });
  test("golden run checks namespaced self-review too", () => {
    const r = runFixture(join(ROOT, "butler"), fixedClock());
    expect(r.golden.steps.map((s) => s.step)).toContain("namespaced-self-review-rejected");
  });
});

describe("F09: method selection is part of the golden run", () => {
  test.each(["sentinel-cyber", "butler"])("%s", (name) => {
    const r = runFixture(join(ROOT, name), fixedClock());
    expect(r.golden.steps.find((s) => s.step === "method-selection")?.ok).toBe(true);
  });
  test("a wrong expectation fails the step", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "butler"), { recursive: true });
    writeFileSync(join(tmp, "butler", "expected-methods.json"), JSON.stringify({ methods: ["survey"], conditional_artifacts: [] }));
    const r = runFixture(join(tmp, "butler"), fixedClock());
    expect(r.golden.steps.find((s) => s.step === "method-selection")?.ok).toBe(false);
  });
});

describe("F10: sampling is part of the golden run", () => {
  test.each(["sentinel-cyber", "butler"])("%s", (name) => {
    const r = runFixture(join(ROOT, name), fixedClock());
    expect(r.golden.steps.find((s) => s.step === "sampling")?.ok).toBe(true);
  });
  test("a wrong sampling expectation fails the step", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    cpSync(join(ROOT, "butler"), join(tmp, "butler"), { recursive: true });
    writeFileSync(join(tmp, "butler", "expected-sampling.json"), JSON.stringify({
      segments: [], requirements: [["moderated-usability-test", 1, 1]], asks: [],
      saturation: [], screener: [], limitations: [], survey: null,
    }));
    const r = runFixture(join(tmp, "butler"), fixedClock());
    expect(r.golden.steps.find((s) => s.step === "sampling")?.ok).toBe(false);
  });
  test("a survey expectation covers sizing, frame and risks", () => {
    tmp = mkdtempSync(join(tmpdir(), "fx-"));
    writeFileSync(join(tmp, "context.json"), JSON.stringify({
      project: "survey-case", product: "Checkout flow", decision: "Which layout to ship",
      research_questions: ["Where do users stall?"], audience: ["New shoppers"],
      research_type: "survey", constraints: ["Online only"], privacy_posture: "No personal data",
      survey_parameters: {
        population: 10000, confidence: 0.95, margin: 0.05,
        sampling_frame: "Email list", non_response_risks: ["Low response"],
      },
    }));
    writeFileSync(join(tmp, "expected-sampling.json"), JSON.stringify({
      segments: [["S1", "audience[0]"]],
      requirements: [["survey", null, 370]],
      asks: [],
      saturation: [],
      screener: [
        ["Belongs to segment: New shoppers", "audience[0]"],
        ["Agrees to the study's data handling: No personal data", "privacy_posture"],
      ],
      limitations: [["Online only", "constraints[0]"]],
      survey: {
        population: 10000, confidence: 0.95, margin: 0.05,
        z: 1.96, p: 0.5, n0: 384.16, n: 370,
        sampling_frame: "Email list", non_response_risks: ["Low response"],
      },
    }));
    expect(samplingMatches(tmp)).toBe(true);
  });
});
