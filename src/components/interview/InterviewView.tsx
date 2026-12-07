import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { actOnProposal, getInterview, sendTurn } from '@src/research/interview-client';
import {
  initialInterviewUi, interviewUiReducer, needsOpening, railItems, unseenFor, type InterviewUi,
} from '@src/research/interview';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, newKey } from '@src/research/stage-client';
import type { InputMode, InterviewIntent, InterviewProposal, InterviewView as View } from '@src/workflow/interview';
import { lifecycleStage, type LifecycleStage } from '@src/workflow/lifecycle';
import { Icon } from '../ui/Icon';
import { StudioConnect } from '../workspace/StudioConnect';
import { ConnectTools } from './ConnectTools';
import { Conversation } from './Conversation';
import { PhaseCanvas } from './PhaseCanvas';
import { PhaseRail } from './PhaseRail';
import { useVoice } from './useVoice';

function selectedStage(section: string | undefined, view: View | null): LifecycleStage {
  const parsed = lifecycleStage.safeParse(section);
  if (parsed.success) return parsed.data;
  return view?.turns.at(-1)?.stage ?? 'ideation';
}

/** Mark updates seen once their phase is opened, keeping the "updated" arrow for this visit only. */
function useSeenUpdates(session: RuntimeSession, ui: InterviewUi, stage: LifecycleStage, onProposal: (proposal: InterviewProposal) => void) {
  const [arrowIds, setArrowIds] = useState<ReadonlySet<string>>(new Set());
  const inFlight = useRef(new Set<string>());
  useEffect(() => { setArrowIds(new Set()); }, [stage]);
  useEffect(() => {
    if (!ui.view) return;
    const unseen = unseenFor(ui.view, stage).filter(({ id }) => !inFlight.current.has(id));
    if (unseen.length === 0) return;
    setArrowIds((current) => new Set([...current, ...unseen.map(({ id }) => id)]));
    for (const proposal of unseen) {
      inFlight.current.add(proposal.id);
      actOnProposal(session, proposal, 'seen').then(onProposal, () => undefined).finally(() => inFlight.current.delete(proposal.id));
    }
  }, [ui.view, stage, session, onProposal]);
  return arrowIds;
}

function ConnectedInterview({ session, section, onDisconnect }: { session: RuntimeSession; section?: string; onDisconnect: () => void }) {
  const [ui, dispatch] = useReducer(interviewUiReducer, initialInterviewUi);
  const [loadError, setLoadError] = useState('');
  const stage = selectedStage(section, ui.view);
  const connecting = section === 'connect';

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      dispatch({ type: 'loaded', view: await getInterview(session, signal) });
      setLoadError('');
    } catch (failure) {
      if (!signal?.aborted) setLoadError(errorMessage(failure));
    }
  }, [session]);

  useEffect(() => {
    const request = new AbortController();
    void load(request.signal);
    return () => request.abort();
  }, [load]);

  // A retry of the same failed answer reuses its idempotency key, so if the first attempt did reach
  // the server, the retry replays it instead of recording the answer twice.
  const retry = useRef<{ fingerprint: string; key: string } | null>(null);
  const send = useCallback(async (intent: InterviewIntent, text: string, inputMode: InputMode) => {
    dispatch({ type: 'sending', stage, text, intent, inputMode });
    const fingerprint = JSON.stringify([stage, intent, text, inputMode]);
    const key = retry.current?.fingerprint === fingerprint ? retry.current.key : newKey('turn');
    try {
      dispatch({ type: 'replied', response: await sendTurn(session, { stage, intent, text, inputMode }, key) });
      retry.current = null;
      void load();
      return true;
    } catch (failure) {
      retry.current = { fingerprint, key };
      dispatch({ type: 'failed', message: errorMessage(failure) });
      return false;
    }
  }, [session, stage, load]);

  // A phase with no turns opens with the interviewer's first question, once per visit.
  const opened = useRef(new Set<LifecycleStage>());
  useEffect(() => {
    if (connecting || !ui.view || ui.sending || !needsOpening(ui.view, stage) || opened.current.has(stage)) return;
    opened.current.add(stage);
    void send('open', '', 'typed');
  }, [connecting, ui.view, ui.sending, stage, send]);

  const voice = useVoice(session, ui.view?.transcription.available ?? false);
  const onProposal = useCallback((proposal: InterviewProposal) => dispatch({ type: 'proposal', proposal }), []);
  const arrowIds = useSeenUpdates(session, ui, stage, onProposal);

  async function resolve(proposal: InterviewProposal, action: 'accept' | 'dismiss') {
    try {
      onProposal(await actOnProposal(session, proposal, action));
    } catch (failure) {
      throw new Error(errorMessage(failure));
    }
    void load();
  }

  if (!ui.view) {
    return loadError
      ? <div className="connection-status" role="status"><p><strong>Could not open the interview.</strong> {loadError}</p>
        <button type="button" className="studio-link" onClick={() => void load()}>Try again</button></div>
      : <p className="work-note" role="status">Opening the interview…</p>;
  }

  return (
    <div className="interview">
      <div className="studio-toolbar">
        <p>Project <strong>{session.projectId}</strong></p>
        <button type="button" className="studio-link" onClick={onDisconnect}>Disconnect</button>
      </div>
      {loadError && <p className="work-note" role="status">Showing the last loaded state. {loadError}</p>}
      <PhaseRail items={railItems(ui.view, connecting ? null : stage)} connecting={connecting} />
      {connecting ? <ConnectTools view={ui.view} /> : (
      <div className="interview-grid">
        <Conversation view={ui.view} stage={stage} sending={ui.sending} error={ui.error} onSend={send}
          onOpen={needsOpening(ui.view, stage) && !ui.sending ? () => void send('open', '', 'typed') : undefined} voice={voice} />
        <PhaseCanvas view={ui.view} stage={stage} fresh={ui.fresh} arrowIds={arrowIds} onResolve={resolve} />
      </div>
      )}
    </div>
  );
}

/** New projects start here: a conversation, phase by phase, that fills each phase brief as you go. */
export function InterviewView({ session, onSession, section, studyId }: {
  session: RuntimeSession | null; onSession: (session: RuntimeSession | null) => void; section?: string; studyId?: string;
}) {
  return (
    <div className="project-page interview-page">
      <header className="view-heading">
        <span className="view-icon"><Icon name="cycle" size={24} /></span>
        <div><h1>Conversation</h1>
          <p>Talk it through, phase by phase. Every answer fills the phase brief, and later phases can propose updates to earlier ones.</p></div>
      </header>
      {session
        ? <ConnectedInterview key={session.projectId} session={session} section={section} onDisconnect={() => onSession(null)} />
        : (
          <section className="empty-panel interview-start" aria-labelledby="interview-start-heading">
            <h2 id="interview-start-heading">Start a new project</h2>
            <p>A research agent asks what you have settled on in each phase. Answer in a word or a paragraph. However much you
              write, it pulls out what it can, offers suggestions when you are unsure, and never treats a guess as a fact.</p>
            <StudioConnect onConnect={onSession} studyId={studyId} defaultCreate />
          </section>
        )}
    </div>
  );
}
