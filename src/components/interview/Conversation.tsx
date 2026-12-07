import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { currentPrompt, nextStage, patchChips, stageLabel, stageTurns, type PendingTurn } from '@src/research/interview';
import type { InputMode, InterviewIntent, InterviewTurn, InterviewView } from '@src/workflow/interview';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import { Icon } from '../ui/Icon';
import type { Voice } from './useVoice';

export type Send = (intent: InterviewIntent, text: string, inputMode: InputMode) => Promise<boolean>;

interface ConversationProps {
  view: InterviewView;
  stage: LifecycleStage;
  sending: PendingTurn | null;
  error: string | null;
  onSend: Send;
  /** Offered when the phase has not opened yet, for example after a failed first question. */
  onOpen?: () => void;
  voice: Voice;
}

const voiceStatus = { requesting: 'Starting the microphone…', listening: 'Listening… speak naturally, then press stop to review.',
  transcribing: 'Transcribing what you said…' } as const;

const userNote: Partial<Record<InterviewIntent, string>> = { skip: 'Skipped this one', suggest: 'Asked for a suggestion' };

function Turn({ turn }: { turn: InterviewTurn }) {
  if (turn.role === 'user') {
    const note = userNote[turn.intent ?? 'answer'];
    return (
      <li className="turn turn-user" data-mode={turn.inputMode ?? undefined}>
        {note ? <p className="turn-note">{note}</p> : <p>{turn.text}</p>}
        {turn.inputMode === 'voice' && <span className="turn-meta">Spoken</span>}
      </li>
    );
  }
  const chips = patchChips(turn);
  return (
    <li className="turn turn-agent">
      <span className="turn-mark" aria-hidden="true"><Icon name="spark" size={14} /></span>
      <div>
        <p>{turn.text}</p>
        {chips.length > 0 && (
          <ul className="turn-chips" aria-label="What this answer changed">
            {chips.map((chip) => <li key={chip.key} data-tone={chip.tone}>{chip.text}</li>)}
          </ul>
        )}
      </div>
    </li>
  );
}

/** The interview transcript and composer. Typing, tapping a suggestion or skipping all count. */
export function Conversation({ view, stage, sending, error, onSend, onOpen, voice }: ConversationProps) {
  const [draft, setDraft] = useState('');
  // Words already in the box when speaking started; spoken words are appended after them.
  const voiceBase = useRef('');
  const [spoken, setSpoken] = useState(false);
  const { status: speechStatus, transcript, error: speechError } = voice.state;
  const recording = speechStatus === 'requesting' || speechStatus === 'listening';
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const turns = stageTurns(view, stage);
  const { asks, suggestions } = currentPrompt(view, stage);
  const next = asks === null ? nextStage(view, stage) : null;
  const busy = sending !== null;

  useEffect(() => {
    const element = log.current;
    if (!element) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ top: element.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [turns.length, busy]);

  // Spoken words appear in the box as they are heard, ready to review and send.
  useEffect(() => {
    if (!transcript) return;
    setDraft([voiceBase.current, transcript].filter(Boolean).join(' '));
    setSpoken(true);
  }, [transcript]);

  async function submit(intent: InterviewIntent, text: string, inputMode: InputMode) {
    if (busy || speechStatus === 'transcribing') return;
    // Whatever is in the box is what gets sent; late speech results must not refill it afterwards.
    if (recording) voice.cancel();
    const composed = intent === 'answer' && inputMode !== 'chip';
    if (composed) setDraft('');
    const ok = await onSend(intent, text, inputMode);
    // A failed send gives the words back, so nothing the person wrote or said is lost.
    if (!ok && composed) setDraft(text);
    if (ok && composed) setSpoken(false);
    input.current?.focus();
  }

  const sendDraft = () => { if (draft.trim()) void submit('answer', draft.trim(), spoken ? 'voice' : 'typed'); };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    sendDraft();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendDraft();
    }
  }

  function toggleVoice() {
    if (recording) {
      voice.stop();
      return;
    }
    voiceBase.current = draft.trim();
    voice.start();
  }

  return (
    <section className="conversation" aria-labelledby="conversation-heading">
      <header className="conversation-heading">
        <h2 id="conversation-heading">{stageLabel(stage)} interview</h2>
        <p>{view.provider.source === 'model' ? 'With ' + view.provider.name : 'Guided questions'}</p>
      </header>
      <div className="transcript" ref={log} tabIndex={0} role="log" aria-live="polite" aria-busy={busy} aria-label={stageLabel(stage) + ' conversation'}>
        <ol className="transcript-turns">
        {turns.map((turn) => <Turn key={turn.id} turn={turn} />)}
        {sending && sending.stage === stage && sending.intent !== 'open' && (
          <li className="turn turn-user turn-sending">
            {userNote[sending.intent] ? <p className="turn-note">{userNote[sending.intent]}</p> : <p>{sending.text}</p>}
          </li>
        )}
        </ol>
        {busy && <p className="turn turn-agent turn-thinking" role="status">Thinking about that…</p>}
      </div>
      {onOpen && turns.length === 0 && (
        <button type="button" className="work-primary conversation-open" onClick={onOpen}>Start the {stageLabel(stage)} interview</button>
      )}
      <div className="composer">
        <ul className="suggestions" aria-label="Quick answers">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button type="button" disabled={busy} onClick={() => void submit('answer', suggestion, 'chip')}>{suggestion}</button>
            </li>
          ))}
          {asks && <li><button type="button" className="suggestion-assist" disabled={busy} onClick={() => void submit('suggest', '', 'chip')}>
            <Icon name="spark" size={13} />Suggest for me</button></li>}
          {asks && <li><button type="button" className="suggestion-skip" disabled={busy} onClick={() => void submit('skip', '', 'chip')}>Skip</button></li>}
          {next && <li><a className="suggestion-next" href={'#studio/interview/' + next}>Continue to {stageLabel(next)}</a></li>}
          {asks === null && !next && turns.length > 0 && <li><a className="suggestion-next" href="#studio/interview/connect">Connect your tools</a></li>}
        </ul>
        <form className="composer-form" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="interview-answer">Your answer</label>
          <textarea id="interview-answer" ref={input} rows={2} value={draft} maxLength={8000} aria-describedby={hintId}
            placeholder={asks ? 'Answer in a word or a paragraph…' : 'Anything to change? Start with the topic, e.g. “Audience: …”'}
            onChange={(event) => { setDraft(event.target.value); if (!event.target.value.trim()) setSpoken(false); }} onKeyDown={onKeyDown} />
          {voice.support !== 'none' && (
            <button type="button" className="composer-mic" aria-pressed={recording} disabled={busy || speechStatus === 'transcribing'}
              aria-label={recording ? 'Stop speaking and review' : 'Talk instead of typing'} onClick={toggleVoice}>
              <Icon name={recording ? 'stop' : 'mic'} size={17} />
            </button>
          )}
          <button type="submit" className="composer-send" disabled={busy || speechStatus === 'transcribing' || !draft.trim()} aria-label="Send answer">
            <Icon name="arrow" size={17} />
          </button>
        </form>
        <p className="composer-hint" id={hintId}>
          {voice.support !== 'none' ? 'Type or speak. ' : ''}Enter sends, Shift+Enter adds a line. Several topics at once work too: put “Audience: …” on its own line.
        </p>
        <p className="composer-voice" role="status">{speechStatus in voiceStatus ? voiceStatus[speechStatus as keyof typeof voiceStatus] : ''}</p>
        {speechError && <p className="work-error" role="alert">{speechError}</p>}
        {error && <p className="work-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
