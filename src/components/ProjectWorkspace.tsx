import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import type { ApplyChange } from '@src/App';
import { projectViews } from './WorkspaceNavigation';
import { Icon } from './ui/Icon';
import { HelpTip } from './ui/Tooltip';
import { StageStrip } from './StageStrip';
import type { ProjectProgress } from '@src/research/progress';
import { EvidenceCheck } from './EvidenceCheck';
import { ChangePropagation } from './ChangePropagation';
import { IntakePanel } from './IntakePanel';
import { downloadText, renderDraft } from '@src/research/drafts';
import { githubFileUrl, isRouteCandidate } from '@src/research/repository';
import {
  captureSnapshot, currentSnapshot, draftKey, draftTypes, evaluateGate, linkJourney, loadFixture,
  saveDraft, updateBrief, type DraftKind, type Workspace,
} from '@src/research/workspace';

const DependencyGraph = lazy(() => import('./DependencyGraph')
  .then(({ DependencyGraph }) => ({ default: DependencyGraph })));

type Section = (typeof projectViews)[number]['id'];

export function ProjectWorkspace({ section, draftKind, state, progress, apply, onNotice }: {
  section: Section; draftKind?: string; state: Workspace; progress: ProjectProgress; apply: ApplyChange;
  onNotice: (text: string, error?: boolean) => void;
}) {
  const view = projectViews.find(({ id }) => id === section)!;
  return (
    <div className="project-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name={view.icon} size={22} /></span>
        <div><h1>{view.label}</h1><p>{view.detail}</p></div>
        <div className="view-context">
          <HelpTip label="About local project data">These drafts and snapshot metadata are stored in this browser.</HelpTip>
        </div>
      </header>
      <StageStrip section={section} progress={progress} />
      {section === 'intake' && <IntakePanel state={state} onSave={(brief, journey) => apply((previous) => updateBrief(previous, brief, journey), 'Intake saved.')} />}
      {section === 'repository' && <RepositoryPanel state={state} apply={apply} />}
      {section === 'graph' && (
        <Suspense fallback={<p role="status">Loading graph…</p>}>
          <DependencyGraph state={state} />
        </Suspense>
      )}
      {section === 'drafts' && <DraftPanel key={draftKind} initialKind={draftKind} state={state} apply={apply} />}
      {section === 'validate' && <EvidenceCheck />}
      {section === 'propagate' && <ChangePropagation onNotice={onNotice} />}
    </div>
  );
}

