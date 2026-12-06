import { useId, useMemo, useState } from 'react';
import type { ApplyChange } from '@src/App';
import { artifactLibrary, changedInputs, draftSections, searchArtifacts, type Artifact } from '@src/research/artifacts';
import { downloadText, renderDraft } from '@src/research/drafts';
import { activityForArtifact } from '@src/research/capabilities';
import { draftKey, evaluateGate, saveDraft, type DraftKind, type Workspace } from '@src/research/workspace';
import { Icon } from './ui/Icon';

type Level = 'glance' | 'explore' | 'inspect' | 'technical';
const levels: readonly { id: Level; label: string }[] = [
  { id: 'glance', label: 'Glance' }, { id: 'explore', label: 'Explore' }, { id: 'inspect', label: 'Inspect' }, { id: 'technical', label: 'Technical' },
];
const statusText = { none: 'Not drafted', current: 'Current inputs', stale: 'Inputs changed' } as const;

/**
 * Research artifacts as persistent objects: a searchable library and one
 * artifact at four depths. Versions are appended, never overwritten. Drafts
 * are plans; the evidence they rest on is shown apart from the plan.
 */
export function ArtifactsView({ state, apply, initialKind }: { state: Workspace; apply: ApplyChange; initialKind?: string }) {
  const library = useMemo(() => artifactLibrary(state), [state]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DraftKind>(() =>
    library.find((item) => item.kind === initialKind)?.kind ?? library.find((item) => item.status !== 'current')?.kind ?? 'survey');
  const [level, setLevel] = useState<Level>('glance');
  const results = searchArtifacts(library, query);
  const artifact = library.find((item) => item.kind === selected)!;

  return (
    <div className="artifacts">
      <aside className="artifact-library" aria-label="Artifact library">
        <label className="artifact-search">
          <Icon name="search" size={16} /><span className="sr-only">Search artifacts</span>
          <input type="search" value={query} placeholder="Search artifacts" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <p className="sr-only" aria-live="polite">{results.length} {results.length === 1 ? 'artifact' : 'artifacts'}</p>
        {results.length === 0 && <p className="area-note">No artifact mentions that. Try a title or a word from a plan.</p>}
        <ul>
          {results.map((item) => (
            <li key={item.kind}>
              <button type="button" className="artifact-item" aria-pressed={item.kind === selected} data-status={item.status}
                onClick={() => setSelected(item.kind)}>
                <strong>{item.title}</strong>
                <span>{statusText[item.status]}{item.versions.length > 1 ? ` · ${item.versions.length} versions` : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <ArtifactDetail key={artifact.kind} artifact={artifact} state={state} apply={apply} level={level} onLevel={setLevel} />
    </div>
  );
}

function ArtifactDetail({ artifact, state, apply, level, onLevel }: {
  artifact: Artifact; state: Workspace; apply: ApplyChange; level: Level; onLevel: (level: Level) => void;
}) {
  const name = useId();
  const latest = artifact.versions[0];
  const preview = renderDraft(state, artifact.kind);
  const unsaved = !latest || latest.key !== draftKey(state, artifact.kind) || latest.content !== preview;
  const gate = evaluateGate(state, artifact.gate as Parameters<typeof evaluateGate>[1], 'execute');
  const canDraft = evaluateGate(state, artifact.gate as Parameters<typeof evaluateGate>[1], 'draft').status === 'PASS';
  const shown = latest?.content ?? preview;

  return (
    <section className="artifact-detail" aria-labelledby="artifact-heading">
      <header className="artifact-head">
        <div>
          <p className="study-kicker">{artifact.gate} · {statusText[artifact.status]}</p>
          <h2 id="artifact-heading">{artifact.title}</h2>
          <p className="area-note">{artifact.purpose}</p>
        </div>
        <fieldset className="level-switch">
          <legend className="sr-only">Detail level</legend>
          {levels.map((item) => (
            <label key={item.id}>
              <input type="radio" name={name} value={item.id} checked={level === item.id} onChange={() => onLevel(item.id)} />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <div className="artifact-body" key={level}>
        {level === 'glance' && <Glance artifact={artifact} state={state} gateStatus={gate.status} />}
        {level === 'explore' && <Explore content={shown} saved={Boolean(latest)} />}
        {level === 'inspect' && <Inspect artifact={artifact} state={state} />}
        {level === 'technical' && <Technical artifact={artifact} content={shown} state={state} />}
      </div>

      <div className="work-actions">
        {unsaved && (
          <button type="button" className="button-primary" disabled={!canDraft}
            onClick={() => apply((previous) => saveDraft(previous, artifact.kind, renderDraft(previous, artifact.kind)), latest ? 'New version saved. The earlier one is kept.' : 'Draft saved.')}>
            {latest ? 'Save new version' : 'Save draft'}
          </button>
        )}
        <button type="button" className="button-quiet" onClick={() => downloadText(`${artifact.kind}-draft.md`, shown, 'text/markdown')}>Download Markdown</button>
        <a className="button-quiet" href="#studio">Edit the inputs</a>
      </div>
      {!canDraft && <p className="area-note">Frame the study before drafting: a decision and a journey are needed.</p>}
    </section>
  );
}

function Glance({ artifact, state, gateStatus }: { artifact: Artifact; state: Workspace; gateStatus: string }) {
  const consentKnown = Boolean(state.brief.privacy_posture);
  const activity = activityForArtifact(artifact.kind);
  return (
    <dl className="glance-list">
      <div><dt>What it is</dt><dd>A plan, not evidence. {artifact.status === 'none' ? 'Nothing is saved yet.' : `Saved ${artifact.versions.length} ${artifact.versions.length === 1 ? 'time' : 'times'}.`}</dd></div>
      <div><dt>Inputs</dt><dd>{artifact.status === 'stale' ? <span className="glance-hold">Changed since the last version: {artifact.changed.join(', ')}.</span>
        : artifact.status === 'current' ? 'Matches the current brief.' : 'Will be built from the current brief.'}</dd></div>
      <div><dt>Evidence</dt><dd>No participant evidence is registered in this browser.</dd></div>
      <div><dt>Review</dt><dd>Not reviewed. Independent review happens in the workflow service, never by the author.</dd></div>
      {artifact.consent && (
        <div><dt>Consent</dt><dd>{consentKnown ? `Consent plan recorded: ${state.brief.privacy_posture}` : <span className="glance-hold">No consent plan yet. It is needed before anyone is contacted. <a href="#studio">Add it in the brief</a>.</span>}</dd></div>
      )}
      {activity && (
        <div><dt>To run it</dt><dd>{activity.title} needs the research service, which is not connected to this workspace.{' '}
          <details className="inline-details"><summary>Integration details</summary>
            {activity.providers.join(', ')}. Consent needed for {activity.consent.join(', ')}. <a href="#settings/integrations">Research integrations</a>
          </details></dd></div>
      )}
      <div><dt>Gate {artifact.gate}</dt><dd>{gateStatus === 'PASS' ? 'Ready to run.' : 'On hold until approved participant evidence and a research policy exist.'}</dd></div>
    </dl>
  );
}

function Explore({ content, saved }: { content: string; saved: boolean }) {
  const sections = draftSections(content);
  return (
    <div className="explore">
      {!saved && <p className="work-note">Preview from the current brief. It is not saved yet.</p>}
      {sections.inputs.length > 0 && (
        <section aria-labelledby="explore-inputs"><h3 id="explore-inputs">Built from</h3>
          <ul className="explore-inputs">{sections.inputs.map((line) => <li key={line}>{line}</li>)}</ul></section>
      )}
      <section aria-labelledby="explore-plan"><h3 id="explore-plan">Plan <span className="explore-tag">Interpretation</span></h3>
        <ul>{sections.plan.map((line) => <li key={line}>{line}</li>)}</ul></section>
      <section className="explore-evidence" aria-labelledby="explore-evidence"><h3 id="explore-evidence">Evidence and open decisions <span className="explore-tag">Evidence</span></h3>
        <ul>{sections.evidence.map((line) => <li key={line}>{line}</li>)}</ul></section>
    </div>
  );
}

function Inspect({ artifact, state }: { artifact: Artifact; state: Workspace }) {
  if (!artifact.versions.length) return <p className="work-note">No versions yet. Saving a draft records the exact inputs it was made from.</p>;
  const current = draftKey(state, artifact.kind);
  return (
    <ol className="version-list" aria-label="Versions, newest first">
      {artifact.versions.map((version, index) => {
        const snapshot = state.snapshots.find((item) => item.id === version.snapshotId);
        const changed = changedInputs(version.key, current);
        return (
          <li key={version.id}>
            <strong>Version {artifact.versions.length - index}{index === 0 ? ' (latest)' : ''}</strong>
            <span><time dateTime={version.createdAt}>{new Date(version.createdAt).toLocaleString()}</time></span>
            <span>Code: {snapshot ? `${snapshot.repository} at ${snapshot.commit.slice(0, 12)}` : 'No pinned snapshot'}</span>
            <span>{changed.length ? `Inputs changed since: ${changed.join(', ')}` : 'Inputs match the current brief'}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Technical({ artifact, content, state }: { artifact: Artifact; content: string; state: Workspace }) {
  const latest = artifact.versions[0];
  return (
    <div className="technical">
      <dl className="detail-list">
        <div><dt>Artifact</dt><dd><code>{artifact.kind}</code></dd></div>
        <div><dt>Version ID</dt><dd><code>{latest?.id ?? 'unsaved'}</code></dd></div>
        <div><dt>Input key</dt><dd><code>{latest?.key ?? draftKey(state, artifact.kind)}</code></dd></div>
        <div><dt>Storage</dt><dd>Browser draft. Separate from authoritative workflow records.</dd></div>
      </dl>
      <pre className="text-preview" tabIndex={0} aria-label="Markdown source">{content}</pre>
    </div>
  );
}
