import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sameIdentity } from "../governance/normalise";
import { ReviewRecord } from "../schemas/review";
import { appendJsonl } from "../util/jsonl";
import { error, type Issue } from "../validate/issue";
import { parseFrontMatter } from "../validate/markdown";
import { validateProject } from "../validate/project";

export { sameIdentity } from "../governance/normalise";
export const REVIEWS_FILE = "reviews.jsonl";
/** Artifacts that carry an author in front-matter and may be reviewed. */
export const REVIEWABLE = new Set(["brief.md"]);

function artifactAuthor(dir: string, artifact: string): string | undefined {
  const path = join(dir, artifact);
  if (!existsSync(path)) return undefined;
  const author = parseFrontMatter(readFileSync(path, "utf8"))?.data.author;
  return typeof author === "string" ? author : undefined;
}

/** Guard rules that need no filesystem: identity and author checks (CA-01). */
export function identityIssues(r: ReviewRecord, actualAuthor: string | undefined): Issue[] {
  const authors = [r.author, actualAuthor].filter((a): a is string => a !== undefined);
  return [
    ...(actualAuthor === undefined ? [error("AUTHOR_UNKNOWN", `${r.artifact} has no front-matter author`)] : []),
    ...(actualAuthor !== undefined && !sameIdentity(actualAuthor, r.author)
      ? [error("AUTHOR_MISMATCH", `review says author "${r.author}", artifact says "${actualAuthor}"`)] : []),
    ...(authors.some((a) => sameIdentity(a, r.reviewer))
      ? [error("SELF_REVIEW", `"${r.reviewer}" may not review its own work`)] : []),
  ];
}

/** Independent-review guard. Returns issues; empty means the review may be recorded. */
export function checkReview(dir: string, raw: unknown): Issue[] {
  const parsed = ReviewRecord.safeParse(raw);
  if (!parsed.success) {
    return [error("REVIEW_SCHEMA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))];
  }
  const r = parsed.data;
  if (!REVIEWABLE.has(r.artifact)) {
    return [error("ARTIFACT_INVALID", `artifact must be one of: ${[...REVIEWABLE].join(", ")}`)];
  }
  const approvalOfInvalid = r.verdict === "approve" && !validateProject(dir).ok
    ? [error("APPROVAL_OF_INVALID", "cannot approve an artifact that fails deterministic validation")] : [];
  return [...identityIssues(r, artifactAuthor(dir, r.artifact)), ...approvalOfInvalid];
}

export function recordReview(dir: string, raw: unknown): { ok: boolean; issues: Issue[] } {
  const issues = checkReview(dir, raw);
  if (issues.length > 0) return { ok: false, issues };
  appendJsonl(join(dir, REVIEWS_FILE), ReviewRecord.parse(raw));
  return { ok: true, issues };
}
