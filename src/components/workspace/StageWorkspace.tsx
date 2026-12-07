import { useCallback, useEffect, useState } from 'react';
import { llmCatalog } from '@src/llm/catalog-data';
import { choiceLabel, requestModel } from '@src/llm/preference';
import { useModelChoice } from '@src/llm/use-model-choice';
import type { RuntimeSession } from '@src/research/runtime-client';
import {
  approveStage, editSection, errorMessage, exportDocument, getActivity, getContext, getDocument, getDocumentRevision,
  provideInput, regenerateSection, resolveConflict, runStageCommand, StageApiError, startStage,
} from '@src/research/stage-client';
import { lifecycleStage, type LifecycleStage } from '@src/workflow/lifecycle';
import type { StageView } from '@src/workflow/stage-http-contracts';
import { Icon } from '../WorkspaceNavigation';
import { ActivityPanel } from './ActivityPanel';
import { ArtifactWorkspace } from './ArtifactWorkspace';
import { CollaboratorPanel } from './CollaboratorPanel';
import { Inspector } from './Inspector';
import { LifecycleNav } from './LifecycleNav';
import { StageStateView } from './StageStateView';
import { StudioConnect } from './StudioConnect';
import { useWorkspace } from './useWorkspace';
import type { ActionId } from './view-model';

