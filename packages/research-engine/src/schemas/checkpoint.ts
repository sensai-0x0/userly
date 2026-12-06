import { z } from "zod";
import { IsoDate, NonBlank, Sha256, Slug } from "./common";

/**
 * `bytes` is set for append-only logs (*.jsonl): only that prefix is hashed, so later appends
 * keep the checkpoint valid while any rewrite of earlier history makes it stale.
 */
export const CheckpointArtifact = z.strictObject({
  path: NonBlank,
  sha256: Sha256,
  bytes: z.number().int().nonnegative().optional(),
});

export const Checkpoint = z.strictObject({
  project: Slug,
  step: z.enum(["intake", "brief", "validated", "reviewed", "feedback"]),
  created_at: IsoDate,
  artifacts: z.array(CheckpointArtifact),
  hash: Sha256,
});
export type Checkpoint = z.infer<typeof Checkpoint>;
export type CheckpointArtifact = z.infer<typeof CheckpointArtifact>;
