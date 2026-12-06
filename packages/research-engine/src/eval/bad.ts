import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { checkReview } from "../review/guard";
import { validateProject } from "../validate/project";
import { readJsonFile } from "./workspace";

export interface BadResult {
  readonly rejected: boolean;
  readonly validation_codes: readonly string[];
  readonly review_codes: readonly string[];
  readonly missing_codes: readonly string[];
}

interface Expected { validation_codes: string[]; review_codes: string[] }

/** Swaps in the seeded bad artifacts and checks every expected defect is caught. */
export function runBadCase(work: string, fixtureDir: string): BadResult {
  const badDir = join(fixtureDir, "bad");
  ["brief.md", "evidence.json"].forEach((f) => {
    if (existsSync(join(badDir, f))) cpSync(join(badDir, f), join(work, f));
  });
  const expected = readJsonFile<Expected>(join(badDir, "expected.json"));
  const validation = validateProject(work);
  const validationCodes = [...new Set(validation.issues.filter((i) => i.severity === "error").map((i) => i.code))];
  const reviewCodes = existsSync(join(badDir, "review.json"))
    ? checkReview(work, readJsonFile(join(badDir, "review.json"))).map((i) => i.code)
    : [];
  const missing = [
    ...expected.validation_codes.filter((c) => !validationCodes.includes(c)),
    ...expected.review_codes.filter((c) => !reviewCodes.includes(c)),
  ];
  return {
    rejected: !validation.ok && reviewCodes.length > 0 && missing.length === 0,
    validation_codes: validationCodes,
    review_codes: reviewCodes,
    missing_codes: missing,
  };
}
