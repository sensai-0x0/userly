import { appendFileSync, existsSync, readFileSync } from "node:fs";

/** Reads a JSONL file; a missing file is empty. Throws with the 1-based line number on bad JSON. */
export function readJsonl(path: string): unknown[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").flatMap((line, i) => {
    if (line.trim() === "") return [];
    try {
      return [JSON.parse(line) as unknown];
    } catch (e) {
      throw new Error(`${path} line ${i + 1}: ${(e as Error).message}`);
    }
  });
}

const endsWithNewline = (path: string): boolean => {
  if (!existsSync(path)) return true;
  const text = readFileSync(path, "utf8");
  return text.length === 0 || text.endsWith("\n");
};

/** Append-only write: existing bytes are never touched; a missing trailing newline is repaired by prefixing one. */
export function appendJsonl(path: string, value: unknown): void {
  const prefix = endsWithNewline(path) ? "" : "\n";
  appendFileSync(path, `${prefix}${JSON.stringify(value)}\n`, "utf8");
}
