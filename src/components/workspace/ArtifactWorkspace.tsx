import { useId, useState } from 'react';
import type { DocumentResponse, EnhancementResponse, StageView } from '@src/workflow/stage-http-contracts';
import { stageEnhancement } from '@src/workflow/enhancement';
import { EnhancementButton, EnhancementColumns } from '../ui/Enhancement';
import { ConflictResolver } from './ConflictResolver';
import { canEditSections, canRegenerateSections, hasActiveRun } from './view-model';

const originLabel = { template: 'Template', model: 'Generated', user: 'Your text' } as const;

type Section = DocumentResponse['document']['sections'][number];

interface SectionProps {
  section: Section;
  transformed?: string;
  draft: string | undefined;
  editable: boolean;
  regenerable: boolean;
  busy: boolean;
  error: string;
  onDraft: (value: string | undefined) => void;
  onSave: (body: string) => void;
  onRegenerate: () => void;
}

/** One section. While a draft exists it is never replaced by refreshed server content. */
function SectionEditor({ section, transformed, draft, editable, regenerable, busy, error, onDraft, onSave, onRegenerate }: SectionProps) {
  const inputId = useId();
  const errorId = useId();
  const editing = draft !== undefined;
  return (
    <article className="studio-section" aria-labelledby={inputId + '-title'}>
      <header>
        <h3 id={inputId + '-title'}>{section.title}</h3>
        <span className="studio-origin" data-origin={section.origin}>{originLabel[section.origin]}</span>
      </header>
      <EnhancementColumns transformed={transformed} original={editing ? (
        <>
          <label className="sr-only" htmlFor={inputId}>Edit {section.title}</label>
          <textarea id={inputId} className="studio-editor" value={draft} rows={8} maxLength={12000}
            aria-describedby={error ? errorId : undefined} onChange={(event) => onDraft(event.target.value)} />
        </>
      ) : (
        <div className="studio-body">{section.body.trim()
          ? section.body.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
          : <p className="studio-muted">Not yet written.</p>}</div>
      )} />
      {(editable || regenerable || editing) && (
        <div className={editing ? 'work-actions' : 'work-actions studio-section-actions'}>
          {editing ? (
            <>
              <button type="button" className="work-primary" disabled={busy || !editable} onClick={() => onSave(draft)}>Save section</button>
              <button type="button" disabled={busy} onClick={() => onDraft(undefined)}>Discard changes</button>
            </>
          ) : (
            <>
              {editable && <button type="button" className="studio-quiet" disabled={busy} onClick={() => onDraft(section.body)}
                aria-describedby={inputId + '-title'}>Edit</button>}
              {regenerable && <button type="button" className="studio-quiet" disabled={busy} onClick={onRegenerate}
                aria-describedby={inputId + '-title'}>Regenerate</button>}
            </>
          )}
        </div>
      )}
      {error && <p className="work-error" id={errorId} role="alert">{error}</p>}
    </article>
  );
}

export function ArtifactWorkspace({ view, document, preview, enhancing, enhancementStatus, enhancementError, onEnhance, onSave, onRegenerate, onResolve, loadRevision }: {
  view: StageView;
  document: DocumentResponse | null;
  preview?: EnhancementResponse;
  enhancing: boolean;
  enhancementStatus: string;
  enhancementError: string;
  onEnhance: () => void;
  onSave: (section: string, revision: number, body: string) => Promise<void>;
  onRegenerate: (section: string, revision: number) => Promise<void>;
  onResolve: (keepRevision: number) => Promise<void>;
  loadRevision: (revision: number) => Promise<DocumentResponse>;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (!document) return null;
  const { document: current, title } = document;
  const editable = canEditSections(view);
  const regenerable = canRegenerateSections(view);
  const transformed = preview?.documentRevision === current.revision ? preview.sections : [];
  const action = stageEnhancement[view.stage].action;

  const setDraft = (id: string, value: string | undefined) => setDrafts((previous) => {
    const { [id]: _removed, ...rest } = previous;
    return value === undefined ? rest : { ...rest, [id]: value };
  });
  const setError = (id: string, value: string) => setErrors((previous) => ({ ...previous, [id]: value }));

  async function run(id: string, operation: () => Promise<void>, clearDraft: boolean) {
    setBusy(id);
    setError(id, '');
    try {
      await operation();
      if (clearDraft) setDraft(id, undefined);
    } catch (failure) {
      setError(id, failure instanceof Error ? failure.message : 'The change could not be saved. Your text is kept.');
    } finally {
      setBusy(null);
    }
  }

  // The server keeps a losing concurrent edit as a `conflict_copy` revision newer than the canonical one.
  const conflictWith = view.document?.hasConflict
    ? document.history.filter((item) => item.reason === 'conflict_copy' && item.revision > current.revision).at(-1)?.revision
    : undefined;
  return (
    <section className="work-card studio-artifact" aria-labelledby="studio-artifact-heading">
      <div className="work-heading">
        <div>
          <h2 id="studio-artifact-heading">{title}</h2>
          <p>Revision {current.revision} · validation {current.validation.status} · {current.reason.replaceAll('_', ' ')}</p>
        </div>
        <EnhancementButton action={action} busy={enhancing} onEnhance={onEnhance} />
      </div>
      {conflictWith !== undefined && (
        <ConflictResolver revisions={[current.revision, conflictWith]} loadRevision={loadRevision} onResolve={onResolve} />
      )}
      <div className="work-content">
        <p className="enhancement-feedback" role="status">{enhancementStatus}</p>
        {enhancementError && <p className="work-error" role="alert">{enhancementError}</p>}
        {view.execution.state === 'FINISHED' && (
          <p className="studio-muted">Reopen this stage to edit sections. Regenerating a section reopens it for you.</p>
        )}
        {hasActiveRun(view) && <p className="studio-muted">Editing is paused while a run is in progress.</p>}
        {current.sections.map((section) => (
          <SectionEditor key={section.id} section={section} transformed={transformed.find(({ id }) => id === section.id)?.body} draft={drafts[section.id]} editable={editable} regenerable={regenerable}
            busy={busy !== null} error={errors[section.id] ?? ''}
            onDraft={(value) => setDraft(section.id, value)}
            onSave={(body) => void run(section.id, () => onSave(section.id, current.revision, body), true)}
            onRegenerate={() => void run(section.id, () => onRegenerate(section.id, current.revision), false)} />
        ))}
      </div>
    </section>
  );
}
