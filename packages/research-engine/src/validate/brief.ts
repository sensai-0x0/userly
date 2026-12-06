import { error, type Issue } from "./issue";
import { parseFrontMatter, preamble, splitSections, type Line, type Section } from "./markdown";
import { hasCitation, stripCitations } from "./citations";
import { hasNumber, hasQuote, hasReportedSpeech, stripComments } from "./claims";
import { claims, type Claim } from "./blocks";

export { parseFrontMatter, splitSections } from "./markdown";

export const REQUIRED_SECTIONS = [
  "Decision", "Research questions", "Audience", "Method", "Evidence",
  "Assumptions", "Risks and ethics", "Open questions",
] as const;

export const REQUIRED_FRONTMATTER = ["project", "artifact", "version", "author", "derived_from"] as const;

/** Sections whose every claim must cite evidence. */
const CITED_SECTIONS = new Set(["Decision", "Audience", "Evidence", "Assumptions"]);
/** Sections that hold only question bullets. */
const QUESTION_SECTIONS = new Set(["Research questions", "Open questions"]);
const QUESTION_BULLET = /^\s*(?:[-*]|\d+\.)\s+\S.*\?\s*$/;
const HEADING = /^#{1,6}\s/;
const TITLE = /^#\s+\S/;

function frontMatterIssues(text: string): Issue[] {
  const fm = parseFrontMatter(text);
  if (!fm) return [error("FRONTMATTER_MISSING", "brief must start with --- front-matter ---", 1)];
  return REQUIRED_FRONTMATTER.filter((k) => fm.data[k] === undefined || fm.data[k]?.length === 0)
    .map((k) => error("FRONTMATTER_FIELD", `front-matter is missing "${k}"`, 1));
}

/** Uncited numbers, quotations or reported speech in a line of text. */
function evidenceNeeded(text: string, line: number): Issue[] {
  if (hasCitation(text)) return [];
  const bare = stripCitations(text);
  if (hasNumber(bare)) return [error("NUMBER_UNCITED", "number or quantity without an evidence citation", line)];
  if (hasQuote(bare)) return [error("QUOTE_UNCITED", "quotation without an evidence citation", line)];
  if (hasReportedSpeech(bare)) return [error("SPEECH_UNCITED", "reported speech without an evidence citation", line)];
  return [];
}

function preambleIssues(lines: readonly Line[]): Issue[] {
  const content = lines.filter((l) => l.text.trim() !== "");
  return content.flatMap((l, i) => {
    if (i > 0 || !TITLE.test(l.text)) {
      return [error("PREAMBLE_CONTENT", "only a single # title may precede the first section", l.line)];
    }
    return evidenceNeeded(l.text, l.line).length > 0
      ? [error("TITLE_CLAIM", "the title may not carry an uncited number, quote or speech", l.line)] : [];
  });
}

function structureIssues(sections: readonly Section[]): Issue[] {
  const titles = sections.map((s) => s.title);
  const known = (t: string) => (REQUIRED_SECTIONS as readonly string[]).includes(t);
  const unknown = sections.filter((s) => !known(s.title))
    .map((s) => error("SECTION_UNKNOWN", `unexpected section "## ${s.title}"`, s.line));
  const missing = REQUIRED_SECTIONS.filter((r) => !titles.includes(r))
    .map((r) => error("SECTION_MISSING", `missing section "## ${r}"`));
  const present = titles.filter(known);
  const expected = REQUIRED_SECTIONS.filter((r) => present.includes(r));
  const ordered = present.length === expected.length && present.every((t, i) => t === expected[i]);
  const order = ordered ? [] : [error("SECTION_ORDER", `sections must appear once, in order: ${REQUIRED_SECTIONS.join(", ")}`)];
  return [...unknown, ...missing, ...order];
}

function claimIssue(title: string, { text, line, header }: Claim): Issue[] {
  if (header) return evidenceNeeded(text, line);
  if (HEADING.test(text)) return [error("HEADING_UNEXPECTED", "sub-headings are not allowed in a brief", line)];
  if (QUESTION_SECTIONS.has(title) && !QUESTION_BULLET.test(text)) {
    const code = title === "Open questions" ? "OPEN_QUESTION_FORMAT" : "QUESTION_FORMAT";
    return [error(code, `"${title}" holds only bullets ending in ?`, line)];
  }
  if (CITED_SECTIONS.has(title) && !hasCitation(text)) {
    return [error("CLAIM_UNCITED", `"${title}" claim has no evidence citation`, line)];
  }
  return evidenceNeeded(text, line);
}

function sectionIssues(s: Section): Issue[] {
  const visible = s.lines.map((l) => ({ ...l, text: stripComments(l.text) }));
  return claims(visible).flatMap((c) => claimIssue(s.title, c));
}

/** Deterministic structural and citation checks for a research brief. */
export function validateBrief(text: string): Issue[] {
  const sections = splitSections(text);
  return [
    ...frontMatterIssues(text),
    ...preambleIssues(preamble(text)),
    ...structureIssues(sections),
    ...sections.flatMap(sectionIssues),
  ];
}
