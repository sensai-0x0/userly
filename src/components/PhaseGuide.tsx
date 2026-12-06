import { type Phase, planVersion } from '@src/planning';
import { manifest } from 'virtual:research-plan';
import { Specifications } from './Specifications';
import { PhaseLinks } from './WorkspaceNavigation';

const entryPoints = {
  G01: '#studio/frame', G02: '#studio/artifacts/survey', G03: '#studio/artifacts/pmf',
  G04: '#studio/artifacts/usability', G05: '#studio/artifacts/live',
} as const;

export function PhaseGuide({ phase }: { phase: Phase }) {
  return (
    <div className="guide-page">
      <div className="page-heading">
        <div><h1>Research phase guide</h1><p className="page-lede">What each gate needs, what it produces and who reviews it.</p></div><span className="plan-version">Plan v{planVersion(manifest.version)}</span>
      </div>
      <PhaseLinks selected={phase.id} />
      <article className="phase-guide" aria-labelledby="phase-heading">
        <div className="phase-heading">
          <span className="gate-label">{phase.id}{phase.scope === 'Post-POC' && <> <span>{phase.scope}</span></>}</span>
          <h2 id="phase-heading">{phase.name}</h2><p>{phase.summary}</p>
        </div>
        <div className="phase-checklist">
          <section aria-labelledby="inputs-heading"><h3 id="inputs-heading">Required inputs</h3>
            <ul>{phase.inputs.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
          <section aria-labelledby="outputs-heading"><h3 id="outputs-heading">Expected deliverables</h3>
            <ul>{phase.outputs.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </div>
        <div className="review-note"><h3>Human review</h3><p>{phase.review}</p></div>
        <div className="phase-footer">
          <a href={entryPoints[phase.id]}>Open project workspace</a>
          <a href="#settings/plan/gates">Read gate policy</a>
          <a href={'#settings/evaluations/' + phase.id}>View {phase.id} evaluations</a>
        </div>
      </article>
      <Specifications key={phase.id} phase={phase} />
    </div>
  );
}
