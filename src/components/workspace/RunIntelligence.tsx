import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { enabledLlmMode, openRunStream, queueInstruction, type InstructionReceipt, type LlmCapabilities } from '@src/research/llm-client';
import { acceptRunEvent, emptyRunPreview, InvalidRunEvent, readRunEvents } from '@src/research/llm-events';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, newKey, StageApiError } from '@src/research/stage-client';
import type { LlmEvent } from '@src/workflow/llm-http-contracts';
import type { StageView } from '@src/workflow/stage-http-contracts';
import { reconnectDelayMs } from './view-model';

const idleTimeoutMs = 30_000;
const previewIntervalMs = 100;

function activityLabel(event: LlmEvent | null): string {
  switch (event?.type) {
    case 'run.started': return 'Run started.';
    case 'context.prepared': return 'Project context prepared.';
    case 'task.started': return 'A generation task started.';
    case 'artifact.created':
    case 'artifact.updated': return 'The service recorded a document revision.';
    case 'evidence.linked': return 'The service reported evidence links. Inspect the saved document for sources.';
    case 'approval.required': return 'Independent review is required.';
    case 'run.completed':
    case 'run.cancelled':
    case 'run.failed': return 'Checking the saved result…';
    default: return '';
  }
}

function useRunStream(session: RuntimeSession, view: StageView, runId: string, enabled: boolean, refresh: () => void) {
  const [preview, setPreview] = useState(emptyRunPreview);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'unavailable'>('connecting');

  useEffect(() => {
    if (!enabled) return;
    let current = emptyRunPreview;
    let request: AbortController | undefined;
    let nextAttempt: number | undefined;
    let renderTimer: number | undefined;
    let idleTimer: number | undefined;
    let failures = 0;
    let disposed = false;

    function publish() {
      if (renderTimer === undefined) {
        renderTimer = window.setTimeout(() => {
          renderTimer = undefined;
          if (!disposed) setPreview(current);
        }, previewIntervalMs);
      }
    }

    async function connect() {
      if (disposed || current.terminal) return;
      request = new AbortController();
      const signal = request.signal;
      const resetIdle = () => {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => request?.abort(), idleTimeoutMs);
      };
      resetIdle();
      let permanentlyUnavailable = false;
      try {
        const stream = await openRunStream(session, runId, current.cursor, signal);
        if (disposed) return;
        setStatus('connected');
        for await (const event of readRunEvents(stream, signal, resetIdle)) {
          if (disposed) return;
          if ('stage' in event.data && event.data.stage !== view.stage) continue;
          const accepted = acceptRunEvent(current, runId, event);
          if (accepted === current) continue;
          current = accepted;
          if (current.terminal) {
            setPreview(current);
            refresh();
            return;
          }
          failures = 0;
          publish();
        }
      } catch (failure) {
        permanentlyUnavailable = failure instanceof InvalidRunEvent ||
          (failure instanceof StageApiError && [400, 401, 403, 404, 409, 410, 501].includes(failure.status));
      } finally {
        window.clearTimeout(idleTimer);
      }
      if (disposed) return;
      // Only durable events can be replayed. Discard partial text before resuming from the cursor.
      current = { ...current, seen: current.cursor, text: '', taskId: null, truncated: false };
      setPreview(current);
      refresh();
      if (permanentlyUnavailable) {
        setStatus('unavailable');
      } else {
        setStatus('reconnecting');
        nextAttempt = window.setTimeout(() => { void connect(); }, reconnectDelayMs(failures++));
      }
    }

    void connect();
    return () => {
      disposed = true;
      request?.abort();
      window.clearTimeout(nextAttempt);
      window.clearTimeout(renderTimer);
      window.clearTimeout(idleTimer);
    };
  }, [session, view.stage, runId, enabled, refresh]);

  return { preview, status };
}

export function RunIntelligence({ session, view, runId, capabilities, refresh, draft, onDraft, receipt, onReceipt }: {
  session: RuntimeSession; view: StageView; runId: string; capabilities: LlmCapabilities; refresh: () => void;
  draft: string; onDraft: (value: string) => void;
  receipt: InstructionReceipt | undefined; onReceipt: (value: InstructionReceipt) => void;
}) {
  const enabled = enabledLlmMode(capabilities, session);
  const { preview, status } = useRunStream(session, view, runId, enabled && capabilities.streaming, refresh);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const request = useRef<{ text: string; key: string } | null>(null);
  const mounted = useRef(false);
  const label = useId();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || inFlight.current || preview.terminal) return;
    if (request.current?.text !== text) request.current = { text, key: newKey('instruction') };
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      const saved = await queueInstruction(session, runId, text, request.current.key);
      if (!mounted.current) return;
      onReceipt(saved);
      onDraft('');
      request.current = null;
    } catch (failure) {
      if (mounted.current) setError(errorMessage(failure));
    } finally {
      inFlight.current = false;
      if (mounted.current) setPending(false);
    }
  }

  const steering = capabilities.queuedInstructions && session.role === 'author' && !preview.terminal;
  const announcement = status === 'reconnecting' ? 'Reconnecting to run activity…' : status === 'unavailable'
    ? 'The run activity stream is unavailable. Checking saved workflow status.' : activityLabel(preview.lastEvent);
  if (!enabled || (!capabilities.streaming && !steering)) return null;
  return (
    <section className="work-card studio-intelligence" aria-labelledby={label}>
      <div className="work-heading"><div><h2 id={label}>Run activity</h2>
        {capabilities.mode === 'mock' && <p>Synthetic fixture</p>}</div></div>
      <div className="work-content">
        {capabilities.streaming && <p className="studio-muted" role="status">{announcement}</p>}
        {preview.text && (
          <section className="studio-preview" aria-label="Provisional draft">
            <h3 className="studio-subhead">Provisional draft</h3>
            <p>{preview.text}{preview.truncated ? '…' : ''}</p>
          </section>
        )}
        {steering && (
          <form onSubmit={(event) => void submit(event)} className="studio-instructions">
            <label htmlFor={label + '-draft'}>Instruction for the next supported step</label>
            <textarea id={label + '-draft'} className="studio-editor" value={draft} rows={3} maxLength={4000}
              disabled={pending} onChange={(event) => onDraft(event.target.value)} />
            <p className="studio-muted">Instructions wait for a delivery point in this run.</p>
            <div className="work-actions">
              <button type="submit" disabled={pending || !draft.trim()}>{pending ? 'Sending…' : 'Queue instruction'}</button>
            </div>
            {error && <p className="work-error" role="alert">{error}</p>}
          </form>
        )}
        {receipt && <p className="studio-muted" role="status">Instruction {receipt.sequence} · {
          { queued: 'Queued', applied: 'Applied', discarded: 'Discarded' }[receipt.status]}</p>}
      </div>
    </section>
  );
}
