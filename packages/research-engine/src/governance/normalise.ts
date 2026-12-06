const ZERO_WIDTH = /[​-‍⁠﻿]/g;
const QUOTES = /["'`“”‘’]/g;

/**
 * Canonical identity for comparisons (CA-01): NFKC, no zero-width or quote characters,
 * lowercase, separators unified to "-", any `<namespace>:` prefixes and `@<suffix>` removed.
 * So `sensai-uiux:Research_Author@sonnet` and `research-author` are the same identity.
 */
export function canonicalIdentity(id: string): string {
  const cleaned = id.normalize("NFKC").replace(ZERO_WIDTH, "").replace(QUOTES, "").trim().toLowerCase();
  const local = cleaned.split(":").at(-1) ?? "";
  return local.replace(/@.*$/, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export const sameIdentity = (a: string, b: string): boolean => canonicalIdentity(a) === canonicalIdentity(b);
