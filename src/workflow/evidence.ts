import { z } from 'zod';
import { EvidenceItem } from '../../packages/research-engine/src/schemas/evidence.ts';
import { identifier, text } from './artifacts.ts';

// Only scoped synthetic sources are supported by the local workflow.
export const registerEvidenceInput = EvidenceItem.safeExtend({
  source: z.string().regex(/^[a-z]+:fixture:[a-z0-9][a-z0-9_-]{0,62}$/),
  summary: text,
});

export const evidencePhases = ['survey', 'development', 'usability', 'deployment'] as const;
export const registeredEvidence = z.strictObject({
  item: registerEvidenceInput,
  phase: z.enum(evidencePhases),
  revision: z.number().int().positive(),
  author: identifier,
  registeredAt: z.iso.datetime(),
});
export type RegisteredEvidence = z.infer<typeof registeredEvidence>;
