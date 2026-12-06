import { z } from "zod";

/** Lowercase slug; prevents path traversal when used as a directory name. */
export const Slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "must be a lowercase slug");
export const IsoDate = z.iso.datetime();
export const NonBlank = z.string().trim().min(1);
export const Sha256 = z.string().regex(/^[a-f0-9]{64}$/);

export const EVIDENCE_POINTER_KINDS = [
  "doc", "analytics", "interview", "survey", "observation", "stakeholder", "assumption",
  "experience", "test", "commit", "file", "human",
] as const;

/** Typed pointer `<kind>:<ref>` (butler P6). */
export const EvidencePointer = z
  .string()
  .regex(new RegExp(`^(${EVIDENCE_POINTER_KINDS.join("|")}):\\S.*$`), "must be <kind>:<ref>");

export const LOOPS = ["fast", "session", "metacognitive"] as const;
export const Loop = z.enum(LOOPS);
