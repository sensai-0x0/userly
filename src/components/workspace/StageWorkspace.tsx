import { useCallback, useEffect, useRef, useState } from 'react';
import { enabledLlmMode, type InstructionReceipt, type LlmCapabilities } from '@src/research/llm-client';
import type { RuntimeSession } from '@src/research/runtime-client';
import { requestModel } from '@src/llm/preference';
import { useModelChoice } from '@src/llm/use-model-choice';
import {
  approveStage, editSection, errorMessage, exportDocument, getActivity, getContext, getDocument, getDocumentRevision,
  getRun, newKey, provideInput, regenerateSection, resolveConflict, runStageCommand, StageApiError, startStage,
} from '@src/research/stage-client';
import { enhanceDocument } from '@src/research/stage-client';
import { lifecycleStage, type LifecycleStage } from '@src/workflow/lifecycle';
import type { EnhancementResponse, StageView } from '@src/workflow/stage-http-contracts';
import { Icon } from '../WorkspaceNavigation';
import { ActivityPanel } from './ActivityPanel';
import { ArtifactWorkspace } from './ArtifactWorkspace';
import { CollaboratorPanel } from './CollaboratorPanel';
import { Inspector } from './Inspector';
import { useLlmCapabilities } from './IntelligenceSettings';
import { LifecycleNav } from './LifecycleNav';
import { RunIntelligence } from './RunIntelligence';
import { StageStateView } from './StageStateView';
import { StudioConnect } from './StudioConnect';
import { useWorkspace } from './useWorkspace';
import type { ActionId } from './view-model';

function useResource<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, retainData = false) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);
  useEffect(() => {
    if (key === null) return;
    const request = new AbortController();
    void loadRef.current(request.signal).then(
      (data) => { if (!request.signal.aborted) setResult({ key, data }); },
      (failure: unknown) => { if (!request.signal.aborted) setResult((previous) => ({ key, data: retainData ? previous?.data : undefined, error: errorMessage(failure) })); },
    );
    return () => request.abort();
  }, [key, retainData]);
  return key !== null && (retainData || result?.key === key) ? result : null;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

type StageDraft = { answers: Record<string, string>; instructions: Record<string, string>; receipt?: { runId: string; value: InstructionReceipt } };
const emptyDraft: StageDraft = { answers: {}, instructions: {} };

/** Section enhancement previews, held by the app per stage so they survive navigation (never saved by themselves). */
interface PreviewProps {
  preview?: EnhancementResponse;
  onPreview?: (stage: LifecycleStage, preview: EnhancementResponse) => void;
}

function ConnectedStudio({ session, stage, onSession, preview, onPreview }: PreviewProps & {
  session: RuntimeSession; stage: LifecycleStage; onSession: (session: RuntimeSession | null) => void;
}) {
  const workspace = useWorkspace(session);
  const { capabilities, error: capabilityError, refresh: refreshCapabilities } = useLlmCapabilities(session);
  const [drafts, setDrafts] = useState<Partial<Record<LifecycleStage, StageDraft>>>({});
  const [switching, setSwitching] = useState(false);
  const view = workspace.data?.stages.find((item) => item.stage === stage);
  const updateDraft = (change: (draft: StageDraft) => StageDraft) =>
    setDrafts((all) => ({ ...all, [stage]: change(all[stage] ?? emptyDraft) }));

  const useIntelligence = enabledLlmMode(capabilities, session);
  function refresh() {
    workspace.refresh();
    refreshCapabilities();
  }

  return (
    <div className="studio-layout">
      <div className="studio-toolbar">
        <p>Project <strong>{session.projectId}</strong>
          {useIntelligence && capabilities?.mode === 'mock' && <> · Synthetic intelligence fixture</>}</p>
        <div className="work-actions">
          <button type="button" className="studio-link" aria-expanded={switching} aria-controls="studio-switch" onClick={() => setSwitching((value) => !value)}>
            Switch project
          </button>
          <button type="button" className="studio-link" onClick={() => onSession(null)}>Disconnect</button>
        </div>
      </div>
      <div id="studio-switch" hidden={!switching}>
        {switching && <StudioConnect onConnect={onSession} />}
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{workspace.announcement}</p>
      {workspace.error && <ConnectionStatus workspace={workspace} refresh={refresh} />}
      {!workspace.data && !workspace.error && <p className="work-note" role="status">Loading the research lifecycle…</p>}
      {capabilityError && !workspace.error &&
        <p className="work-note" role="status">Intelligence capabilities could not be checked. <button className="studio-link"
          type="button" onClick={refreshCapabilities}>Check again</button></p>}
      {workspace.data && <LifecycleNav stages={workspace.data.stages} selected={stage} />}
      {view && <StageContents key={stage} view={view} workspace={workspace} session={session}
        draft={drafts[stage] ?? emptyDraft} updateDraft={updateDraft} capabilities={useIntelligence ? capabilities : null}
        preview={preview} onPreview={onPreview} />}
    </div>
  );
}

