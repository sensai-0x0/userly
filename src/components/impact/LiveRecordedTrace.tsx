import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { withViewTransition } from '@src/research/impact-motion';
import {
  getImpactStep, getImpactTrace, getRelationships, type ImpactStepDetail, type Relationships,
} from '@src/research/impact-client';
import { ArtifactChange } from './ArtifactChange';
import { DeliveryRecords, OutcomePanel } from './DeliveryOutcome';
import { kindLabel } from '@src/research/impact-view';
import type { RuntimeSession } from '@src/research/runtime-client';
import { errorMessage } from '@src/research/stage-client';
import type { ImpactTrace, TraceNode, TraceStep } from '@src/workflow/impact';
import type { Load } from './ImpactArea';
import { RecordedTrace } from './RecordedTrace';
import { ImpactActivity, StepAsk } from './StepIntelligence';

/** Artifacts whose links the service cannot assess: unresolved inputs or a loop. */
function unsupportedReasons(relationships: Relationships | null): Map<string, string> {
  const reasons = new Map<string, string>();
  for (const { artifactId, input } of relationships?.unresolved ?? []) reasons.set(artifactId, 'It cites ' + input + ', which is not in this project.');
  for (const cycle of relationships?.cycles ?? []) for (const id of cycle) reasons.set(id, 'It is part of a loop of references: ' + cycle.join(' → ') + '.');
  return reasons;
}

/** Where an artifact opens: the existing workflow-service lineage view. */
export const artifactHref = (id: string) => '#settings/workflow/artifacts/' + encodeURIComponent(id);

/**
 * The recorded trace for the connected project. One request per session and refresh;
 * an aborted or superseded request never updates the view, so switching projects or
 * credentials cannot show another project's trace.
 */
export function LiveRecordedTrace({ session, focusStep }: { session: RuntimeSession; focusStep?: TraceStep }) {
  const [refresh, setRefresh] = useState(0);
  const [load, setLoad] = useState<Load<ImpactTrace>>({ status: 'loading' });
  useEffect(() => {
    const request = new AbortController();
    setLoad((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }));
    getImpactTrace(session, request.signal).then(
      (value) => {
        if (!request.signal.aborted) withViewTransition(() => flushSync(() => setLoad({ status: 'ready', value })));
      },
      (error: unknown) => { if (!request.signal.aborted) setLoad({ status: 'error', message: errorMessage(error) }); },
    );
    return () => request.abort();
  }, [session, refresh]);

  const [relationships, setRelationships] = useState<Relationships | null>(null);
  useEffect(() => {
    const request = new AbortController();
    getRelationships(session, request.signal).then(
      (value) => { if (!request.signal.aborted) setRelationships(value); },
      () => { if (!request.signal.aborted) setRelationships(null); },
    );
    return () => request.abort();
  }, [session, refresh]);
  const unsupported = unsupportedReasons(relationships);

  const again = <button type="button" className="button-quiet" onClick={() => setRefresh((value) => value + 1)}>Refresh</button>;
  if (load.status === 'error') {
    return (
      <section className="recorded-empty" aria-labelledby="recorded-error-heading">
        <h2 id="recorded-error-heading">Recorded trace</h2>
        <p role="alert" className="recorded-error">{load.message}</p>
        <div>{again}</div>
      </section>
    );
  }
  if (load.status !== 'ready') return <p className="work-note" role="status">Loading the recorded trace…</p>;
  return (
    <div className="recorded-area">
      <RecordedTrace trace={load.value} focusStep={focusStep} artifactHref={artifactHref} commandHref="#settings/workflow/commands"
        source={'Workflow service · ' + session.projectId + (session.mode === 'research' ? ' (research, read-only)' : '')}
        renderDetail={(node) => (
          <>
            {node.step === 'delivery' && <DeliveryRecords session={session} revision={load.value.revision} />}
            {node.step === 'outcome' && (
              <OutcomePanel session={session} revision={load.value.revision} onRecorded={() => setRefresh((value) => value + 1)} />
            )}
            <StepLineage session={session} node={node} revision={load.value.revision} />
            {node.artifacts.map((artifact) => (
              <ArtifactChange key={artifact.id + ':' + load.value.revision} session={session} artifact={artifact}
                unsupported={unsupported.get(artifact.id) ?? null} artifactHref={artifactHref} commandHref="#settings/workflow/commands" />
            ))}
            <StepAsk key={load.value.revision} session={session} trace={load.value} node={node} artifactHref={artifactHref} />
          </>
        )} />
      <div>{again}</div>
      <ImpactActivity session={session} revision={load.value.revision} />
    </div>
  );
}

/** Lineage of every artifact on one step, loaded on request from `GET /impact/:step`. */
function StepLineage({ session, node, revision }: { session: RuntimeSession; node: TraceNode; revision: number }) {
  const [load, setLoad] = useState<Load<ImpactStepDetail>>({ status: 'idle' });
  useEffect(() => setLoad({ status: 'idle' }), [revision]);
  if (!node.artifacts.length) return null;
  if (load.status === 'idle' || load.status === 'error') {
    return (
      <div className="recorded-lineage">
        {load.status === 'error' && <p role="alert" className="recorded-error">{load.message}</p>}
        <button type="button" className="trace-action" onClick={() => {
          setLoad({ status: 'loading' });
          getImpactStep(session, node.step).then(
            (value) => setLoad({ status: 'ready', value }),
            (error: unknown) => setLoad({ status: 'error', message: errorMessage(error) }),
          );
        }}>Show what these artifacts use and feed</button>
      </div>
    );
  }
  if (load.status === 'loading') return <p className="work-note" role="status">Loading lineage…</p>;
  return (
    <div className="recorded-lineage">
      {load.value.lineage.map((entry) => (
        <div key={entry.artifactId}>
          <h4><a href={artifactHref(entry.artifactId)}>{entry.artifactId}</a></h4>
          <p>Uses {entry.inputs.length ? entry.inputs.map((item) => kindLabel(item.kind)).join(', ') : 'no recorded inputs'}.
            {' '}Feeds {entry.dependents.length ? entry.dependents.map((item) => kindLabel(item.kind)).join(', ') : 'nothing yet'}.
            {entry.unresolvedInputs.length > 0 && ' ' + entry.unresolvedInputs.length + ' input(s) cannot be resolved.'}</p>
        </div>
      ))}
    </div>
  );
}
