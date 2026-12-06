import { lanes, type ProjectProgress, type Stage } from '@src/research/progress';
import { dependenciesOf, impactOf, type Understanding } from '@src/research/intelligence';
import { Icon } from './ui/Icon';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';

/** What the focused step needs, and what would need review if it changed. */
export function ImpactPanel({ stage, progress }: { stage: Stage | undefined; progress: ProjectProgress }) {
  if (!stage) {
    return <p className="impact-panel impact-idle">Point at or focus a step to see what it needs and what depends on it.</p>;
  }
  const needs = dependenciesOf(progress.stages, stage.id);
  const affects = impactOf(progress.stages, stage.id);
  return (
    <div className="impact-panel">
      <strong>{stage.title}</strong>
      <span>{needs.length ? `Needs ${needs.map((item) => item.title).join(', ')}.` : 'Needs nothing before it.'}</span>
      <span>{affects.length ? `If it changes, ${affects.length} ${affects.length === 1 ? 'step needs' : 'steps need'} review: ${affects.map((item) => item.title).join(', ')}.` : 'Nothing depends on it yet.'}</span>
    </div>
  );
}

/** The non-graph alternative: the same relationships as an ordered outline. */
export function MapOutline({ progress, onFocus }: { progress: ProjectProgress; onFocus: (id: string | null) => void }) {
  return (
    <ol className="map-outline">
      {lanes.map((lane) => (
        <li key={lane.id}>
          <h2 className="area-subhead">{lane.name} <span className="focus-gate">{lane.gate}</span></h2>
          <ul>
            {progress.stages.filter((stage) => stage.lane === lane.id).map((stage) => {
              const needs = progress.stages.filter((item) => stage.requires.includes(item.id));
              const feeds = progress.stages.filter((item) => item.requires.includes(stage.id));
              return (
                <li key={stage.id} data-status={stage.status}>
                  <a href={stage.href} onFocus={() => onFocus(stage.id)} onBlur={() => onFocus(null)}>
                    <StatusGlyph status={stage.status} size={13} />
                    <span className="sr-only">{stage.title}, {statusLabels[stage.status]}</span>
                    <span aria-hidden="true">{stage.title}</span>
                  </a>
                  <span className="outline-status">{statusLabels[stage.status]}</span>
                  <span className="outline-relations">
                    {needs.length > 0 && <>Needs {needs.map((item) => item.title).join(', ')}. </>}
                    {feeds.length > 0 && <>Feeds {feeds.map((item) => item.title).join(', ')}.</>}
                  </span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** What is known, missing, contradictory and changed, each one action away from its fix. */
export function UnderstandingRail({ understanding }: { understanding: Understanding }) {
  const { gaps, contradictions, changes, assumptions, evidence } = understanding;
  return (
    <div className="understanding">
      <section aria-labelledby="gaps-heading">
        <h2 id="gaps-heading">Gaps <span className="understanding-count">{gaps.length}</span></h2>
        {gaps.length ? <ul>{gaps.slice(0, 4).map((item) => <li key={item.id}><a href={item.href}>{item.title}</a><span>{item.detail}</span></li>)}</ul>
          : <p>No unknown holds up a step.</p>}
        {gaps.length > 4 && <p className="area-note">{gaps.length - 4} more in the <a href="#studio">Studio brief</a>.</p>}
      </section>
      <section aria-labelledby="contradictions-heading">
        <h2 id="contradictions-heading">Contradictions <span className="understanding-count">{contradictions.length}</span></h2>
        {contradictions.length ? <ul>{contradictions.map((item) => <li key={item.id} data-tone="hold"><a href={item.href}>{item.title}</a><span>{item.detail}</span></li>)}</ul>
          : <p>Saved work agrees with the brief and the pinned code.</p>}
      </section>
      <section aria-labelledby="beliefs-heading">
        <h2 id="beliefs-heading">Assumptions and evidence</h2>
        <div className="belief-columns">
          <div><h3>Assumptions <span className="assumption-tag">Untested</span></h3>
            {assumptions.length ? <ul>{assumptions.map((item) => <li key={item}>{item}</li>)}</ul> : <p>None recorded. <a href="#studio">Add them in the brief</a>.</p>}</div>
          <div><h3>Evidence</h3>
            {evidence.length ? <ul>{evidence.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p>None registered. Evidence arrives through research activities, which are not connected yet.</p>}</div>
        </div>
      </section>
      <section aria-labelledby="changes-heading">
        <h2 id="changes-heading">What changed</h2>
        {changes.length ? (
          <ol className="change-list">
            {changes.slice(0, 5).map((change) => (
              <li key={change.id}><time dateTime={change.at}>{new Date(change.at).toLocaleDateString()}</time><strong>{change.title}</strong><span>{change.detail}</span></li>
            ))}
          </ol>
        ) : <p>Nothing saved yet. Pinned code and drafts appear here as they are saved.</p>}
        <a className="map-graph-link" href="#knowledge/evidence"><Icon name="graph" size={16} />Trace goal to evidence in the graph</a>
      </section>
    </div>
  );
}
