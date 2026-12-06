import { z } from "zod";
import { EvidencePointer, IsoDate, Loop, NonBlank } from "./common";

export const FeedbackEvent = z.strictObject({
  id: z.string().regex(/^F[1-9]\d*$/, "must be F<n>"),
  loop: Loop,
  kind: z.enum(["decision", "reversal", "correction", "outcome"]),
  scope: z.string().regex(/^(task:\S+|project:[a-z0-9-]+|global)$/, "must be task:<id>|project:<slug>|global"),
  summary: NonBlank,
  provenance: z.strictObject({
    actor: NonBlank,
    evidence: z.array(EvidencePointer).min(1),
  }),
  supersedes: z.string().regex(/^F[1-9]\d*$/).optional(),
  at: IsoDate,
});
export type FeedbackEvent = z.infer<typeof FeedbackEvent>;
