import { useEffect, useId, useRef, useState } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { stageEnhancement } from '@src/workflow/enhancement';
import type { DocumentResponse, EnhancementResponse, StageView } from '@src/workflow/stage-http-contracts';
import { EnhancementButton, EnhancementColumns } from '../ui/Enhancement';
import { RevisionComparison } from './ConflictResolver';
import { canEditSections, canRegenerateSections, hasActiveRun } from './view-model';

const originLabel = { template: 'Template', model: 'Generated', user: 'Your text' } as const;

type Section = DocumentResponse['document']['sections'][number];
type Draft = { body: string; baseRevision: number };

const markdownComponents: Components = {
  h1: 'h4', h2: 'h4', h3: 'h4',
  a: ({ href, children }) => href ? <a href={href} rel="noreferrer">{children}</a> : <>{children}</>,
  img: ({ alt }) => alt ? <span>Image unavailable · {alt}</span> : null,
};

interface SectionProps {
  section: Section;
  /** A local-model enhancement preview for this section, shown beside the original. Never saved by itself. */
  transformed?: string;
  draft: Draft | undefined;
  revision: number;
  editable: boolean;
  regenerable: boolean;
  busy: boolean;
  status: string;
  error: string;
  onDraft: (value: Draft | undefined) => void;
  onSave: (draft: Draft) => void;
  onRegenerate: () => void;
}

/** One section. While a draft exists it is never replaced by refreshed server content. */
function SectionEditor({
  section, transformed, draft, revision, editable, regenerable, busy, status, error, onDraft, onSave, onRegenerate,
}: SectionProps) {
  const inputId = useId();
  const errorId = useId();
  const revisionId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const editing = draft !== undefined;
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing) textarea.current?.focus();
    else if (wasEditing.current) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const olderDraft = draft && draft.baseRevision !== revision;
  return (
    <article className="studio-section" aria-labelledby={inputId + '-title'}>
      <header>
        <h3 id={inputId + '-title'}>{section.title}</h3>
        <span className="studio-origin" data-origin={section.origin}>{originLabel[section.origin]}</span>
      </header>
      {(() => { const original = editing ? (
        <>
          <label className="sr-only" htmlFor={inputId}>Edit {section.title}</label>
          <textarea ref={textarea} id={inputId} className="studio-editor" value={draft.body} rows={8} maxLength={12000}
            readOnly={busy}
            aria-describedby={[olderDraft ? revisionId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined}
            onChange={(event) => onDraft({ ...draft, body: event.target.value })} />
          {olderDraft && <p className="studio-muted" id={revisionId}>
            Your draft began on revision {draft.baseRevision}. A newer version is saved. Saving will keep both versions for comparison.
          </p>}
        </>
      ) : (
        <div className="studio-body reference-markdown">{section.body.trim()
          ? <Markdown skipHtml remarkPlugins={[remarkGfm]} components={markdownComponents}>{section.body}</Markdown>
          : <p className="studio-muted">Not yet written.</p>}</div>
      );
      return transformed === undefined ? original : <EnhancementColumns original={original} transformed={transformed} />; })()}
      {(editable || regenerable || editing) && (
        <div className={editing ? 'work-actions' : 'work-actions studio-section-actions'}>
          {editing ? (
            <>
              <button type="button" className="work-primary" disabled={busy || !editable} onClick={() => onSave(draft)}>Save section</button>
              <button type="button" disabled={busy} onClick={() => onDraft(undefined)}>Discard changes</button>
            </>
          ) : (
            <>
              {editable && <button ref={editButton} type="button" className="studio-quiet" disabled={busy}
                onClick={() => onDraft({ body: section.body, baseRevision: revision })}
                aria-describedby={inputId + '-title'}>Edit</button>}
              {regenerable && <button type="button" className="studio-quiet" disabled={busy} onClick={onRegenerate}
                aria-describedby={inputId + '-title'}>Regenerate</button>}
            </>
          )}
        </div>
      )}
      {status && <p className="studio-muted" role="status">{status}</p>}
      {error && <p className="work-error" id={errorId} role="alert">{error}</p>}
    </article>
  );
}

interface ArtifactProps {
  view: StageView;
  document: DocumentResponse | null;
  canWrite?: boolean;
  /** Section enhancement preview (local model only). Optional: absent when no enhancement is offered. */
  preview?: EnhancementResponse;
  enhancing?: boolean;
  enhancementStatus?: string;
  enhancementError?: string;
  onEnhance?: () => void;
  onSave: (section: string, revision: number, body: string) => Promise<void>;
  onRegenerate: (section: string, revision: number) => Promise<void>;
  onResolve: (keepRevision: number) => Promise<void>;
  loadRevision: (revision: number) => Promise<DocumentResponse>;
}

