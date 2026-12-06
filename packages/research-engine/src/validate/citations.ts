const CITATION = /\[(E\d+(?:\s*,\s*E\d+)*)\]/g;

export const hasCitation = (text: string): boolean => new RegExp(CITATION.source).test(text);

/** Unique cited evidence ids in first-seen order. */
export function citedIds(text: string): string[] {
  const ids = [...text.matchAll(CITATION)].flatMap((m) => (m[1] ?? "").split(",").map((s) => s.trim()));
  return [...new Set(ids)];
}

export const stripCitations = (text: string): string => text.replace(CITATION, "");
