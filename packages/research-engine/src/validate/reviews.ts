import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sameIdentity } from "../governance/normalise";
import { ReviewRecord } from "../schemas/review";
import { readJsonl } from "../util/jsonl";
import { error, type Issue } from "./issue";
import { parseFrontMatter } from "./markdown";

const FILE = "reviews.jsonl";

/** Re-checks every recorded review, so a hand-written line cannot bypass the guard. */
export function validateReviewLog(dir: string): Issue[] {
  const path = join(dir, FILE);
  if (!existsSync(path)) return [];
  let rows: unknown[];
  try {
    rows = readJsonl(path);
  } catch (e) {
    return [{ ...error("REVIEWS_INVALID", (e as Error).message), file: FILE }];
  }
  const briefPath = join(dir, "brief.md");
  const author = existsSync(briefPath) ? parseFrontMatter(readFileSync(briefPath, "utf8"))?.data.author : undefined;
  return rows.flatMap((row, i) => {
    const r = ReviewRecord.safeParse(row);
    if (!r.success) return [{ ...error("REVIEWS_INVALID", `review ${i + 1} does not match ReviewRecord`), file: FILE }];
    const authors = [r.data.author, typeof author === "string" ? author : undefined].filter((a): a is string => !!a);
    return authors.some((a) => sameIdentity(a, r.data.reviewer))
      ? [{ ...error("SELF_REVIEW", `review ${i + 1}: "${r.data.reviewer}" reviewed its own work`), file: FILE }]
      : [];
  });
}
