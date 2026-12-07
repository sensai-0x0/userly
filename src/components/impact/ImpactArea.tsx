import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { withViewTransition } from '@src/research/impact-motion';
import {
  impactFixtureNames, impactFixturesEnabled, loadImpactFixture, type ImpactFixtureName,
} from '@src/research/impact-client';
import type { RuntimeSession } from '@src/research/runtime-client';
import type { Workspace } from '@src/research/workspace';
import { traceStep, type ImpactTrace, type TraceStep } from '@src/workflow/impact';
import { ImpactTrace as BrowserTrace } from '../ImpactTrace';
import { LiveRecordedTrace } from './LiveRecordedTrace';
import { RecordedTrace } from './RecordedTrace';

export type Load<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; message: string };

/** A step named by the route, when it is one of the canonical trace steps. */
export function focusStepOf(section: string | undefined): TraceStep | undefined {
  const parsed = traceStep.safeParse(section);
  return parsed.success ? parsed.data : undefined;
}

/**
 * Product impact area: the browser study trace, and the recorded trace from the
 * workflow service. Without a service the recorded trace explains what it needs; in
 * test and development builds it can preview validated synthetic fixtures.
 */
export function ImpactArea({ state, section, session }: { state: Workspace; section?: string; session: RuntimeSession | null }) {
  const focusStep = focusStepOf(section);
  return (
    <div className="impact-area">
      <BrowserTrace state={state} />
      {session
        ? <LiveRecordedTrace key={session.connectionId} session={session} focusStep={focusStep} />
        : <RecordedTraceSection focusStep={focusStep} />}
    </div>
  );
}

function RecordedTraceSection({ focusStep }: { focusStep?: TraceStep }) {
  const [fixture, setFixture] = useState<ImpactFixtureName | ''>('');
  const [load, setLoad] = useState<Load<ImpactTrace>>({ status: 'idle' });
  useEffect(() => {
    if (!fixture) {
      setLoad({ status: 'idle' });
      return;
    }
    let current = true;
    setLoad((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }));
    loadImpactFixture(fixture)
      .then((value) => { if (current) withViewTransition(() => flushSync(() => setLoad({ status: 'ready', value }))); })
      .catch((error: unknown) => { if (current) setLoad({ status: 'error', message: error instanceof Error ? error.message : 'The fixture could not be loaded.' }); });
    return () => { current = false; };
  }, [fixture]);

  return (
    <div className="recorded-area">
      {load.status !== 'ready' && (
        <section className="recorded-empty" aria-labelledby="recorded-empty-heading">
          <h2 id="recorded-empty-heading">Recorded trace</h2>
          <p>The recorded trace comes from the workflow service, where reviews, evidence and delivery are kept.
            {' '}<a href="#settings/workflow">Connect the workflow service</a> to see it.</p>
          {load.status === 'loading' && <p role="status">Loading the recorded trace…</p>}
          {load.status === 'error' && <p role="alert" className="recorded-error">{load.message}</p>}
        </section>
      )}
      {impactFixturesEnabled() && (
        <label className="recorded-fixture">
          Preview a synthetic fixture
          <select value={fixture} onChange={(event) => setFixture(event.target.value as ImpactFixtureName | '')}>
            <option value="">None</option>
            {impactFixtureNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
      )}
      {load.status === 'ready' && (
        <RecordedTrace trace={load.value} focusStep={focusStep} source={'Synthetic fixture “' + fixture + '”'} />
      )}
    </div>
  );
}
