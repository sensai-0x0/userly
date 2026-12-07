import { useCallback, useEffect, useRef, useState } from 'react';
import type { RuntimeSession } from '@src/research/runtime-client';
import {
  approveStage, editSection, enhanceDocument, errorMessage, exportDocument, getActivity, getContext, getDocument, getDocumentRevision,
  provideInput, regenerateSection, resolveConflict, runStageCommand, StageApiError, startStage,
} from '@src/research/stage-client';
import { lifecycleStage, stageDefinitions, type LifecycleStage } from '@src/workflow/lifecycle';
import { stageEnhancement } from '@src/workflow/enhancement';
import type { EnhancementResponse, StageView } from '@src/workflow/stage-http-contracts';
import { Icon } from '../WorkspaceNavigation';
import { EnhancementButton } from '../ui/Enhancement';
import { LoadingModal } from '../ui/LoadingModal';
import { ActivityPanel } from './ActivityPanel';
import { ArtifactWorkspace } from './ArtifactWorkspace';
import { CollaboratorPanel } from './CollaboratorPanel';
import { Inspector } from './Inspector';
import { LifecycleNav } from './LifecycleNav';
import { StageStateView } from './StageStateView';
import { StudioConnect } from './StudioConnect';
import { useWorkspace } from './useWorkspace';
import type { ActionId } from './view-model';

/** Key resources to the current stage so navigation never shows another stage’s contents. */
function useResource<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);
  useEffect(() => {
    if (key === null) return;
    const request = new AbortController();
    load(request.signal).then(
      (data) => { if (!request.signal.aborted) setResult({ key, data }); },
      (failure: unknown) => { if (!request.signal.aborted) setResult({ key, error: errorMessage(failure) }); },
    );
    return () => request.abort();
    // `load` is derived from the resource key.
  }, [key]);
  const set = useCallback((data: T) => { if (key !== null) setResult({ key, data }); }, [key]);
  const current = result?.key === key ? result : null;
  return { data: current?.data ?? null, error: current?.error, pending: key !== null && current === null, set };
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

interface PreviewProps {
  preview?: EnhancementResponse;
  onPreview: (stage: LifecycleStage, preview: EnhancementResponse) => void;
}

function ConnectedStudio({ session, stage, onDisconnect, preview, onPreview }: PreviewProps & {
  session: RuntimeSession; stage: LifecycleStage; onDisconnect: () => void;
}) {
  const workspace = useWorkspace(session);
  const [pending, setPending] = useState<ActionId | null>(null);
  const [actionError, setActionError] = useState('');
  const view: StageView | undefined = workspace.data?.stages.find((item) => item.stage === stage);
  const [attempt, setAttempt] = useState(0);
  const revision = view?.document?.revision;
  const documentKey = revision ? [stage, revision, view?.document?.hasConflict, attempt].join(':') : null;
  const { data: document, set: setDocument, pending: documentPending, error: documentError } =
    useResource(documentKey, (signal) => getDocument(session, stage, signal));
  const { data: context } = useResource(workspace.data ? String(workspace.data.contextVersion) : null,
    (signal) => getContext(session, signal));
  const { data: activity } = useResource(view ? stage + ':' + view.execution.revision : null, (signal) => getActivity(session, signal));
  const revisionKey = stage + ':' + revision;
  const [enhancement, setEnhancement] = useState<{ key: string; busy?: boolean; error?: string }>();
  const activeEnhancement = enhancement?.key === revisionKey ? enhancement : undefined;
  const enhancementRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    setEnhancement(undefined);
    return () => {
      enhancementRequest.current?.abort();
      enhancementRequest.current = null;
    };
  }, [revisionKey, session]);

  // Wait until the new stage has loaded before moving keyboard focus into it.
  const focusState = () => requestAnimationFrame(() => window.document.getElementById('studio-state-' + stage)?.focus({ preventScroll: true }));
  const lastFocused = useRef<LifecycleStage | null>(null);
  useEffect(() => { setActionError(''); }, [stage]);
  const ready = Boolean(view) && !documentPending;
  useEffect(() => {
    if (ready && lastFocused.current !== stage) {
      lastFocused.current = stage;
      focusState();
    }
  }, [stage, ready]);

  async function enhance() {
    if (enhancementRequest.current) return;
    if (!document) {
      setEnhancement({ key: revisionKey, error: 'Create a stage document before enhancing it.' });
      return;
    }
    const request = new AbortController();
    enhancementRequest.current = request;
    setEnhancement({ key: revisionKey, busy: true });
    try {
      const result = await enhanceDocument(session, stage, document.document.revision, request.signal);
      if (!request.signal.aborted) {
        onPreview(stage, result);
        setEnhancement({ key: revisionKey });
      }
    } catch (failure) {
      if (!request.signal.aborted) setEnhancement({ key: revisionKey, error: errorMessage(failure) });
    } finally {
      if (enhancementRequest.current === request) enhancementRequest.current = null;
    }
  }

  async function act(action: ActionId) {
    if (!view) return;
    setPending(action);
    setActionError('');
    const revision = view.execution.revision;
    try {
      if (action === 'start' || action === 'continue') await startStage(session, stage, revision);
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
      : <LoadingModal label={'Opening ' + stageDefinitions[stage].label + '…'} />;
  }

  return (
    <div className="studio-layout">
      <div className="studio-toolbar">
        <p>Project <strong>{session.projectId}</strong></p>
        <button type="button" className="studio-link" onClick={onDisconnect}>Disconnect</button>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{workspace.announcement}</p>
      {workspace.error && <ConnectionStatus workspace={workspace} />}
      <LifecycleNav stages={workspace.data.stages} selected={stage} />
      {documentPending && <LoadingModal label={'Opening ' + stageDefinitions[stage].label + '…'} />}
      {view && (
        <div className="studio-grid">
          <div className="studio-primary">
            <StageStateView view={view} pending={pending} error={actionError} onAction={(action) => void act(action)}
              run={activity?.runs.find((item) => item.runId === view.execution.runId) ?? null}
              facts={context?.items.map(({ key }) => key) ?? []} />
            {documentError && <div className="connection-status">
              <p role="alert">{documentError}</p>
              <button type="button" className="studio-link" onClick={() => setAttempt((value) => value + 1)}>Reload document</button>
            </div>}
            {!view.document && <div className="studio-empty-enhancement">
              <EnhancementButton action={stageEnhancement[stage].action} onEnhance={() => void enhance()} />
              {activeEnhancement?.error && <p className="work-error" role="alert">{activeEnhancement.error}</p>}
            </div>}
            <ArtifactWorkspace key={stage} view={view} document={document} preview={preview}
              enhancing={Boolean(activeEnhancement?.busy)} onEnhance={() => void enhance()}
              enhancementStatus={activeEnhancement?.busy ? 'Preparing an enhancement…'
                : preview?.documentRevision === document?.document.revision && preview ? 'Enhanced draft for comparison.' : ''}
              enhancementError={activeEnhancement?.error ?? ''}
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
                await regenerateSection(session, stage, section, revision);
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
export function StageWorkspace({ session, onSession, section, studyId, previews, onPreview }: Pick<PreviewProps, 'onPreview'> & {
  previews: Partial<Record<LifecycleStage, EnhancementResponse>>;
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void;
  section?: string; studyId?: string;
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
        ? <ConnectedStudio key={session.projectId} session={session} stage={stage} preview={previews[stage]} onPreview={onPreview}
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
