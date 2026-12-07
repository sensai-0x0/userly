import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { currentPrompt, nextStage, patchChips, stageLabel, stageTurns, type PendingTurn } from '@src/research/interview';
import type { InputMode, InterviewIntent, InterviewTurn, InterviewView } from '@src/workflow/interview';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import { Icon } from '../ui/Icon';

export type Send = (intent: InterviewIntent, text: string, inputMode: InputMode) => Promise<boolean>;

interface ConversationProps {
  view: InterviewView;
  stage: LifecycleStage;
  sending: PendingTurn | null;
  error: string | null;
  onSend: Send;
  /** Offered when the phase has not opened yet, for example after a failed first question. */
  onOpen?: () => void;
}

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
export function Conversation({ view, stage, sending, error, onSend, onOpen }: ConversationProps) {
  const [draft, setDraft] = useState('');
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

  async function submit(intent: InterviewIntent, text: string, inputMode: InputMode) {
    if (busy) return;
    const typed = intent === 'answer' && inputMode === 'typed';
    if (typed) setDraft('');
    const ok = await onSend(intent, text, inputMode);
    // A failed send gives the words back, so nothing the person wrote is lost.
    if (!ok && typed) setDraft(text);
    input.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) void submit('answer', draft.trim(), 'typed');
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (draft.trim()) void submit('answer', draft.trim(), 'typed');
    }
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
        </ul>
        <form className="composer-form" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="interview-answer">Your answer</label>
          <textarea id="interview-answer" ref={input} rows={2} value={draft} maxLength={8000} aria-describedby={hintId}
            placeholder={asks ? 'Answer in a word or a paragraph…' : 'Anything to change? Start with the topic, e.g. “Audience: …”'}
            onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} />
          <button type="submit" className="composer-send" disabled={busy || !draft.trim()} aria-label="Send answer">
            <Icon name="arrow" size={17} />
          </button>
        </form>
        <p className="composer-hint" id={hintId}>Enter sends, Shift+Enter adds a line. Several topics at once work too: put “Audience: …” on its own line.</p>
        {error && <p className="work-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
