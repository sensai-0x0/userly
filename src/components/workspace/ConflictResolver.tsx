import { useEffect, useState } from 'react';
import type { DocumentResponse } from '@src/workflow/stage-http-contracts';

type Revision = DocumentResponse['document'];

/**
 * Two revisions were saved concurrently; the losing edit was kept as a conflict copy. Show only the
 * sections that differ and let the user keep one revision. Nothing is discarded until they choose.
 */
export function ConflictResolver({ revisions, loadRevision, onResolve }: {
  revisions: readonly [number, number];
  loadRevision: (revision: number) => Promise<DocumentResponse>;
  onResolve: (keepRevision: number) => Promise<void>;
}) {
  const [pair, setPair] = useState<[Revision, Revision] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [first, second] = revisions;

  useEffect(() => {
    let live = true;
    Promise.all([loadRevision(first), loadRevision(second)]).then(
      ([left, right]) => { if (live) setPair([left.document, right.document]); },
      (failure: unknown) => { if (live) setError(failure instanceof Error ? failure.message : 'Could not load both versions.'); },
    );
    return () => { live = false; };
    // Reload only when the competing revision numbers change; `loadRevision` is bound to the stage.
  }, [first, second]);

  async function keep(revision: number) {
    setBusy(true);
    setError('');
    try {
      await onResolve(revision);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The choice could not be saved. Both versions are kept.');
    } finally {
      setBusy(false);
    }
  }

  const differing = pair ? pair[0].sections.filter((section) =>
    pair[1].sections.find(({ id }) => id === section.id)?.body !== section.body) : [];
  return (
    <section className="work-note studio-conflict" aria-labelledby="studio-conflict-heading">
      <h3 id="studio-conflict-heading" className="studio-subhead">Two versions were saved at the same time</h3>
      <p>Both versions are kept until you choose one. Only the sections that differ are shown.</p>
      {!pair && !error && <p role="status">Loading both versions…</p>}
      {pair && differing.map((section) => {
        const other = pair[1].sections.find(({ id }) => id === section.id);
        return (
          <div key={section.id} className="studio-compare">
            <h4>{section.title}</h4>
            <div className="studio-compare-grid">
              <div><p className="studio-muted">Revision {pair[0].revision} ({pair[0].reason.replaceAll('_', ' ')})</p>
                <p className="studio-body">{section.body || 'Empty'}</p></div>
              <div><p className="studio-muted">Revision {pair[1].revision} ({pair[1].reason.replaceAll('_', ' ')})</p>
                <p className="studio-body">{other?.body || 'Empty'}</p></div>
            </div>
          </div>
        );
      })}
      {pair && !differing.length && <p className="studio-muted">The section text is identical; either choice keeps it.</p>}
      <div className="work-actions" role="group" aria-label="Choose a version">
        <button type="button" disabled={busy} onClick={() => void keep(first)}>Keep revision {first}</button>
        <button type="button" disabled={busy} onClick={() => void keep(second)}>Keep revision {second}</button>
      </div>
      {error && <p className="work-error" role="alert">{error}</p>}
    </section>
  );
}
