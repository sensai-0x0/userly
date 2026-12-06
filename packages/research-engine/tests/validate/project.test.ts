import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateProject } from "../../src/validate/project";
import { GOOD_BRIEF, GOOD_EVIDENCE } from "./helpers";

const CONTEXT = {
  project: "demo", product: "x", decision: "d", research_questions: ["q"], audience: ["a"],
  research_type: "usability", constraints: ["c"], privacy_posture: "pp",
};

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "uiux-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function write(ctx: unknown = CONTEXT, ev: unknown = GOOD_EVIDENCE, brief = GOOD_BRIEF) {
  writeFileSync(join(dir, "context.json"), JSON.stringify(ctx));
  writeFileSync(join(dir, "evidence.json"), JSON.stringify(ev));
  writeFileSync(join(dir, "brief.md"), brief);
}

describe("validateProject", () => {
  test("valid project passes", () => {
    write();
    const r = validateProject(dir);
    expect(r.ok).toBe(true);
  });
  test("missing files are errors", () => {
    const r = validateProject(dir);
    expect(r.ok).toBe(false);
    expect(r.issues.map((i) => i.code)).toContain("FILE_MISSING");
  });
  test("invalid JSON is an error, not a crash", () => {
    write();
    writeFileSync(join(dir, "evidence.json"), "{not json");
    expect(validateProject(dir).issues.map((i) => i.code)).toContain("JSON_INVALID");
  });
  test("incomplete context fails", () => {
    write({ ...CONTEXT, decision: "" });
    expect(validateProject(dir).issues.map((i) => i.code)).toContain("CONTEXT_INVALID");
  });
  test("front-matter project must match context project", () => {
    write({ ...CONTEXT, project: "other" });
    expect(validateProject(dir).issues.map((i) => i.code)).toContain("LINEAGE_MISMATCH");
  });
  test("issues are tagged with the file they came from", () => {
    write(CONTEXT, GOOD_EVIDENCE, GOOD_BRIEF.replace("[E2]", "[E9]"));
    expect(validateProject(dir).issues.find((i) => i.code === "CITATION_UNRESOLVED")?.file).toBe("brief.md");
  });
});
