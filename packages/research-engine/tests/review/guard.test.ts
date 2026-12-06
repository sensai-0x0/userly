import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { checkReview, recordReview, sameIdentity } from "../../src/review/guard";
import { makeProject } from "../fixture-dir";
import { GOOD_BRIEF } from "../validate/helpers";

const review = (over: Record<string, unknown> = {}) => ({
  artifact: "brief.md", author: "research-author", reviewer: "independent-reviewer",
  verdict: "approve", findings: [], reviewed_at: "2026-12-04T10:00:00.000Z", ...over,
});

let dir = "";
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

describe("sameIdentity", () => {
  test("normalises prefixes and case", () => {
    expect(sameIdentity("agent:Research-Author", "research-author")).toBe(true);
    expect(sameIdentity("subagent:x", "agent:y")).toBe(false);
  });
});

describe("checkReview", () => {
  test("accepts an independent review of a valid artifact", () => {
    dir = makeProject();
    expect(checkReview(dir, review())).toEqual([]);
  });
  test("rejects self-review", () => {
    dir = makeProject();
    const codes = checkReview(dir, review({ reviewer: "research-author" })).map((i) => i.code);
    expect(codes).toContain("SELF_REVIEW");
  });
  test("rejects self-review hidden behind a prefix", () => {
    dir = makeProject();
    expect(checkReview(dir, review({ reviewer: "agent:research-author" })).map((i) => i.code)).toContain("SELF_REVIEW");
  });
  test("rejects a review that misstates the artifact's author", () => {
    dir = makeProject();
    const codes = checkReview(dir, review({ author: "someone-else", reviewer: "research-author" })).map((i) => i.code);
    expect(codes).toContain("AUTHOR_MISMATCH");
  });
  test("rejects approval of an artifact that fails validation", () => {
    dir = makeProject(GOOD_BRIEF.replace("[E2]", "[E9]"));
    expect(checkReview(dir, review()).map((i) => i.code)).toContain("APPROVAL_OF_INVALID");
  });
  test("allows changes_required on an invalid artifact", () => {
    dir = makeProject(GOOD_BRIEF.replace("[E2]", "[E9]"));
    expect(checkReview(dir, review({ verdict: "changes_required", findings: [{ severity: "major", message: "E9" }] }))).toEqual([]);
  });
  test("rejects a malformed record", () => {
    dir = makeProject();
    expect(checkReview(dir, { verdict: "lgtm" }).map((i) => i.code)).toContain("REVIEW_SCHEMA");
  });
});

describe("recordReview", () => {
  test("appends accepted reviews to reviews.jsonl", () => {
    dir = makeProject();
    expect(recordReview(dir, review()).ok).toBe(true);
    expect(recordReview(dir, review({ verdict: "changes_required" })).ok).toBe(true);
    const lines = readFileSync(join(dir, "reviews.jsonl"), "utf8").trim().split("\n");
    expect(lines).toHaveLength(2);
  });
  test("does not write rejected reviews", () => {
    dir = makeProject();
    expect(recordReview(dir, review({ reviewer: "research-author" })).ok).toBe(false);
    expect(() => readFileSync(join(dir, "reviews.jsonl"))).toThrow();
  });
});

describe("review H3: identity normalisation", () => {
  test.each([
    "sensai-uiux:research-author", "claude:research-author", "research_author",
    "research​-author", "research-author@sonnet", "\"research-author\"", "Research Author",
  ])("%s is the same identity as research-author", (id) => {
    expect(sameIdentity(id, "research-author")).toBe(true);
  });
  test("distinct agents stay distinct", () => {
    expect(sameIdentity("sensai-uiux:independent-reviewer", "research-author")).toBe(false);
  });
  test("namespaced self-review is rejected", () => {
    dir = makeProject();
    expect(checkReview(dir, review({ reviewer: "sensai-uiux:research-author" })).map((i) => i.code)).toContain("SELF_REVIEW");
  });
});

describe("review L1: artifact must be a project artifact", () => {
  test.each(["../../../etc/hosts", "notes.md"])("%s is refused", (artifact) => {
    dir = makeProject();
    expect(checkReview(dir, review({ artifact })).map((i) => i.code)).toContain("ARTIFACT_INVALID");
  });
});
