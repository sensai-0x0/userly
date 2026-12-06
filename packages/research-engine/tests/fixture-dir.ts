import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GOOD_BRIEF, GOOD_EVIDENCE } from "./validate/helpers";

export const CONTEXT = {
  project: "demo", product: "x", decision: "d", research_questions: ["q"], audience: ["a"],
  research_type: "usability", constraints: ["c"], privacy_posture: "pp",
};

/** A fresh temp project directory holding a valid context, evidence register and brief. */
export function makeProject(brief = GOOD_BRIEF): string {
  const dir = mkdtempSync(join(tmpdir(), "uiux-"));
  writeFileSync(join(dir, "context.json"), JSON.stringify(CONTEXT));
  writeFileSync(join(dir, "evidence.json"), JSON.stringify(GOOD_EVIDENCE));
  writeFileSync(join(dir, "brief.md"), brief);
  return dir;
}

export const fixedClock = (iso = "2026-12-04T10:00:00.000Z") => () => new Date(iso);
