import { z } from "zod";
import { IsoDate, NonBlank } from "./common";

export const ReviewFinding = z.strictObject({
  severity: z.enum(["critical", "major", "minor"]),
  message: NonBlank,
  evidence: z.array(NonBlank).optional(),
});

export const ReviewRecord = z.strictObject({
  artifact: NonBlank,
  author: NonBlank,
  reviewer: NonBlank,
  verdict: z.enum(["approve", "changes_required"]),
  findings: z.array(ReviewFinding),
  reviewed_at: IsoDate,
});
export type ReviewRecord = z.infer<typeof ReviewRecord>;