/** Load a resource whenever `key` changes; null key means nothing to load. */
function useResource<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>): [T | null, (value: T) => void] {
  const [value, setValue] = useState<{ key: string; data: T } | null>(null);
  useEffect(() => {
    if (key === null) return;
    const request = new AbortController();
    load(request.signal).then((data) => { if (!request.signal.aborted) setValue({ key, data }); }, () => undefined);
    return () => request.abort();
    // `load` is derived from `key`, so reloading on key change is the intent.
  }, [key]);
  const set = useCallback((data: T) => setValue((current) => ({ key: current?.key ?? key ?? '', data })), [key]);
  // Keep showing the previous value while the next key loads, so the page does not flicker.
  return [value?.data ?? null, set];
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

function ConnectedStudio({ session, stage, onDisconnect, onNotice }: {
  session: RuntimeSession; stage: LifecycleStage; onDisconnect: () => void; onNotice: (text: string) => void;
}) {
  const workspace = useWorkspace(session);
  /** The picker's choice, sent explicitly on start and regenerate so runs record the exact model. */
  const { choice } = useModelChoice(session.userId);
  const model = requestModel(choice);
  const [pending, setPending] = useState<ActionId | null>(null);
  const [actionError, setActionError] = useState('');
  const view: StageView | undefined = workspace.data?.stages.find((item) => item.stage === stage);
  const documentKey = view?.document ? stage + ':' + view.document.revision : null;
  const [document, setDocument] = useResource(documentKey, (signal) => getDocument(session, stage, signal));
  const [context] = useResource(workspace.data ? String(workspace.data.contextVersion) : null,
    (signal) => getContext(session, signal));
  const [activity] = useResource(view ? stage + ':' + view.execution.revision : null, (signal) => getActivity(session, signal));

  // Moving to a stage, or finishing an action that replaces its buttons, puts focus on the state
  // heading so keyboard and screen-reader users land on the new content instead of the page body.
  const focusState = () => requestAnimationFrame(() => window.document.getElementById('studio-state-' + stage)?.focus({ preventScroll: true }));
  useEffect(() => { setActionError(''); }, [stage]);
  const viewReady = Boolean(view);
  useEffect(() => { if (viewReady) focusState(); }, [stage, viewReady]);

  async function act(action: ActionId) {
    if (!view) return;
    setPending(action);
    setActionError('');
    const revision = view.execution.revision;
    try {
      if (action === 'start' || action === 'continue') await startStage(session, stage, revision, model);
      else if (action === 'export') {
        // The download is its own feedback; the studio keeps a single live region for state changes.
        download(session.projectId + '-' + stage + '.md', await exportDocument(session, stage));
      } else if (action === 'approve') {
        if (view.document) await approveStage(session, stage, view.document.revision);
      } else await runStageCommand(session, stage, action, revision);
      workspace.refresh();
      if (action !== 'export') focusState();
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      setPending(null);
    }
  }

  if (!workspace.data) {
    return workspace.error
      ? <ConnectionStatus workspace={workspace} />
      : <p className="work-note" role="status">Loading the research lifecycle…</p>;
  }

  return (
    <div className="studio-layout">
      <div className="studio-toolbar">
        <p>Project <strong>{session.projectId}</strong> · Model{' '}
          <a href="#settings/models">{choiceLabel(llmCatalog, choice)}</a></p>
        <button type="button" className="studio-link" onClick={onDisconnect}>Disconnect</button>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{workspace.announcement}</p>
      {workspace.error && <ConnectionStatus workspace={workspace} />}
      <LifecycleNav stages={workspace.data.stages} selected={stage} />
      {view && (
        <div className="studio-grid">
          <div className="studio-primary">
            <StageStateView view={view} pending={pending} error={actionError} onAction={(action) => void act(action)}
              run={activity?.runs.find((item) => item.runId === view.execution.runId) ?? null}
              facts={context?.items.map(({ key }) => key) ?? []} />
            <ArtifactWorkspace view={view} document={document}
              onSave={async (section, revision, body) => {
                try {
                  setDocument(await editSection(session, stage, section, revision, body));
                } catch (failure) {
                  // The server keeps a rejected concurrent edit as a conflict copy; reload so it can be resolved.
                  if (failure instanceof StageApiError && failure.code === 'REVISION_CONFLICT') workspace.refresh();
                  throw failure;
                }
                workspace.refresh();
              }}
              loadRevision={(revision) => getDocumentRevision(session, stage, revision)}
              onRegenerate={async (section, revision) => {
                await regenerateSection(session, stage, section, revision, model);
                workspace.refresh();
              }}
              onResolve={async (keep) => {
                setDocument(await resolveConflict(session, stage, keep));
                workspace.refresh();
              }} />
          </div>
          <aside className="studio-secondary" aria-label="Stage details">
            <CollaboratorPanel view={view} onAnswer={async (answers) => {
              await provideInput(session, stage, view.execution.revision, answers);
              workspace.refresh();
            }} />
            {/* Design review M8: secondary detail stays collapsed so the document remains the focus. */}
            <details className="work-details studio-more">
              <summary>Context, evidence and activity</summary>
              <Inspector view={view} document={document} context={context} />
              <ActivityPanel stage={stage} activity={activity} />
            </details>
          </aside>
        </div>
      )}
    </div>
  );
}

/** Background connection problems: what happened, what is safe, and when the next attempt is. */
function ConnectionStatus({ workspace }: { workspace: ReturnType<typeof useWorkspace> }) {
  const seconds = workspace.retryInMs === null ? null : Math.round(workspace.retryInMs / 1000);
  return (
    <div className="connection-status" role="status">
      <p>
        <strong>Lost contact with the workflow service.</strong> Saved work is safe.{' '}
        {workspace.pending ? 'Trying again now…' : seconds !== null && `Userly will try again in about ${seconds} ${seconds === 1 ? 'second' : 'seconds'}, or as soon as this device is back online.`}
      </p>
      <p className="connection-detail">{workspace.error}</p>
      <button type="button" className="studio-link" disabled={workspace.pending} onClick={workspace.refresh}>Try now</button>
    </div>
  );
}

/** The research studio: lifecycle, document, collaborator and inspector over authoritative state. */
export function StageWorkspace({ session, onSession, section, onNotice, studyId }: {
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void;
  section?: string; onNotice: (text: string) => void; studyId?: string;
}) {
  const parsed = lifecycleStage.safeParse(section);
  const stage: LifecycleStage = parsed.success ? parsed.data : 'ideation';
  return (
    <div className="project-page studio-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="spark" size={25} /></span>
        <div><h1>Documentation stages</h1>
          <p>Prepare research documentation stage by stage. Documentation is a plan, not research evidence.</p></div>
      </header>
      {session
        ? <ConnectedStudio key={session.projectId} session={session} stage={stage} onNotice={onNotice}
          onDisconnect={() => onSession(null)} />
        : (
          <section className="empty-panel" aria-labelledby="docs-offline-heading">
            <h2 id="docs-offline-heading">Documentation needs the workflow service</h2>
            <p>Each stage drafts long-form documentation with a stage collaborator and keeps its revisions in the workflow service.
              Your brief, snapshot and drafts keep working in this browser without it.</p>
            <a className="button-quiet" href="#studio">Back to the Studio workspace</a>
            <details className="work-details docs-connect">
              <summary>Connect with a credential</summary>
              <StudioConnect onConnect={onSession} studyId={studyId} />
            </details>
          </section>
        )}
    </div>
  );
}