function StageContents({ view, workspace, session, draft, updateDraft, capabilities, preview, onPreview }: PreviewProps & {
  view: StageView; workspace: ReturnType<typeof useWorkspace>; session: RuntimeSession;
  draft: StageDraft; updateDraft: (change: (draft: StageDraft) => StageDraft) => void;
  capabilities: LlmCapabilities | null;
}) {
  const stage = view.stage;
  const runId = view.execution.state === 'ACTIVE' ? view.execution.runId : null;
  // The Settings choice applies to new runs; omitted means the server's deployment default.
  const { choice } = useModelChoice(session.userId);
  const model = requestModel(choice);
  const [pending, setPending] = useState<ActionId | null>(null);
  const [actionError, setActionError] = useState('');
  const [documentAttempt, setDocumentAttempt] = useState(0);
  const activeRequest = useRef(false);
  const keys = useRef(new Map<string, string>());
  const canWrite = session.role === 'author';
  const refreshDocument = () => {
    setDocumentAttempt((value) => value + 1);
    workspace.refresh();
  };
  const documentKey = view.document ? [view.document.revision, view.document.hasConflict, documentAttempt].join(':') : null;
  const record = useResource(documentKey, (signal) => getDocument(session, stage, signal), true);
  const document = record?.data?.document.projectId === session.projectId ? record.data : null;
  const context = useResource(String(workspace.data?.contextVersion), (signal) => getContext(session, signal));
  const enhancement = useEnhancement(session, stage, document?.document.revision ?? null, onPreview);
  const activity = useResource(String(view.execution.revision), (signal) => getActivity(session, signal));
  const [run, setRun] = useState<Awaited<ReturnType<typeof getRun>>['run'] | null>(null);
  useEffect(() => {
    if (!runId) return;
    const request = new AbortController();
    void getRun(session, runId, request.signal).then(({ run: record }) => {
      if (!request.signal.aborted && record.projectId === session.projectId && record.stage === stage && record.runId === runId) setRun(record);
    }, () => undefined);
    return () => request.abort();
  }, [session, runId, stage, workspace.sample]);

  const focusState = useCallback(() => {
    window.document.getElementById('studio-state-' + stage)?.focus({ preventScroll: true });
  }, [stage]);
  useEffect(focusState, [focusState]);

  async function keyed(signature: string, send: (key: string) => Promise<unknown>) {
    const key = keys.current.get(signature) ?? newKey();
    keys.current.clear();
    keys.current.set(signature, key);
    try {
      await send(key);
      keys.current.delete(signature);
    } catch (failure) {
      // A lost response may have committed. A retry with identical inputs uses the original key.
      if (failure instanceof StageApiError && failure.status >= 400 && failure.status < 500) keys.current.delete(signature);
      if (failure instanceof StageApiError && failure.code === 'REVISION_CONFLICT') workspace.refresh();
      throw failure;
    }
  }

  async function act(action: ActionId) {
    if (activeRequest.current) return;
    activeRequest.current = true;
    setPending(action);
    setActionError('');
    const revision = view.execution.revision;
    try {
      if (action === 'start' || action === 'continue') {
        await keyed('start:' + revision, (key) => startStage(session, stage, revision, key, model));
      } else if (action === 'export') {
        download(session.projectId + '-' + stage + '.md', await exportDocument(session, stage));
      } else if (action === 'approve') {
        if (view.document) await approveStage(session, stage, view.document.revision);
      } else {
        await keyed(action + ':' + revision, (key) => runStageCommand(session, stage, action, revision, key));
      }
      workspace.refresh();
      if (action !== 'export') focusState();
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      activeRequest.current = false;
      setPending(null);
    }
  }

  return (
    <div className="studio-grid">
      <div className="studio-primary">
        <StageStateView view={view} role={session.role} pending={pending} error={actionError} onAction={(action) => void act(action)}
          run={run?.runId === runId ? run : null} facts={context?.data?.items.map(({ key }) => key) ?? []} />
        {runId && capabilities && <RunIntelligence key={runId} runId={runId} view={view} session={session}
          capabilities={capabilities} refresh={workspace.refresh} draft={draft.instructions[runId] ?? ''}
          onDraft={(instruction) => updateDraft((current) => ({ ...current, instructions: { ...current.instructions, [runId]: instruction } }))}
          receipt={draft.receipt?.runId === runId ? draft.receipt.value : undefined}
          onReceipt={(value) => updateDraft((current) => ({ ...current, receipt: { runId, value } }))} />}
        {!runId && draft.receipt && <p className="work-note">Last instruction receipt: {
          { queued: 'Queued before the run ended. Delivery is unconfirmed.', applied: 'Applied.', discarded: 'Discarded.' }[draft.receipt.value.status]}</p>}
        {view.document && (!document || record?.error) && (
          <p className="work-note" role="status">{record?.error ?? 'Loading the saved document…'}{' '}
            {record?.error && <button type="button" className="studio-link" onClick={refreshDocument}>Try again</button>}
          </p>
        )}
        <ArtifactWorkspace view={view} document={document} canWrite={canWrite}
          preview={preview} enhancing={enhancement.busy} onEnhance={onPreview ? enhancement.run : undefined}
          enhancementStatus={enhancement.busy ? 'Preparing an enhancement…'
            : preview && preview.documentRevision === document?.document.revision ? 'Enhanced draft for comparison. The original is unchanged.' : ''}
          enhancementError={enhancement.error}
          onSave={async (section, revision, body) => {
            try {
              await editSection(session, stage, section, revision, body);
            } catch (failure) {
              if (failure instanceof StageApiError && failure.code === 'REVISION_CONFLICT') refreshDocument();
              throw failure;
            }
            refreshDocument();
          }}
          loadRevision={(revision) => getDocumentRevision(session, stage, revision)}
          onRegenerate={async (section, revision) => {
            await regenerateSection(session, stage, section, revision, model);
            workspace.refresh();
          }}
          onResolve={async (keep) => {
            await resolveConflict(session, stage, keep);
            refreshDocument();
          }} />
      </div>
      <aside className="studio-secondary" aria-label="Stage details">
        <CollaboratorPanel key={runId ?? 'idle'} view={view} canAnswer={canWrite} draft={draft.answers}
          onDraft={(key, value) => updateDraft((current) => ({ ...current, answers: { ...current.answers, [key]: value } }))}
          onAnswer={async (answers) => {
            await keyed('input:' + view.execution.revision + ':' + JSON.stringify(answers),
              (key) => provideInput(session, stage, view.execution.revision, answers, key));
            updateDraft((current) => ({ ...current, answers: {} }));
            workspace.refresh();
          }} />
        <details className="work-details studio-more">
          <summary>Context, evidence and activity</summary>
          <Inspector view={view} document={document} context={context?.data ?? null}
            loadSourceRevision={(sourceStage, revision) => getDocumentRevision(session, sourceStage, revision)} />
          <ActivityPanel stage={stage} activity={activity?.data ?? null} />
        </details>
      </aside>
    </div>
  );
}

