import { z } from "zod";
import { EvidencePointer, IsoDate, NonBlank } from "./common.ts";

export const EVIDENCE_KINDS = [
  "doc", "analytics", "interview", "survey", "observation", "stakeholder", "assumption",
] as const;

export const EvidenceId = z.string().regex(/^E[1-9]\d*$/, "must be E<n>");
export const EvidenceItem = z.strictObject({
  id: EvidenceId,
  source: EvidencePointer,
  kind: z.enum(EVIDENCE_KINDS),
  summary: NonBlank,
  confidence: z.enum(["low", "medium", "high"]),
  collected_at: IsoDate.optional(),
}).refine((e) => e.source.startsWith(`${e.kind}:`), {
  message: "kind must match the source pointer prefix (<kind>:<ref>)",
  path: ["kind"],
});
export type EvidenceItem = z.infer<typeof EvidenceItem>;
export const EvidenceRegister = z.array(EvidenceItem);
