// Research document contracts (base.md §6, §9). A document is versioned, append-only and made of
// sections whose origin is recorded, so user text is never silently replaced by generated text.
import { z } from 'zod';
import { executionState } from './execution.ts';
import { lifecycleStage, type LifecycleStage } from './lifecycle.ts';

export const documentContractVersion = 'documents-1';

const key = z.string().regex(/^[a-z][a-z0-9_]{1,62}$/);
const actorId = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);
const note = z.string().trim().min(1).max(600);
export const sectionBody = z.string().max(12_000);

export const sectionOrigins = ['template', 'model', 'user'] as const;
export const sectionOrigin = z.enum(sectionOrigins);
export type SectionOrigin = z.infer<typeof sectionOrigin>;

export interface SectionDefinition {
  readonly id: string;
  readonly title: string;
  /** Short instruction describing what the section must contain. */
  readonly guidance: string;
  /** `template` sections are filled deterministically; `model` sections benefit from synthesis. */
  readonly source: 'template' | 'model';
  readonly required: boolean;
  /** Context keys this section reads; changing one makes the section's document stale. */
  readonly contextKeys: readonly string[];
}

export interface DocumentDefinition {
  readonly kind: string;
  readonly stage: LifecycleStage;
  readonly title: string;
  readonly sections: readonly SectionDefinition[];
}

/** Revisions of the inputs a section was produced from: `ctx:<key>` -> version, `doc:<kind>` -> revision. */
export const inputRevisions = z.record(z.string().regex(/^(ctx|doc):[a-z][a-z0-9_]{1,62}$/), z.number().int().min(0));
export type InputRevisions = z.infer<typeof inputRevisions>;

export const documentSection = z.strictObject({
  id: key,
  title: z.string().trim().min(1).max(160),
  body: sectionBody,
  origin: sectionOrigin,
  inputRevisions,
});
export type DocumentSection = z.infer<typeof documentSection>;

export const validationFinding = z.strictObject({
  sectionId: key.nullable(), rule: key, message: note,
});
export const documentValidation = z.strictObject({
  status: z.enum(['passed', 'failed']),
  findings: z.array(validationFinding).max(50),
});
export type DocumentValidation = z.infer<typeof documentValidation>;

export const revisionReasons = ['generated', 'edited', 'regenerated_section', 'repaired', 'conflict_copy'] as const;

export const documentRevision = z.strictObject({
  projectId: actorId,
  stage: lifecycleStage,
  kind: key,
  revision: z.number().int().min(1),
  sections: z.array(documentSection).min(1).max(30),
  assumptions: z.array(note).max(40),
  unknowns: z.array(note).max(40),
  evidenceRefs: z.array(actorId).max(100),
  validation: documentValidation,
  reason: z.enum(revisionReasons),
  /** Present for conflict copies: the revision this one competed with. */
  conflictsWith: z.number().int().min(1).optional(),
  author: actorId,
  runId: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type DocumentRevision = z.infer<typeof documentRevision>;

/** Independent completion dimensions (base.md §6). None is derived from another by default. */
export const stageReadiness = z.strictObject({
  execution: executionState,
  documentValidation: z.enum(['not_validated', 'passed', 'failed']),
  evidenceCompleteness: z.enum(['none', 'partial', 'complete']),
  researchReadiness: z.enum(['not_started', 'planned', 'in_progress', 'ready']),
  humanApproval: z.enum(['not_requested', 'pending', 'approved']),
  evidenceValidity: z.enum(['unverified', 'verified', 'invalidated']),
  publicationEligibility: z.enum(['ineligible', 'eligible']),
});
export type StageReadiness = z.infer<typeof stageReadiness>;

/** Render a document revision as Markdown for export. */
export function toMarkdown(title: string, document: DocumentRevision): string {
  const lines = [
    '# ' + title, '',
    '> Revision ' + document.revision + ' · ' + document.stage + ' · validation ' + document.validation.status + '.',
    '> Generated hypotheses and assumptions are not observed research evidence.', '',
  ];
  for (const section of document.sections) {
    lines.push('## ' + section.title, '', section.body.trim() || '_Not yet written._', '');
  }
  if (document.assumptions.length) lines.push('## Assumptions', '', ...document.assumptions.map((item) => '- ' + item), '');
  if (document.unknowns.length) lines.push('## Unknowns', '', ...document.unknowns.map((item) => '- ' + item), '');
  return lines.join('\n');
}
