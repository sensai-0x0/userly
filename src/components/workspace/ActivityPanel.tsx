import type { z } from 'zod';
import type { LifecycleStage } from '@src/workflow/lifecycle';
import type { activityResponse } from '@src/workflow/stage-http-contracts';

type Activity = z.output<typeof activityResponse>;

const stepLabel = {
  checkpoint: 'Saved checkpoint', gather_context: 'Gathered context', generate: 'Prepared draft', validate: 'Validated',
  repair: 'Repaired sections', persist: 'Saved revision', complete: 'Completed', retry_wait: 'Waited before retry',
} as const;

/** Observed run activity only: real steps, outcomes and durations. No estimated progress. */
export function ActivityPanel({ stage, activity }: { stage: LifecycleStage; activity: Activity | null }) {
  const runs = (activity?.runs ?? []).filter((run) => run.stage === stage).slice(-3).reverse();
  const records = (activity?.items ?? []).filter((item) => item.stage === stage).slice(-8).reverse();
  return (
    <section className="work-card studio-activity" aria-labelledby="studio-activity-heading">
      <div className="work-heading"><div><h2 id="studio-activity-heading">Activity</h2>
        <p>Recorded runs and state changes for this stage.</p></div></div>
      <div className="work-content">
        {!runs.length && !records.length && <p className="studio-muted">No activity yet.</p>}
        {runs.map((run) => (
          <div key={run.runId} className="studio-run">
            <p><strong>{run.operation === 'generate_document' ? 'Document run' : 'Section run'}</strong>{' '}
              · {run.status} · attempt {run.attempts} · {run.source === 'deterministic' ? 'templates' : run.provider}
              {run.error && <> · {run.error.message}</>}</p>
            {run.steps.length > 0 && (
              <ol className="studio-steps">{run.steps.map((step, index) => (
                <li key={index} data-outcome={step.outcome}>
                  {stepLabel[step.step]} — {step.outcome} ({step.durationMs} ms)
                </li>
              ))}</ol>
            )}
          </div>
        ))}
        {records.length > 0 && (
          <details className="work-details">
            <summary>State history ({records.length})</summary>
            <ol className="studio-list">{records.map((record) => (
              <li key={record.sequence}>
                {record.event.replaceAll('_', ' ').toLowerCase()}: {record.from.state} → {record.to.state}
                {' '}({record.to.reason.replaceAll('_', ' ').toLowerCase()}){record.code ? ' · ' + record.code : ''}
              </li>
            ))}</ol>
          </details>
        )}
      </div>
    </section>
  );
}
