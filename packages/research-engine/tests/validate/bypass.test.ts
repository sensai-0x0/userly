import { describe, expect, test } from "bun:test";
import { validateBrief } from "../../src/validate/brief";
import { validateProject } from "../../src/validate/project";
import { EvidenceItem } from "../../src/schemas/evidence";
import { parseFrontMatter } from "../../src/validate/markdown";
import { makeProject } from "../fixture-dir";
import { GOOD_BRIEF } from "./helpers";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const codes = (t: string) => validateBrief(t).map((i) => i.code);
const at = (anchor: string, insert: string) => GOOD_BRIEF.replace(anchor, `${anchor}${insert}`);

describe("review H2: claims outside checked bullets", () => {
  test("prose before the first section is rejected", () => {
    expect(codes(at("# Research brief: Demo\n", "\n73% of developers ignore chips.\n"))).toContain("PREAMBLE_CONTENT");
  });
  test("a single # title is allowed", () => {
    expect(codes(GOOD_BRIEF)).toEqual([]);
  });
  test("unknown ## headings are rejected", () => {
    expect(codes(`${GOOD_BRIEF}\n## Findings\n- Users hate the chip.\n`)).toContain("SECTION_UNKNOWN");
  });
  test("subheadings are rejected", () => {
    expect(codes(`${GOOD_BRIEF}\n### Findings\n- x?\n`)).toContain("HEADING_UNEXPECTED");
  });
  test("Open questions accepts only question bullets", () => {
    expect(codes(`${GOOD_BRIEF}- 73% of users said "the chip is invisible".\n`)).toContain("OPEN_QUESTION_FORMAT");
  });
  test("prose in a cited section is a claim", () => {
    expect(codes(at("## Evidence\n", "Most developers ignore status-bar chips entirely.\n"))).toContain("CLAIM_UNCITED");
  });
});

describe("review M5: numbers, quotes and reported speech", () => {
  test.each([
    ["number words", "Seventy percent of admins churn."],
    ["single-quoted speech", "One admin said 'this is broken'."],
    ["curly single quotes", "Feedback was ‘far too slow’ overall."],
    ["blockquote", "> I never finish onboarding"],
    ["reported speech", "An admin told us onboarding is confusing."],
  ])("%s without citation is rejected", (_n, line) => {
    const issues = codes(at("## Method\n", `${line}\n`));
    expect(issues.some((c) => ["NUMBER_UNCITED", "QUOTE_UNCITED", "SPEECH_UNCITED"].includes(c))).toBe(true);
  });
});

describe("review H3: quoted front-matter values", () => {
  test("surrounding quotes are stripped", () => {
    expect(parseFrontMatter('---\nauthor: "research-author"\n---\n')?.data.author).toBe("research-author");
    expect(parseFrontMatter("---\nauthor: 'x'\n---\n")?.data.author).toBe("x");
  });
});

describe("review M1: evidence kind must match its source pointer", () => {
  test("relabelled assumption is rejected", () => {
    const r = EvidenceItem.safeParse({ id: "E1", source: "assumption:team", kind: "doc", summary: "s", confidence: "low" });
    expect(r.success).toBe(false);
  });
});

describe("review M3: reviews.jsonl is validated", () => {
  test("a hand-written self-approval line fails project validation", () => {
    const dir = makeProject();
    writeFileSync(join(dir, "reviews.jsonl"), `${JSON.stringify({
      artifact: "brief.md", author: "research-author", reviewer: "sensai-uiux:research-author",
      verdict: "approve", findings: [], reviewed_at: "2026-12-04T10:00:00.000Z" })}\n`);
    expect(validateProject(dir).issues.map((i) => i.code)).toContain("SELF_REVIEW");
    rmSync(dir, { recursive: true, force: true });
  });
  test("a malformed reviews.jsonl fails validation", () => {
    const dir = makeProject();
    writeFileSync(join(dir, "reviews.jsonl"), "{bad\n");
    expect(validateProject(dir).issues.map((i) => i.code)).toContain("REVIEWS_INVALID");
    rmSync(dir, { recursive: true, force: true });
  });
});
