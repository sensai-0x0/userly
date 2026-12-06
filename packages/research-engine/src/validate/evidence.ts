import { EvidenceItem } from "../schemas/evidence";
import { citedIds } from "./citations";
import { error, warning, type Issue } from "./issue";
import { splitSections } from "./markdown";

export { citedIds } from "./citations";

const ASSUMPTION_SECTIONS = new Set(["Assumptions", "Open questions"]);

function parseRegister(raw: unknown): { items: EvidenceItem[]; issues: Issue[] } {
  if (!Array.isArray(raw)) {
    return { items: [], issues: [error("EVIDENCE_SCHEMA", "evidence.json must be an array of EvidenceItem")] };
  }
  return raw.reduce<{ items: EvidenceItem[]; issues: Issue[] }>((acc, entry, idx) => {
    const r = EvidenceItem.safeParse(entry);
    if (r.success) return { ...acc, items: [...acc.items, r.data] };
    const msg = r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return { ...acc, issues: [...acc.issues, error("EVIDENCE_SCHEMA", `evidence[${idx}] ${msg}`)] };
  }, { items: [], issues: [] });
}

function duplicateIssues(items: readonly EvidenceItem[]): Issue[] {
  const seen = items.map((i) => i.id);
  const dups = [...new Set(seen.filter((id, i) => seen.indexOf(id) !== i))];
  return dups.map((id) => error("EVIDENCE_DUPLICATE", `evidence id ${id} is defined more than once`));
}

function citationIssues(brief: string, items: readonly EvidenceItem[]): Issue[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return splitSections(brief).flatMap((section) =>
    section.lines.flatMap(({ text, line }) => citedIds(text).flatMap((id) => {
      const item = byId.get(id);
      if (!item) return [error("CITATION_UNRESOLVED", `[${id}] is not in evidence.json`, line)];
      if (item.kind === "assumption" && !ASSUMPTION_SECTIONS.has(section.title)) {
        return [error("ASSUMPTION_AS_EVIDENCE", `[${id}] is an assumption and cannot support "${section.title}"`, line)];
      }
      return [];
    })));
}

/** Checks the register's shape and that every citation in the brief resolves correctly. */
export function validateEvidence(brief: string, register: unknown): Issue[] {
  const { items, issues } = parseRegister(register);
  const used = new Set(citedIds(brief));
  const unused = items.filter((i) => !used.has(i.id))
    .map((i) => warning("EVIDENCE_UNUSED", `${i.id} is never cited`));
  return [...issues, ...duplicateIssues(items), ...citationIssues(brief, items), ...unused];
}
