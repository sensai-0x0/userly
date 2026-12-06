import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const GOLDEN_FILES = ["context.json", "evidence.json", "brief.md"] as const;
/** Expected outputs copied alongside the golden files; never checkpointed as artifacts. */
export const EXPECTATION_FILES = ["expected-methods.json", "expected-sampling.json"] as const;

/** Copies the golden project files of a fixture into a throwaway workspace. Fixtures stay frozen. */
export function withWorkspace<T>(fixtureDir: string, fn: (work: string) => T): T {
  const work = mkdtempSync(join(tmpdir(), "uiux-eval-"));
  try {
    [...GOLDEN_FILES, ...EXPECTATION_FILES].forEach((f) => {
      const src = join(fixtureDir, f);
      if (existsSync(src)) cpSync(src, join(work, f));
    });
    return fn(work);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export function readJsonFile<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}
