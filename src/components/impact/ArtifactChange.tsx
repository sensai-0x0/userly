import { useState } from 'react';
import { getAffected, getChanges, type AffectedPreview, type ArtifactChanges } from '@src/research/impact-client';
import { kindLabel } from '@src/research/impact-view';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage } from '@src/research/stage-client';
import type { ArtifactReference } from '@src/workflow/impact';
import type { Load } from './ImpactArea';

/**
 * Change propagation for one artifact (v1.1 FE-04). A preview of what a change would
 * reach, the governance a revision needs, and what an earlier revision changed. It
 * never writes: revisions are recorded and reviewed in the workflow service.
 */
export function ArtifactChange({ session, artifact, unsupported, artifactHref, commandHref }: {
  session: RuntimeSession; artifact: ArtifactReference; unsupported: string | null;
  artifactHref: (id: string) => string; commandHref: string;
}) {
  const [affected, setAffected] = useState<Load<AffectedPreview>>({ status: 'idle' });
  const [changes, setChanges] = useState<Load<ArtifactChanges>>({ status: 'idle' });
  const load = <T,>(set: (value: Load<T>) => void, request: () => Promise<T>) => {
    set({ status: 'loading' });
    request().then((value) => set({ status: 'ready', value }), (error: unknown) => set({ status: 'error', message: errorMessage(error) }));
  };
  return (
    <div className="artifact-change" aria-label={'Change propagation for ' + artifact.id} role="group">
      {unsupported && <p className="artifact-change-unsupported"><strong>Cannot be assessed.</strong> {unsupported}</p>}
      <div className="artifact-change-actions">
        <button type="button" className="trace-action" onClick={() => load(setAffected, () => getAffected(session, artifact.id))}>
          What would a change to {artifact.id} affect?
        </button>
        {artifact.history.length > 0 && (
          <button type="button" className="trace-action" onClick={() => load(setChanges, () => getChanges(session, artifact.id))}>
            What changed in this revision?
          </button>
        )}
      </div>
      {affected.status === 'loading' && <p role="status" className="work-note">Working out what it reaches…</p>}
      {affected.status === 'error' && <p role="alert" className="recorded-error">{affected.message}</p>}
      {affected.status === 'ready' && <AffectedList preview={affected.value} artifactHref={artifactHref} commandHref={commandHref} />}
      {changes.status === 'loading' && <p role="status" className="work-note">Comparing with the earlier version…</p>}
      {changes.status === 'error' && <p role="alert" className="recorded-error">{changes.message}</p>}
      {changes.status === 'ready' && (
        <div className="artifact-change-diff">
          <p>Compared with the earlier version <a href={artifactHref(changes.value.previous)}><code>{changes.value.previous}</code></a>, which is kept.</p>
          {changes.value.changed.length
            ? <ul>{changes.value.changed.map((item) => <li key={item.path}><code>{item.path || '(whole record)'}</code> {item.change}</li>)}</ul>
            : <p>No fields changed.</p>}
        </div>
      )}
    </div>
  );
}

function AffectedList({ preview, artifactHref, commandHref }: { preview: AffectedPreview; artifactHref: (id: string) => string; commandHref: string }) {
  return (
    <div className="artifact-change-preview">
      <p className="artifact-change-kind">Would be affected</p>
      {preview.affected.length === 0
        ? <p>Nothing recorded uses it yet.</p>
        : (
          <>
            <p>A change would reach {preview.affected.length} artifact{preview.affected.length === 1 ? '' : 's'} across {preview.steps.length} step{preview.steps.length === 1 ? '' : 's'}.</p>
            <ul>
              {preview.affected.map((item) => (
                <li key={item.id}>
                  <a href={artifactHref(item.id)}>{kindLabel(item.kind)}</a> · {item.reason}
                  {item.path.length > 2 && <span className="recorded-reason"> Reached through {item.path.length - 2} other artifact{item.path.length === 3 ? '' : 's'}.</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      <p className="artifact-change-governance">
        To change it, record a revision of the active version at its current digest ({preview.governance.concurrency.toLowerCase()})
        {preview.governance.reviewBy === 'independent human reviewer' ? ', then an independent human reviewer reviews it.' : '; it is reviewed through a later step.'}
        {' '}<a href={commandHref}>Open the workflow service</a>
      </p>
    </div>
  );
}
