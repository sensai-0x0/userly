import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getDelivery, getOutcomes, recordOutcome, type DeliveryView, type OutcomesView } from '@src/research/impact-client';
import { measurementFrom, nextIteration, outcomeHeadline, targetText, uncertainty, type MeasurementFields } from '@src/research/impact-outcome-view';
import { kindLabel } from '@src/research/impact-view';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage, newKey } from '@src/research/stage-client';
import type { Load } from './ImpactArea';

function useLoad<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]): Load<T> {
  const [load, setLoad] = useState<Load<T>>({ status: 'loading' });
  useEffect(() => {
    const request = new AbortController();
    setLoad({ status: 'loading' });
    fetcher(request.signal).then(
      (value) => { if (!request.signal.aborted) setLoad({ status: 'ready', value }); },
      (error: unknown) => { if (!request.signal.aborted) setLoad({ status: 'error', message: errorMessage(error) }); },
    );
    return () => request.abort();
  }, deps);
  return load;
}

/** Recorded delivery for the Delivery step (v1.1 FE-05). Manual records only; no tracker is connected. */
export function DeliveryRecords({ session, revision }: { session: RuntimeSession; revision: number }) {
  const load = useLoad<DeliveryView>((signal) => getDelivery(session, signal), [session, revision]);
  if (load.status === 'loading') return <p role="status" className="work-note">Loading delivery records…</p>;
  if (load.status === 'error') return <p className="recorded-reason">{load.message}</p>;
  const { records, pinnedCommit } = load.status === 'ready' ? load.value : { records: [], pinnedCommit: null };
  return (
    <section className="delivery-records" aria-label="Delivery records">
      <h4>Delivery records</h4>
      {pinnedCommit && <p>Research pinned the code at <code>{pinnedCommit.slice(0, 12)}</code>.</p>}
      {records.length === 0 ? <p className="recorded-reason">No handoff, build or deployment is recorded yet.</p> : (
        <ul>
          {records.map((record) => (
            <li key={record.id}>
              <strong>{kindLabel(record.kind)}</strong>
              {record.commit && <> at <code>{record.commit.slice(0, 12)}</code></>}
              {record.environment && <> in {record.environment}</>}
              {record.url && <> · <a href={record.url} rel="noreferrer noopener" target="_blank">{record.url}</a></>}
              {' · '}{record.reviewed ? 'Reviewed' : 'Not reviewed'}
              {record.changedPaths.length > 0 && <span className="recorded-reason"> {record.changedPaths.length} changed path{record.changedPaths.length === 1 ? '' : 's'}.</span>}
              {record.verification.length > 0 && (
                <span className="recorded-reason"> Checks: {record.verification.map((check) => check.check + ' ' + check.outcome.replace('_', ' ')).join(', ')}.</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="recorded-reason">Progress in a delivery tracker (GitHub, Linear or Jira) is not connected, so only what is recorded here appears.</p>
    </section>
  );
}

/** Measured outcome (v1.1 FE-05): target, recorded values, uncertainty and the next research step. Never a causal claim. */
export function OutcomePanel({ session, revision, onRecorded }: { session: RuntimeSession; revision: number; onRecorded: () => void }) {
  // Measurements live outside the project body, so recording one does not change the project revision.
  const [reload, setReload] = useState(0);
  const load = useLoad<OutcomesView>((signal) => getOutcomes(session, signal), [session, revision, reload]);
  // After recording, focus moves to the updated reading so keyboard and screen-reader users hear the result (FE-06).
  const headline = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (reload > 0 && load.status === 'ready') headline.current?.focus();
  }, [reload, load.status]);
  if (load.status === 'loading') return <p role="status" className="work-note">Loading outcomes…</p>;
  if (load.status === 'error') return <p className="recorded-reason">{load.message}</p>;
  if (load.status !== 'ready') return null;
  const view = load.value;
  const next = nextIteration(view);
  const limits = uncertainty(view);
  return (
    <section className="outcome-panel" aria-label="Outcome measurements">
      <h4 ref={headline} tabIndex={-1}>{outcomeHeadline(view)}</h4>
      {view.target && <p>Target from the reviewed experiment: {targetText(view.target)}</p>}
      {view.measurements.length > 0 && (
        <ul aria-label="Recorded measurements">
          {view.measurements.map((item) => (
            <li key={item.id}>{item.metric}: <strong>{item.value}</strong> for {item.period.from.slice(0, 10)} to {item.period.to.slice(0, 10)} ({item.source === 'manual' ? 'entered by hand' : 'synthetic fixture'})</li>
          ))}
        </ul>
      )}
      {view.status !== 'NO_TARGET' && view.measurements.length > 0 && (
        <p className="outcome-claim"><span className="step-answer-kind">Association, not cause</span> {view.claim}</p>
      )}
      {limits.length > 0 && <div><p className="recorded-reason">What limits this reading:</p><ul>{limits.map((line) => <li key={line}>{line}</li>)}</ul></div>}
      {next && <p>{next.text} <a href={next.href}>{next.label}</a></p>}
      {session.role === 'author' && session.mode === 'fixture' && view.target && (
        <MeasurementForm session={session} metric={view.target.metric} onRecorded={() => { setReload((value) => value + 1); onRecorded(); }} />
      )}
    </section>
  );
}

function MeasurementForm({ session, metric, onRecorded }: { session: RuntimeSession; metric: string; onRecorded: () => void }) {
  const [fields, setFields] = useState<MeasurementFields>({ metric, value: '', from: '', to: '', limitations: '' });
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (name: keyof MeasurementFields) => (event: { target: { value: string } }) => setFields({ ...fields, [name]: event.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const built = measurementFrom(fields, newKey('outcome'));
    if ('problems' in built) { setProblems(built.problems); return; }
    setSaving(true);
    try {
      await recordOutcome(session, built.input);
      setProblems([]);
      setFields({ metric, value: '', from: '', to: '', limitations: '' });
      onRecorded();
    } catch (error) {
      setProblems([errorMessage(error)]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="outcome-form" onSubmit={submit} aria-label="Record a measurement">
      <p className="recorded-reason">Record a value you measured. It is kept as association with this change, never as its cause.</p>
      <div className="fields">
        <label>Metric<input value={fields.metric} onChange={set('metric')} /></label>
        <label>Measured value<input inputMode="decimal" value={fields.value} onChange={set('value')} /></label>
        <label>Period start<input type="date" value={fields.from} onChange={set('from')} /></label>
        <label>Period end<input type="date" value={fields.to} onChange={set('to')} /></label>
      </div>
      <label>Limitations (one per line)<textarea rows={2} value={fields.limitations} onChange={set('limitations')} /></label>
      {problems.length > 0 && <ul role="alert" className="recorded-error">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      <button type="submit" className="button-primary" disabled={saving}>{saving ? 'Recording…' : 'Record measurement'}</button>
    </form>
  );
}
