import { describe, expect, test } from "bun:test";
import { validateBrief } from "../../src/validate/brief";
import { GOOD_BRIEF } from "./helpers";

const codes = (t: string) => validateBrief(t).map((i) => i.code);
const inSection = (section: string, block: string) => GOOD_BRIEF.replace(`## ${section}\n`, `## ${section}\n${block}\n`);

describe("T1: table header rows are checked", () => {
  test("a number in a header row under Evidence", () => {
    expect(codes(inSection("Evidence", "| 73% of developers ignore the chip |\n|---|\n| see notes [E1] |"))).not.toEqual([]);
  });
  test("a quote in a header row under Method", () => {
    expect(codes(inSection("Method", '| Alice said "the chip is invisible to me" |\n|---|'))).not.toEqual([]);
  });
  test("a plain header row is still structure", () => {
    expect(codes(inSection("Evidence", "| Claim | Source |\n|---|---|\n| Flow has steps | [E2] |"))).toEqual([]);
  });
});

describe("T2: more participant and quantity forms", () => {
  test.each([
    "One participant abandoned the task.",
    "P3 abandoned the task.",
    "Every developer ignores the chip.",
    "Each admin skipped step two.",
  ])("%s", (line) => expect(codes(inSection("Method", line))).not.toEqual([]));
  test.each([
    "Recruit all participants who opted in.",
    "None of the participants are minors.",
  ])("not a quantity claim: %s", (line) => expect(codes(inSection("Risks and ethics", `- ${line}`))).toEqual([]));
});
