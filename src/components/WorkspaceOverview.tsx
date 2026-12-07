import { useState, type CSSProperties } from 'react';
import { lanes, projectName, type ProjectProgress } from '@src/research/progress';
import { lifecycleSteps, type LifecycleStepId } from '@src/research/lifecycle-map';
import { draftKey, draftTypes, type Workspace } from '@src/research/workspace';
import { Icon } from './ui/Icon';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';
import { HelpTip } from './ui/Tooltip';

const draftsTip = 'Local drafts stay in this browser and are separate from authoritative workflow records.';

/** The home canvas shows only what the current project state makes relevant. */
export function WorkspaceOverview({ state, progress }: { state: Workspace; progress: ProjectProgress }) {
  return progress.started ? <ProjectHome state={state} progress={progress} /> : <Welcome />;
}

function Welcome() {
  const [openPhase, setOpenPhase] = useState<LifecycleStepId | null>(null);
  const openStep = lifecycleSteps.find((step) => step.id === openPhase);
  return (
    <div className="overview overview-new">
      <section className="overview-hero" aria-labelledby="overview-title">
        <div className="hero-copy">
          <h1 id="overview-title">Make better product decisions.</h1>
          <p>Frame one decision, pin the code behind it, and draft research that traces back to evidence.</p>
          <div className="hero-actions">
            <a className="button-primary" href="#studio/interview">Start a new project</a>
            <a className="button-quiet" href="#studio/frame">Start research</a>
            <a className="button-quiet" href="#studio/quick-start">Quick Start</a>
            <a className="button-quiet" href="#library/G01">Explore the workflow</a>
            <HelpTip label="About browser drafts">{draftsTip}</HelpTip>
          </div>
        </div>
      </section>
      <section className="overview-phases" aria-labelledby="overview-phases-heading">
        <div className="overview-heading">
          <h2 id="overview-phases-heading">How a study moves</h2>
          <p>Six steps, from the decision to what the shipped change taught you. Select a step to read what happens in it.</p>
        </div>
        <ol className="hero-lifecycle">
          {lifecycleSteps.map((step, index) => {
            const expanded = step.id === openPhase;
            return (
              <li key={step.id} data-open={expanded || undefined} style={{ '--lane': index } as CSSProperties}>
                <button type="button" className="hero-phase" aria-expanded={expanded} aria-controls="phase-description"
                  onClick={() => setOpenPhase(expanded ? null : step.id)}>
                  <span className="hero-dot" data-first={index === 0 || undefined} aria-hidden="true" />
                  <strong>{step.label}</strong>
                  <span>{step.question}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="phase-description" id="phase-description" role="region"
          aria-label={openStep ? openStep.label + ' description' : 'Phase description'} hidden={!openStep}>
          {openStep && (
            <div key={openStep.id} className="phase-description-body">
              <h3>{openStep.label}</h3>
              <p>{openStep.description}</p>
              <div className="phase-description-footer">
                <a className="phase-chip" href={'#library/' + openStep.gates[0]}>
                  {openStep.gates[0]}<span>{openStep.label} phase guide</span>
                </a>
                <a className="phase-more" href={'#studio/' + openStep.studioStage}>
                  Open documentation<Icon name="arrow" size={14} />
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ProjectHome({ state, progress }: { state: Workspace; progress: ProjectProgress }) {
  const { next } = progress;
  const recent = [...state.drafts].reverse().slice(0, 3);
  return (
    <div className="overview overview-project">
      <header className="project-greeting">
        <div>
          <h1>{projectName(state)}</h1>
          <p>{progress.settled} of {progress.total} steps have inputs{state.journey ? <>. Journey: {state.journey}</> : null}</p>
        </div>
        <HelpTip label="About browser drafts">{draftsTip}</HelpTip>
      </header>

      <div className="focus-row">
        {next ? (
          <section className="focus-card" aria-labelledby="focus-heading">
            <span className="focus-eyebrow"><StatusGlyph status="next" size={13} />{statusLabels.next}<span className="focus-gate">{next.gate}</span></span>
            <h2 id="focus-heading">{next.title}</h2>
            <p>{next.summary}</p>
            {next.stale && <p className="focus-warning"><Icon name="refresh" size={15} />{next.detail}</p>}
            <a className="button-primary" href={next.href}>{next.action}</a>
          </section>
        ) : (
          <section className="focus-card" aria-labelledby="focus-heading">
            <h2 id="focus-heading">Every proof-of-concept step has a draft</h2>
            <p>Review the drafts with participant evidence before any gate can pass.</p>
            <a className="button-primary" href="#studio/artifacts">Review drafts</a>
          </section>
        )}
        <MiniMap progress={progress} />
      </div>

      {recent.length > 0 && (
        <section className="recent-drafts" aria-labelledby="recent-heading">
          <div className="overview-heading">
            <h2 id="recent-heading">Recent drafts</h2>
            <a href="#studio/artifacts">All drafts</a>
          </div>
          <ul>
            {recent.map((draft) => {
              const current = draft.key === draftKey(state, draft.kind);
              return (
                <li key={draft.id}>
                  <a href={'#studio/artifacts/' + draft.kind}>
                    <Icon name="drafts" size={17} />
                    <strong>{draftTypes[draft.kind].title}</strong>
                    <span data-stale={!current || undefined}>{current ? 'Current inputs' : 'Inputs changed'}</span>
                    <time dateTime={draft.createdAt}>{new Date(draft.createdAt).toLocaleDateString()}</time>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function MiniMap({ progress }: { progress: ProjectProgress }) {
  return (
    <a className="mini-map" href="#knowledge">
      <span className="mini-map-title"><Icon name="map" size={17} />Intelligence map</span>
      <span className="sr-only">, {progress.settled} of {progress.total} steps have inputs.</span>
      <ol aria-hidden="true">
        {lanes.map((lane) => (
          <li key={lane.id}>
            <span className="mini-dots">
              {progress.stages.filter((stage) => stage.lane === lane.id).map((stage) => (
                <span key={stage.id} className="mini-dot" data-status={stage.status} />
              ))}
            </span>
            <small>{lane.name}</small>
          </li>
        ))}
      </ol>
      <span className="mini-map-cta">Open the full map<Icon name="chevron" size={14} /></span>
    </a>
  );
}
