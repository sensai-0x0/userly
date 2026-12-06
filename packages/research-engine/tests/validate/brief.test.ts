import { describe, expect, test } from "bun:test";
import { parseFrontMatter, splitSections, validateBrief, REQUIRED_SECTIONS } from "../../src/validate/brief";
import { GOOD_BRIEF } from "./helpers";

const codes = (text: string) => validateBrief(text).map((i) => i.code);

describe("parseFrontMatter", () => {
  test("parses scalars and inline lists", () => {
    const fm = parseFrontMatter(GOOD_BRIEF);
    expect(fm?.data.author).toBe("research-author");
    expect(fm?.data.derived_from).toEqual(["context.json", "evidence.json"]);
  });
  test("returns undefined without front-matter", () => {
    expect(parseFrontMatter("# no fm")).toBeUndefined();
  });
});

describe("splitSections", () => {
  test("returns ## sections with starting line numbers", () => {
    const s = splitSections(GOOD_BRIEF);
    expect(s.map((x) => x.title)).toEqual([...REQUIRED_SECTIONS]);
    expect(s[0]?.line).toBeGreaterThan(1);
  });
});

describe("validateBrief", () => {
  test("a good brief has no issues", () => {
    expect(validateBrief(GOOD_BRIEF)).toEqual([]);
  });
  test("missing front-matter", () => {
    expect(codes(GOOD_BRIEF.replace(/^---[\s\S]*?---\n/, ""))).toContain("FRONTMATTER_MISSING");
  });
  test("missing lineage fields", () => {
    expect(codes(GOOD_BRIEF.replace("author: research-author\n", ""))).toContain("FRONTMATTER_FIELD");
  });
  test("missing section", () => {
    expect(codes(GOOD_BRIEF.replace("## Risks and ethics", "## Risks"))).toContain("SECTION_MISSING");
  });
  test("sections out of order", () => {
    const swapped = GOOD_BRIEF.replace("## Decision", "## TMP").replace("## Audience", "## Decision").replace("## TMP", "## Audience");
    expect(codes(swapped)).toContain("SECTION_ORDER");
  });
  test("uncited bullet in a cited section", () => {
    expect(codes(GOOD_BRIEF.replace("New self-serve admins [E1].", "New self-serve admins."))).toContain("CLAIM_UNCITED");
  });
  test("uncited number anywhere", () => {
    expect(codes(GOOD_BRIEF.replace("Moderated usability sessions.", "Moderated sessions with 12 participants."))).toContain("NUMBER_UNCITED");
  });
  test("uncited percentage", () => {
    expect(codes(GOOD_BRIEF.replace("Recordings need consent.", "40% churn risk."))).toContain("NUMBER_UNCITED");
  });
  test("uncited quote", () => {
    expect(codes(GOOD_BRIEF.replace("Moderated usability sessions.", 'A user said "I hate this".'))).toContain("QUOTE_UNCITED");
  });
  test("uncited numbers in Open questions are rejected (re-review: questions can presuppose claims)", () => {
    expect(codes(GOOD_BRIEF.replace("current completion rate?", "completion rate above 50%?"))).toContain("NUMBER_UNCITED");
  });
  test("version numbers in front-matter are not claims", () => {
    expect(codes(GOOD_BRIEF.replace("version: 1", "version: 12"))).toEqual([]);
  });
  test("issues carry line numbers", () => {
    const issue = validateBrief(GOOD_BRIEF.replace("New self-serve admins [E1].", "New admins."))[0];
    expect(issue?.line).toBe(GOOD_BRIEF.split("\n").findIndex((l) => l.includes("self-serve admins")) + 1);
  });
});