/**
 * One enhancement request per stage revision, against the local enhancement model. Aborted when the
 * revision changes or the stage closes, so a late reply never lands on newer content.
 */
function useEnhancement(session: RuntimeSession, stage: LifecycleStage, revision: number | null,
  onPreview: PreviewProps['onPreview']) {
  const [state, setState] = useState<{ key: string; busy: boolean; error: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  const key = stage + ':' + revision;
  useEffect(() => () => { request.current?.abort(); request.current = null; }, [key]);
  const current = state?.key === key ? state : null;
  const run = () => {
    if (request.current || revision === null || !onPreview) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ key, busy: true, error: '' });
    enhanceDocument(session, stage, revision, controller.signal).then(
      (result) => { if (!controller.signal.aborted) { onPreview(stage, result); setState({ key, busy: false, error: '' }); } },
      (failure: unknown) => { if (!controller.signal.aborted) setState({ key, busy: false, error: errorMessage(failure) }); },
    ).finally(() => { if (request.current === controller) request.current = null; });
  };
  return { busy: current?.busy ?? false, error: current?.error ?? '', run };
}

function ConnectionStatus({ workspace, refresh }: { workspace: ReturnType<typeof useWorkspace>; refresh: () => void }) {
  const seconds = workspace.retryInMs === null ? null : Math.round(workspace.retryInMs / 1000);
  return (
    <div className="connection-status" role="status">
      <p>
        <strong>Lost contact with the workflow service.</strong> Saved work is safe.{' '}
        {workspace.pending ? 'Trying again now…' : seconds !== null && `Userly will try again in about ${seconds} ${seconds === 1 ? 'second' : 'seconds'}, or as soon as this device is back online.`}
      </p>
      <p className="connection-detail">{workspace.error}</p>
      <button type="button" className="studio-link" disabled={workspace.pending} onClick={refresh}>Try now</button>
    </div>
  );
}

export function StageWorkspace({ session, onSession, section, studyId, previews, onPreview }: {
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void;
  section?: string; onNotice: (text: string) => void; studyId?: string;
  previews?: Partial<Record<LifecycleStage, EnhancementResponse>>; onPreview?: PreviewProps['onPreview'];
}) {
  const parsed = lifecycleStage.safeParse(section);
  const stage: LifecycleStage = parsed.success ? parsed.data : 'ideation';
  return (
    <div className="project-page studio-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="spark" size={25} /></span>
        <div><h1>Documentation stages</h1>
          <p>Prepare and review documents for each stage of your research.</p></div>
      </header>
      {session
        ? <ConnectedStudio key={session.connectionId} session={session} stage={stage} onSession={onSession}
          preview={previews?.[stage]} onPreview={onPreview} />
        : (
          <section className="empty-panel" aria-labelledby="docs-offline-heading">
            <h2 id="docs-offline-heading">Documentation needs the workflow service</h2>
            <p>Each stage prepares a research document and keeps its revisions in the workflow service.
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
