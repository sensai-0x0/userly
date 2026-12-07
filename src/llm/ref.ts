// A model reference is the pair the server validates and records: a provider from the
// catalogue plus one of that provider's models. `null` means deterministic templates;
// an omitted reference means "use the deployment default".
import { z } from 'zod';

/** Catalogue identifiers allow dots (`gpt-6.2-sol`), unlike workflow identifiers. */
export const catalogId = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/);
export type CatalogId = z.infer<typeof catalogId>;

export const modelRef = z.strictObject({ provider: catalogId, model: catalogId });
export type ModelRef = z.infer<typeof modelRef>;

/** Explicit command choice: a model reference, or `null` for deterministic templates. */
export const modelSelection = z.union([modelRef, z.null()]);
export type ModelSelection = z.infer<typeof modelSelection>;

export function sameModelRef(left: ModelRef | null, right: ModelRef | null): boolean {
  return left === right || (left !== null && right !== null && left.provider === right.provider && left.model === right.model);
}

export function modelRefKey(ref: ModelRef): string {
  return ref.provider + '/' + ref.model;
}
