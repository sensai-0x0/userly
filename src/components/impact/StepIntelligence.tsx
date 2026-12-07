import { useEffect, useRef, useState } from 'react';
import { askAllowed, askTasks, citationHref, contextSummary, failureMessages, pointKindLabels } from '@src/research/impact-ask';
import { askImpact, getImpactEvents } from '@src/research/impact-client';
import { actionLabel, stepLabel } from '@src/research/impact-view';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage } from '@src/research/stage-client';
import type { ImpactEventsResponse } from '@src/workflow/impact-events';
import type { IntelligenceResponse, IntelligenceTask } from '@src/workflow/impact-intelligence';
import type { ImpactTrace, TraceNode } from '@src/workflow/impact';
import type { Load } from './ImpactArea';

type Complete = Extract<IntelligenceResponse, { status: 'complete' }>;
/** The request's execution state, in the four-state vocabulary (ADR 0003). Cancelling is not an error. */
type Ask =
  | { state: 'INACTIVE'; note?: string }
  | { state: 'ACTIVE'; task: IntelligenceTask }
  | { state: 'FINISHED'; answer: Complete }
  | { state: 'ERROR'; task: IntelligenceTask; message: string };

/**
 * Ask about one step. The service answers from a bounded, redacted context; the answer
 * is untrusted, cites only records in that context, and is never saved.
 */
export function StepAsk({ session, trace, node, artifactHref }: {
  session: RuntimeSession; trace: ImpactTrace; node: TraceNode; artifactHref: (id: string) => string;
}) {
  const [ask, setAsk] = useState<Ask>({ state: 'INACTIVE' });
  const [previous, setPrevious] = useState<Complete | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const refused = askAllowed(session.role, session.mode);
  const context = contextSummary(trace, node);

  function run(task: IntelligenceTask) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (ask.state === 'FINISHED') setPrevious(ask.answer);
    setAsk({ state: 'ACTIVE', task });
    askImpact(session, node.step, task, trace.revision, controller.signal).then(
      (response) => {
        if (controller.signal.aborted) return;
        setAsk(response.status === 'complete'
          ? { state: 'FINISHED', answer: response }
          : { state: 'ERROR', task, message: failureMessages[response.code] ?? failureMessages.UNEXPECTED_ERROR });
      },
      (error: unknown) => { if (!controller.signal.aborted) setAsk({ state: 'ERROR', task, message: errorMessage(error) }); },
    );
  }

  function cancel() {
    request.current?.abort();
    setAsk({ state: 'INACTIVE', note: failureMessages.CANCELLED });
  }

  const shown = ask.state === 'FINISHED' ? ask.answer : previous;
  return (
    <section className="step-ask" aria-label={'Ask about ' + node.label}>
      <h4>Ask about this step</h4>
      {refused ? <p className="recorded-reason">{refused}</p> : (
        <>
          <div className="step-ask-tasks">
            {askTasks.map((task) => task.unavailable === null
              ? <button key={task.id} type="button" className="button-quiet" disabled={ask.state === 'ACTIVE'}
                onClick={() => run(task.id as IntelligenceTask)}>{task.label}</button>
              : <span key={task.id} className="step-ask-unavailable" title={task.unavailable}>{task.label}: not available. {task.unavailable}</span>)}
          </div>
          <details className="step-ask-context">
            <summary>What is sent</summary>
            <ul>{context.sent.map((line) => <li key={line}>{line}</li>)}</ul>
            <p>Never sent: {context.withheld.join(', ').toLowerCase()}.</p>
          </details>
          <p role="status" className="step-ask-state">
            {ask.state === 'INACTIVE' && (ask.note ?? 'Not asked yet.')}
            {ask.state === 'ACTIVE' && 'Asking the workflow service…'}
            {ask.state === 'FINISHED' && 'Answered. Untrusted: check each point against what it cites. Nothing was saved.'}
            {ask.state === 'ERROR' && ask.message}
          </p>
          {ask.state === 'ACTIVE' && <button type="button" className="button-quiet" onClick={cancel}>Cancel</button>}
          {ask.state === 'ERROR' && <button type="button" className="button-quiet" onClick={() => run(ask.task)}>Try again</button>}
          {shown && <Answer answer={shown} trace={trace} artifactHref={artifactHref} stale={ask.state !== 'FINISHED'} />}
        </>
      )}
    </section>
  );
}

