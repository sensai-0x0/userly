// Deterministic document rendering and validation. Templates read context with `{{key}}` and
// upstream document sections with `{{doc:kind#section}}`; every value read is recorded as an input
// revision so later changes can be traced to exactly the sections that used them.
import type { BehaviourProfile } from './behaviour.ts';
import { labelOf } from './context-keys.ts';
import type { ContextItem } from './context.ts';
import type {
  DocumentDefinition, DocumentRevision, DocumentSection, DocumentValidation, InputRevisions, SectionDefinition,
} from './documents.ts';

export interface StageTemplate extends DocumentDefinition {
  readonly sections: readonly (SectionDefinition & { readonly template: string })[];
}

/** Text that marks an unfinished section. Validation rejects any section that still contains it. */
export const pendingMarker = '[pending:';

const placeholder = /\{\{\s*(doc:([a-z][a-z0-9_]*)#([a-z][a-z0-9_]*)|[a-z][a-z0-9_]*)\s*\}\}/g;

export interface RenderInputs {
  readonly context: ReadonlyMap<string, ContextItem>;
  readonly documents: ReadonlyMap<string, DocumentRevision>;
}

export interface RenderedSection { readonly section: DocumentSection; readonly unknowns: readonly string[] }

export function renderSection(definition: StageTemplate['sections'][number], inputs: RenderInputs): RenderedSection {
  const revisions: Record<string, number> = {};
  const unknowns: string[] = [];
  const body = definition.template.replace(placeholder, (_match, token: string, kind?: string, sectionId?: string) => {
    if (kind && sectionId) {
      const upstream = inputs.documents.get(kind);
      const section = upstream?.sections.find((item) => item.id === sectionId);
      if (!upstream || !section) {
        unknowns.push(definition.title + ': upstream ' + kind.replaceAll('_', ' ') + ' is not available yet.');
        return '_Not yet available from earlier stages._';
      }
      revisions['doc:' + kind] = upstream.revision;
      return section.body.trim();
    }
    const item = inputs.context.get(token);
    if (!item) {
      unknowns.push(labelOf(token) + ' is unknown.');
      revisions['ctx:' + token] = 0;
      return '_Unknown: ' + labelOf(token).toLowerCase() + ' has not been provided._';
    }
    revisions['ctx:' + token] = item.version;
    return item.value;
  });
  return {
    section: { id: definition.id, title: definition.title, body: body.trim(), origin: 'template', inputRevisions: revisions as InputRevisions },
    unknowns,
  };
}

/** Deterministic checks behind `completionCriteria`. A model's claim of completion is never consulted. */
export function validateDocument(
  definition: DocumentDefinition, document: Pick<DocumentRevision, 'sections' | 'assumptions' | 'unknowns'>, profile: BehaviourProfile,
): DocumentValidation {
  const findings: DocumentValidation['findings'] = [];
  const byId = new Map(document.sections.map((section) => [section.id, section]));
  for (const section of definition.sections) {
    const present = byId.get(section.id);
    if (profile.completionCriteria.includes('required_sections_present') && section.required && !present?.body.trim()) {
      findings.push({ sectionId: section.id, rule: 'required_section', message: section.title + ' is required and is empty.' });
    }
    if (profile.completionCriteria.includes('no_placeholder_text') && present?.body.includes(pendingMarker)) {
      findings.push({ sectionId: section.id, rule: 'pending_text', message: section.title + ' still contains pending text.' });
    }
  }
  for (const section of document.sections) {
    if (!definition.sections.some((item) => item.id === section.id)) {
      findings.push({ sectionId: section.id, rule: 'unknown_section', message: 'Section ' + section.id + ' is not part of this document.' });
    }
  }
  return { status: findings.length ? 'failed' : 'passed', findings };
}
