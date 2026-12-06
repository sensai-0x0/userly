// Project context contract (base.md §8). One authoritative, versioned set of context items with
// provenance. Generated items can never be reclassified as observed evidence.
import { z } from 'zod';
import { lifecycleStage } from './lifecycle.ts';

export const contextClassifications = ['user_fact', 'observed_evidence', 'generated_assumption', 'approved_knowledge'] as const;
export const contextClassification = z.enum(contextClassifications);
export type ContextClassification = z.infer<typeof contextClassification>;

export const contextKey = z.string().regex(/^[a-z][a-z0-9_]{1,62}$/);

export const contextItem = z.strictObject({
  key: contextKey,
  projectId: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/),
  value: z.string().trim().min(1).max(4_000),
  /** Where the value came from: `user`, `doc:<kind>#<revision>`, or an artifact ID. */
  source: z.string().min(1).max(120),
  version: z.number().int().min(1),
  classification: contextClassification,
  evidenceStatus: z.enum(['none', 'referenced', 'verified']),
  validation: z.enum(['unvalidated', 'validated']),
  /** Stage that produced it, or null for user-supplied project facts. */
  stage: lifecycleStage.nullable(),
  dependencies: z.array(contextKey).max(20),
  updatedAt: z.iso.datetime(),
});
export type ContextItem = z.infer<typeof contextItem>;

/** What a caller may submit. Provenance, version and classification are assigned by the server. */
export const contextInput = z.strictObject({
  key: contextKey,
  value: z.string().trim().min(1).max(4_000),
});
export type ContextInput = z.infer<typeof contextInput>;

/**
 * Allowed reclassifications. Only human approval may promote a fact or an assumption to approved
 * knowledge. Nothing is ever reclassified as observed evidence: evidence enters only through the
 * research gates with a verified reference.
 */
export function canReclassify(from: ContextClassification, to: ContextClassification): boolean {
  if (from === to) return true;
  return to === 'approved_knowledge' && (from === 'user_fact' || from === 'generated_assumption');
}