function Answer({ answer, trace, artifactHref, stale }: { answer: Complete; trace: ImpactTrace; artifactHref: (id: string) => string; stale: boolean }) {
  return (
    <div className="step-answer" data-stale={stale}>
      {stale && <p className="recorded-reason">Previous answer</p>}
      <p><strong>{answer.output.summary}</strong></p>
      <ul>
        {answer.output.points.map((point, index) => (
          <li key={index}>
            <span className="step-answer-kind">{pointKindLabels[point.kind]}</span> {point.statement}
            {' '}<span className="step-answer-cites">Cites {point.cites.map((id, position) => {
              const href = citationHref(trace, id, artifactHref);
              return <span key={id}>{position > 0 && ', '}{href ? <a href={href}>{stepOrId(trace, id)}</a> : <code>{id}</code>}</span>;
            })}</span>
          </li>
        ))}
      </ul>
      {answer.output.suggestedActions.length > 0 && (
        <p>Suggested: {answer.output.suggestedActions.map(({ action }) => actionLabel(action)).join(', ')}.</p>
      )}
      <p className="recorded-source">{answer.source === 'model' ? 'Model: ' + answer.provider : 'Composed deterministically from recorded states'}{answer.truncatedContext ? ' · context was trimmed to its limit' : ''}</p>
    </div>
  );
}

function stepOrId(trace: ImpactTrace, id: string): string {
  return trace.nodes.some(({ step }) => step === id) ? stepLabel(trace, id as TraceNode['step']) : id;
}

/** Recorded activity for the project: committed commands mapped to steps, and recent documentation runs. */
export function ImpactActivity({ session, revision }: { session: RuntimeSession; revision: number }) {
  const [load, setLoad] = useState<Load<ImpactEventsResponse>>({ status: 'loading' });
  const [more, setMore] = useState<'idle' | 'loading' | string>('idle');
  useEffect(() => {
    const request = new AbortController();
    getImpactEvents(session, request.signal).then(
      (value) => { if (!request.signal.aborted) setLoad({ status: 'ready', value }); },
      (error: unknown) => { if (!request.signal.aborted) setLoad({ status: 'error', message: errorMessage(error) }); },
    );
    return () => request.abort();
  }, [session, revision]);

  /** The timeline pages forward through the journal with the service's cursor (FE-07). */
  function showMore(current: ImpactEventsResponse) {
    if (current.nextAfter === null) return;
    setMore('loading');
    getImpactEvents(session, undefined, current.nextAfter).then(
      (page) => {
        setLoad({ status: 'ready', value: { ...page, items: [...current.items, ...page.items], runs: current.runs } });
        setMore('idle');
      },
      (error: unknown) => setMore(errorMessage(error)),
    );
  }
  return (
    <section className="impact-activity" aria-labelledby="impact-activity-heading">
      <h3 id="impact-activity-heading">Recorded activity</h3>
      {load.status === 'error' && <p role="alert" className="recorded-error">{load.message}</p>}
      {load.status === 'loading' && <p role="status" className="work-note">Loading activity…</p>}
      {load.status === 'ready' && (load.value.items.length + load.value.runs.length === 0
        ? <p className="recorded-reason">Nothing is recorded yet.</p>
        : (
          <ol>
            {load.value.items.map((event) => (
              <li key={event.revision}>
                <time dateTime={event.at}>{event.at.slice(0, 10)}</time> · <span>Revision {event.revision}</span> <strong>{actionLabel(event.action)}</strong>
                {event.step && <> on <a href={'#impact/trace/' + event.step}>{event.step.replaceAll('_', ' ')}</a></>} by {event.actor}
                {event.stalePhases.length > 0 && <> · made {event.stalePhases.length} phase{event.stalePhases.length === 1 ? '' : 's'} stale</>}
              </li>
            ))}
            {load.value.runs.map((run) => (
              <li key={run.runId}>Documentation run for {run.stage}: {run.status} ({run.source === 'model' ? run.provider : 'deterministic templates'})</li>
            ))}
          </ol>
        ))}
      {load.status === 'ready' && load.value.nextAfter !== null && (
        <div className="impact-activity-more">
          <button type="button" className="button-quiet" disabled={more === 'loading'} onClick={() => showMore(load.value)}>
            {more === 'loading' ? 'Loading more…' : 'Show more activity'}
          </button>
          {more !== 'idle' && more !== 'loading' && <span role="alert" className="recorded-error">{more}</span>}
        </div>
      )}
    </section>
  );
}