export function ArtifactWorkspace({ view, document, canWrite = false, ...actions }: ArtifactProps) {
  if (!document || document.document.stage !== view.stage) return null;
  return <ScopedArtifact key={document.document.projectId + '/' + view.stage}
    view={view} document={document} canWrite={canWrite} {...actions} />;
}

function ScopedArtifact({
  view, document, onSave, onRegenerate, onResolve, loadRevision, canWrite,
  preview, enhancing = false, enhancementStatus = '', enhancementError = '', onEnhance,
}:
  Omit<ArtifactProps, 'document' | 'canWrite'> & { document: DocumentResponse; canWrite: boolean }) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const { document: current, title } = document;
  const editable = canWrite && canEditSections(view);
  const regenerable = canWrite && canRegenerateSections(view);
  const transformed = preview?.documentRevision === current.revision ? preview.sections : [];

  const setDraft = (id: string, value: Draft | undefined) => setDrafts((previous) => {
    const { [id]: _removed, ...rest } = previous;
    return value === undefined ? rest : { ...rest, [id]: value };
  });
  const setError = (id: string, value: string) => setErrors((previous) => ({ ...previous, [id]: value }));

  async function run(id: string, operation: () => Promise<void>, clearDraft: boolean) {
    if (busy !== null) return;
    setBusy(id);
    setSaved(null);
    setError(id, '');
    try {
      await operation();
      if (clearDraft) {
        setDraft(id, undefined);
        setSaved(id);
      }
    } catch (failure) {
      setError(id, failure instanceof Error ? failure.message : 'The change could not be saved. Your text is kept.');
    } finally {
      setBusy(null);
    }
  }

  // The server keeps a losing concurrent edit as a `conflict_copy` revision newer than the canonical one.
  const history = document.history.filter((item) => item.revision !== current.revision).sort((left, right) => right.revision - left.revision);
  const conflicts = history.filter((item) => item.reason === 'conflict_copy' && item.revision > current.revision);
  const approvalApplies = view.document?.revision === current.revision && view.readiness.humanApproval === 'approved';
  const validation = current.validation.status === 'passed' ? 'Structure validated' : 'Draft · validation findings';
  return (
    <section className="work-card studio-artifact" aria-labelledby="studio-artifact-heading">
      <div className="work-heading">
        <div>
          <h2 id="studio-artifact-heading" ref={heading} tabIndex={-1} className="studio-focus-target">{title}</h2>
          <p>Revision {current.revision} · {validation}{approvalApplies && ' · Reviewer approved'}</p>
        </div>
        {canWrite && onEnhance && <EnhancementButton action={stageEnhancement[view.stage].action} busy={enhancing} onEnhance={onEnhance} />}
      </div>
      {conflicts.length > 0 && (
        <section className="work-note studio-conflict" aria-labelledby="studio-conflict-heading">
          <h3 id="studio-conflict-heading" className="studio-subhead">Two versions were saved at the same time</h3>
          <p>The workflow service kept the competing versions in history.</p>
          <RevisionComparison current={current} revisions={conflicts} loadRevision={loadRevision}
            onResolve={editable ? async (keep) => {
              await onResolve(keep);
              heading.current?.focus({ preventScroll: true });
            } : undefined} conflict />
        </section>
      )}
      <div className="work-content">
        {onEnhance && <p className="enhancement-feedback" role="status">{enhancementStatus}</p>}
        {enhancementError && <p className="work-error" role="alert">{enhancementError}</p>}
        {canWrite && view.execution.state === 'FINISHED' && (
          <p className="studio-muted">Reopen this stage to edit sections. Regenerating a section reopens it for you.</p>
        )}
        {hasActiveRun(view) && <p className="studio-muted">Editing is paused while a run is in progress.</p>}
        {current.sections.map((section) => (
          <SectionEditor key={section.id} section={section} revision={current.revision} draft={drafts[section.id]}
            transformed={transformed.find(({ id }) => id === section.id)?.body}
            editable={editable} regenerable={regenerable} busy={busy !== null} error={errors[section.id] ?? ''}
            status={busy === section.id && drafts[section.id] ? 'Saving section…' : saved === section.id ? 'Section saved.' : ''}
            onDraft={(value) => { setDraft(section.id, value); setError(section.id, ''); setSaved(null); }}
            onSave={(draft) => void run(section.id, () => onSave(section.id, draft.baseRevision, draft.body), true)}
            onRegenerate={() => void run(section.id, () => onRegenerate(section.id, current.revision), false)} />
        ))}
        {history.length > 0 && <details className="work-details">
          <summary>Compare saved revisions</summary>
          <RevisionComparison current={current} revisions={history} loadRevision={loadRevision} />
        </details>}
      </div>
    </section>
  );
}
