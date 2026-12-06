import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ResearchContext } from "../schemas/context";
import { validateBrief, parseFrontMatter } from "./brief";
import { validateEvidence } from "./evidence";
import { error, withFile, type Issue } from "./issue";
import { validateReviewLog } from "./reviews";

export const PROJECT_FILES = { context: "context.json", evidence: "evidence.json", brief: "brief.md" } as const;

export interface ValidationResult { readonly ok: boolean; readonly issues: readonly Issue[] }

type Loaded<T> = { value: T; issues: [] } | { value: undefined; issues: Issue[] };

function readText(dir: string, file: string): Loaded<string> {
  const path = join(dir, file);
  if (!existsSync(path)) return { value: undefined, issues: [{ ...error("FILE_MISSING", `${file} not found`), file }] };
  return { value: readFileSync(path, "utf8"), issues: [] };
}

function readJson(dir: string, file: string): Loaded<unknown> {
  const text = readText(dir, file);
  if (text.value === undefined) return text;
  try {
    return { value: JSON.parse(text.value) as unknown, issues: [] };
  } catch (e) {
    return { value: undefined, issues: [{ ...error("JSON_INVALID", `${file}: ${(e as Error).message}`), file }] };
  }
}

function contextIssues(raw: unknown): Issue[] {
  const r = ResearchContext.safeParse(raw);
  if (r.success) return [];
  return r.error.issues.map((i) => ({
    ...error("CONTEXT_INVALID", `${i.path.join(".") || "(root)"}: ${i.message}`), file: PROJECT_FILES.context,
  }));
}

function lineageIssues(brief: string, ctx: unknown): Issue[] {
  const project = (ctx as { project?: unknown } | undefined)?.project;
  const fmProject = parseFrontMatter(brief)?.data.project;
  if (typeof project !== "string" || fmProject === undefined || fmProject === project) return [];
  return [{ ...error("LINEAGE_MISMATCH", `brief project "${String(fmProject)}" ≠ context project "${project}"`, 1), file: PROJECT_FILES.brief }];
}

/** Validates a research project directory: context, evidence register and brief. */
export function validateProject(dir: string): ValidationResult {
  const ctx = readJson(dir, PROJECT_FILES.context);
  const ev = readJson(dir, PROJECT_FILES.evidence);
  const brief = readText(dir, PROJECT_FILES.brief);
  const issues: Issue[] = [
    ...ctx.issues, ...ev.issues, ...brief.issues,
    ...(ctx.value !== undefined ? contextIssues(ctx.value) : []),
    ...(brief.value !== undefined ? validateBrief(brief.value).map(withFile(PROJECT_FILES.brief)) : []),
    ...(brief.value !== undefined && ev.value !== undefined
      ? validateEvidence(brief.value, ev.value).map((i) => ({ ...i, file: i.code.startsWith("EVIDENCE") ? PROJECT_FILES.evidence : PROJECT_FILES.brief }))
      : []),
    ...(brief.value !== undefined ? lineageIssues(brief.value, ctx.value) : []),
    ...validateReviewLog(dir),
  ];
  return { ok: !issues.some((i) => i.severity === "error"), issues };
}
