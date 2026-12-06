import { describe, expect, test } from "bun:test";
import { validateBrief } from "../../src/validate/brief";
import { GOOD_BRIEF } from "./helpers";

const codes = (t: string) => validateBrief(t).map((i) => i.code);
const inSection = (section: string, line: string) => GOOD_BRIEF.replace(`## ${section}\n`, `## ${section}\n${line}\n`);

describe("N3: ordinary wording is not a claim", () => {
  test.each([
    ["Method", "- One moderated session per participant."],
    ["Method", "- No one is recorded without consent."],
    ["Method", "- Run the most important task first."],
    ["Method", "- Participants explained their choices while thinking aloud."],
    ["Risks and ethics", "- Consent must be stated explicitly before recording."],
    ["Research questions", "- Which one of the cues do users notice first?"],
    ["Research questions", "- What friction is reported in support tickets?"],
    ["Method", "- Test against WCAG 2.2 on macOS."],
    ["Method", "- Users choose between the 'quiet cue' and the panel."],
  ])("%s: %s", (section, line) => expect(codes(inSection(section, line))).toEqual([]));

  test("wrapped continuation lines share the bullet's citation", () => {
    expect(codes(GOOD_BRIEF.replace("- Docs describe a 5-step flow [E2].", "- Docs describe a five-step flow that is\n  long and keyboard reachable [E2]."))).toEqual([]);
  });
  test("table header and separator rows are not claims; data rows are", () => {
    const table = "| Claim | Source |\n|---|---|\n| Flow has steps | [E2] |";
    expect(codes(inSection("Evidence", table))).toEqual([]);
    expect(codes(inSection("Evidence", "| Claim | Source |\n|---|---|\n| Users hate it | none |"))).toContain("CLAIM_UNCITED");
  });
});

describe("N3: quantity claims are still caught", () => {
  test.each([
    "Many developers ignore the chip entirely.",
    "Most of the admins churn.",
    "Seventy percent of admins churn.",
    "Several users abandon onboarding.",
  ])("%s", (line) => expect(codes(inSection("Method", line))).toContain("NUMBER_UNCITED"));
  test("reported speech with a speaker is caught", () => {
    expect(codes(inSection("Method", "An admin told us onboarding is confusing."))).toContain("SPEECH_UNCITED");
    expect(codes(inSection("Method", "Alice said the chip is invisible."))).toContain("SPEECH_UNCITED");
  });
});

describe("H2 remainder", () => {
  test("a number in the title is rejected", () => {
    expect(codes(GOOD_BRIEF.replace("# Research brief: Demo", "# 73% of developers ignore the chip"))).toContain("TITLE_CLAIM");
  });
  test("questions may not smuggle uncited numbers or quotes", () => {
    expect(codes(inSection("Open questions", "- Given 73% of developers ignore the chip, should we drop it?"))).toContain("NUMBER_UNCITED");
    expect(codes(inSection("Open questions", '- Alice said "the chip is invisible" - is it?'))).not.toEqual([]);
  });
  test("questions may cite evidence for a number", () => {
    expect(codes(inSection("Open questions", "- Given the 5-step flow [E2], which step fails first?"))).toEqual([]);
  });
  test("Research questions must be question bullets", () => {
    expect(codes(inSection("Research questions", "- Users hate onboarding."))).toContain("QUESTION_FORMAT");
  });
  test("a citation hidden in an HTML comment does not count", () => {
    expect(codes(inSection("Evidence", "- Most developers ignore the chip <!-- [E1] -->"))).toContain("CLAIM_UNCITED");
  });
});