function RepositoryPanel({ state, apply }: { state: Workspace; apply: ApplyChange }) {
  const snapshot = currentSnapshot(state);
  const latestPublic = [...state.snapshots].reverse().find((item) => item.source === 'github');
  const [confirmed, setConfirmed] = useState(false);
  const [search, setSearch] = useState('');
  const [routesOnly, setRoutesOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function capture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const scope = { repository: String(data.get('repository') || ''), commit: String(data.get('commit') || ''), confirmed };
    const request = new AbortController();
    activeRequest.current = request;
    setBusy(true);
    setError('');
    setConfirmed(false);
    try {
      const next = await captureSnapshot(state, scope, fetch, AbortSignal.any([request.signal, AbortSignal.timeout(12000)]));
      if (!request.signal.aborted) apply((previous) => {
        if (previous.revision !== state.revision) throw new Error('The draft changed while reading the snapshot. Capture it again.');
        return next;
      }, 'Pinned snapshot saved.');
    } catch (error) {
      if (!request.signal.aborted) setError(error instanceof Error ? error.message : 'The snapshot could not be fetched.');
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  const entries = snapshot?.files.filter((file) => (!routesOnly || isRouteCandidate(file.path)) &&
    file.path.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  return (
    <>
      <section className="work-card" aria-labelledby="snapshot-heading">
        <div className="work-heading"><div><h2 id="snapshot-heading">Pinned repository snapshot</h2><p>Read the file inventory of one public GitHub repository. Choose an exact commit each time.</p></div></div>
        <form className="work-form" onSubmit={(event) => void capture(event)}>
          <fieldset disabled={busy} className="fields form-fields">
            <label>GitHub repository<input name="repository" placeholder="owner/repository" defaultValue={latestPublic?.repository} onChange={() => setConfirmed(false)} /></label>
            <label>Commit SHA<input name="commit" placeholder="Full commit SHA" defaultValue={latestPublic?.commit} maxLength={40} onChange={() => setConfirmed(false)} /></label>
            <label className="check wide"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I authorise read-only access to this public repository at this commit</label>
          </fieldset>
          <div className="work-actions">
            <button className="work-primary" disabled={busy}>{busy ? 'Reading snapshot…' : 'Capture pinned snapshot'}</button>
            <button type="button" disabled={busy} onClick={() => { setError(''); apply(loadFixture, 'Synthetic snapshot loaded.'); }}>Load sample snapshot</button>
          </div>
          {error && <p className="work-error" role="alert">{error}</p>}
        </form>
      </section>

      {snapshot && (
        <section className="work-card" aria-labelledby="inventory-heading">
          <div className="work-heading">
            <div><h2 id="inventory-heading">File inventory</h2><p><strong>{snapshot.repository}</strong> · <code>{snapshot.commit}</code> · {snapshot.source === 'fixture' ? 'Synthetic fixture' : 'Pinned metadata'}</p></div>
            <span className="work-badge">{entries.length} files</span>
          </div>
          <div className="work-content">
            {snapshot.truncated && <p className="work-note">Partial inventory. The source or workspace file limit was reached.</p>}
            <div className="inventory-filters">
              <label>Filter files <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
              <label className="check"><input type="checkbox" checked={routesOnly} onChange={(event) => setRoutesOnly(event.target.checked)} />Route candidates only</label>
            </div>
            {entries.length === 0 && <p className="work-note">No retained files match this filter.</p>}
            <ul className="data-list inventory">
              {entries.map((file) => (
                <li key={file.path}>
                  <div>
                    {snapshot.source === 'github'
                      ? <a href={githubFileUrl(snapshot, file.path)} target="_blank" rel="noreferrer"><code>{file.path}</code></a>
                      : <code>{file.path}</code>}
                    {isRouteCandidate(file.path) && <span>Route candidate from file convention</span>}
                  </div>
                  <button type="button" disabled={!state.journey || state.linkedPath === file.path} aria-label={state.linkedPath === file.path ? `Linked ${file.path}` : `Link to journey: ${file.path}`}
                    onClick={() => apply((previous) => linkJourney(previous, file.path), 'Proposed journey link saved.')}>
                    {state.linkedPath === file.path ? 'Linked' : 'Link to journey'}
                  </button>
                </li>
              ))}
            </ul>
            {!state.journey && <p className="work-note">Save the web journey in Research intake to link a file.</p>}
          </div>
        </section>
      )}

      {state.snapshots.length > 0 && <section className="work-card" aria-labelledby="revision-heading">
        <div className="work-heading"><h2 id="revision-heading">Revision history</h2></div>
        <ul className="work-content data-list">{[...state.snapshots].reverse().map((item) => (
          <li key={item.id}><strong>{item.repository} · <code>{item.commit.slice(0, 12)}</code></strong><span>
            {item.id === state.activeSnapshotId ? 'Current' : 'Previous'} · {item.source === 'fixture' ? 'Synthetic fixture' : 'Pinned metadata'} · {item.files.length} files
          </span></li>
        ))}</ul>
      </section>}
    </>
  );
}

function DraftPanel({ state, apply, initialKind }: { state: Workspace; apply: ApplyChange; initialKind?: string }) {
  const [kind, setKind] = useState<DraftKind>(() => (
    initialKind && Object.hasOwn(draftTypes, initialKind) ? initialKind as DraftKind : 'survey'
  ));
  const descriptor = draftTypes[kind];
  const blocked = evaluateGate(state, descriptor.gate, 'execute');
  const draft = renderDraft(state, kind);

  return (
    <>
      <section className="work-card" aria-labelledby="draft-heading">
        <div className="work-heading"><div><h2 id="draft-heading">Draft builder</h2><p>Prepare local artifacts from the saved intake and pinned project inputs.</p></div><span className="work-badge">Draft for review</span></div>
        <div className="work-content">
          <label className="work-field">Draft type<select value={kind} onChange={(event) => {
            const next = Object.keys(draftTypes).find((key) => key === event.target.value) as DraftKind | undefined;
            if (next) setKind(next);
          }}>{Object.entries(draftTypes).map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}</select></label>
          <pre className="text-preview" tabIndex={0}>{draft}</pre>
          <div className="work-note">
            <h3>{descriptor.gate} execution · {blocked.status}</h3>
            <ul>{blocked.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          </div>
          <div className="work-actions">
            <button className="work-primary" onClick={() => apply((previous) => saveDraft(previous, kind, draft), 'Draft saved.')}>Save draft</button>
            <button onClick={() => downloadText(`${kind}-draft.md`, draft, 'text/markdown')}>Download Markdown</button>
          </div>
        </div>
      </section>

      {state.drafts.length > 0 && <section className="work-card" aria-labelledby="draft-history-heading">
        <div className="work-heading"><h2 id="draft-history-heading">Saved drafts</h2></div>
        <div className="work-content">
          {[...state.drafts].reverse().map((item) => (
            <details key={item.id} className="work-details">
              <summary>{draftTypes[item.kind].title} · {item.key === draftKey(state, item.kind) ? 'Current inputs' : 'Stale inputs'}</summary>
              <pre className="text-preview" tabIndex={0}>{item.content}</pre>
              <button onClick={() => downloadText(`${item.kind}-draft.md`, item.content, 'text/markdown')}>Download saved draft</button>
            </details>
          ))}
        </div>
      </section>}
    </>
  );
}
