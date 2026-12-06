import type { Line } from "./markdown";

/** A logical claim: a bullet or paragraph line plus its indented continuation lines. */
export interface Claim { readonly text: string; readonly line: number; readonly header?: boolean }

const BULLET = /^\s*(?:[-*]|\d+\.)\s+\S/;
const CONTINUATION = /^\s{2,}\S/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_SEPARATOR = /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/;

function isTableHeader(lines: readonly Line[], i: number): boolean {
  const next = lines[i + 1];
  return TABLE_ROW.test(lines[i]?.text ?? "") && next !== undefined && TABLE_SEPARATOR.test(next.text);
}

/**
 * Groups non-blank section lines into claims. Table separators are dropped; header rows are kept
 * and flagged, so they need no citation but are still checked for numbers, quotes and speech.
 */
export function claims(lines: readonly Line[]): Claim[] {
  const content = lines.filter((l) => l.text.trim() !== "");
  return content.reduce<Claim[]>((acc, l, i) => {
    if (TABLE_SEPARATOR.test(l.text)) return acc;
    if (isTableHeader(content, i)) return [...acc, { text: l.text, line: l.line, header: true }];
    const last = acc.at(-1);
    const continues = last !== undefined && CONTINUATION.test(l.text) && !BULLET.test(l.text) && !TABLE_ROW.test(l.text);
    if (continues) return [...acc.slice(0, -1), { ...last, text: `${last.text} ${l.text.trim()}` }];
    return [...acc, { text: l.text, line: l.line }];
  }, []);
}
