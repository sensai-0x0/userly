import { useEffect, useId, useState } from 'react';
import type { DocumentResponse } from '@src/workflow/stage-http-contracts';

type Revision = DocumentResponse['document'];
type HistoricalRevision = Pick<DocumentResponse['history'][number], 'revision' | 'reason'>;
type LoadRevision = (revision: number) => Promise<DocumentResponse>;

const describeRevision = (revision: HistoricalRevision) =>
  'Revision ' + revision.revision + ' · ' + revision.reason.replaceAll('_', ' ');

function ChangedSections({ current, other }: { current: Revision; other: Revision }) {
  const currentSections = new Map(current.sections.map((section) => [section.id, section]));
  const otherSections = new Map(other.sections.map((section) => [section.id, section]));
  const changed = [...new Set([...currentSections.keys(), ...otherSections.keys()])].flatMap((id) => {
    const left = currentSections.get(id);
    const right = otherSections.get(id);
    return left?.body === right?.body && left?.origin === right?.origin
      ? [] : [{ id, title: left?.title ?? right!.title, left, right }];
  });

  if (!changed.length) return <p className="studio-muted">No section text or origin changed.</p>;
  return changed.map(({ id, title, left, right }) => (
    <div key={id} className="studio-compare">
      <h4>{title}</h4>
      <div className="studio-compare-grid">
        <div>
          <p className="studio-muted">{describeRevision(current)}{left && ' · ' + left.origin}</p>
          <div className="studio-body reference-markdown"><p>{left ? left.body || 'Empty' : 'Section unavailable'}</p></div>
        </div>
        <div>
          <p className="studio-muted">{describeRevision(other)}{right && ' · ' + right.origin}</p>
          <div className="studio-body reference-markdown"><p>{right ? right.body || 'Empty' : 'Section unavailable'}</p></div>
        </div>
      </div>
    </div>
  ));
}

function Comparison({ current, revision, loadRevision, onResolve, busy }: {
  current: Revision; revision: number; loadRevision: LoadRevision; onResolve?: (keep: number) => Promise<void>;
  busy: boolean;
}) {
  const [other, setOther] = useState<Revision | null>(null);
  const [readError, setReadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadRevision(revision).then(
      ({ document }) => {
        if (!live) return;
        if (document.revision === revision && document.stage === current.stage && document.projectId === current.projectId) {
          setOther(document);
        } else {
          setReadError('The service returned a different document revision.');
        }
      },
      () => { if (live) setReadError('Could not load this saved revision.'); },
    );
    return () => { live = false; };
    // The caller keys this comparison by document scope and selected revision.
  }, [attempt]);

  async function keep(keepRevision: number) {
    if (!onResolve || busy) return;
    setSaveError('');
    try {
      await onResolve(keepRevision);
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : 'The choice could not be saved. Both revisions are kept.');
    }
  }

  if (readError) return <div>
    <p className="work-error" role="status">{readError}</p>
    <button type="button" onClick={() => { setReadError(''); setAttempt((value) => value + 1); }}>Retry comparison</button>
  </div>;
  if (!other) return <p role="status">Loading revision {revision}…</p>;

  return (
    <>
      <ChangedSections current={current} other={other} />
      {onResolve && <div className="work-actions" role="group" aria-label="Choose a version">
        <button type="button" disabled={busy} onClick={() => void keep(current.revision)}>Keep revision {current.revision}</button>
        <button type="button" disabled={busy} onClick={() => void keep(other.revision)}>Keep revision {other.revision}</button>
      </div>}
      {busy && <p className="studio-muted" role="status">Saving selected revision…</p>}
      {saveError && <p className="work-error" role="alert">{saveError}</p>}
    </>
  );
}

/** Compare saved revisions by section. Conflict resolution appends the selected version on the server. */
export function RevisionComparison({ current, revisions, loadRevision, onResolve, conflict = false }: {
  current: Revision;
  revisions: readonly HistoricalRevision[];
  loadRevision: LoadRevision;
  onResolve?: (keepRevision: number) => Promise<void>;
  conflict?: boolean;
}) {
  const inputId = useId();
  const [selection, setSelection] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = revisions.find(({ revision }) => revision === selection) ?? (conflict ? revisions[0] : undefined);

  async function resolve(keep: number) {
    if (!onResolve || busy) return;
    setBusy(true);
    try {
      await onResolve(keep);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {revisions.length > 1 || !conflict ? (
        <label htmlFor={inputId}>Revision to compare
          <select id={inputId} disabled={busy} value={selected?.revision ?? ''} onChange={(event) => setSelection(Number(event.target.value))}>
            {!conflict && <option value="">Choose a revision</option>}
            {revisions.map((revision) => <option key={revision.revision} value={revision.revision}>{describeRevision(revision)}</option>)}
          </select>
        </label>
      ) : null}
      {selected && <Comparison key={selected.revision} current={current} revision={selected.revision}
        loadRevision={loadRevision} busy={busy} onResolve={onResolve ? resolve : undefined} />}
    </>
  );
}
