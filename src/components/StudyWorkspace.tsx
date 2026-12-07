import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { ApplyChange } from '@src/App';
import { lifecycleSummary } from '@src/research/lifecycle-map';
import type { ProjectProgress, Stage } from '@src/research/progress';
import { stepExperience } from '@src/research/step-state';
import { editFact, studyBrief, type Fact, type FactId } from '@src/research/study-brief';
import { updateBrief, type Workspace } from '@src/research/workspace';
import { Icon } from './ui/Icon';
import { StatusGlyph, statusLabels } from './ui/StatusGlyph';

/**
 * Studio workspace. The brief is the artifact: what is known, what is unknown,
 * and the next action. Selecting a fact opens an inspector that explains why it
 * matters and lets you edit it in place. Guidance is deterministic. Nothing runs
 * or is generated because the view opened.
 */
export function StudyWorkspace({ state, progress, apply }: { state: Workspace; progress: ProjectProgress; apply: ApplyChange }) {
  const brief = studyBrief(state, progress);
  const [selected, setSelected] = useState<FactId>(() => brief.questions[0]?.id ?? 'decision');
  // Focus moves to the inspector only after the user selects a fact, never on page load.
  const [userSelected, setUserSelected] = useState(false);
  const select = (id: FactId) => { setSelected(id); setUserSelected(true); };
  const fact = brief.facts.find((item) => item.id === selected) ?? brief.facts[0];
  // Show what is known and what matters now. Other unknowns wait behind one toggle.
  const [showAll, setShowAll] = useState(false);
  const relevant = new Set<FactId>([...brief.known, ...brief.questions].map((item) => item.id).concat(selected));
  const visibleFacts = showAll ? brief.facts : brief.facts.filter((item) => relevant.has(item.id));
  const hiddenCount = brief.facts.length - visibleFacts.length;
  // A fact that becomes known settles in once, so the change is visible where it happened.
  const knownBefore = useRef<Set<FactId> | null>(null);
  const knownNow = new Set(brief.known.map((item) => item.id));
  const emerged = knownBefore.current ? [...knownNow].filter((id) => !knownBefore.current!.has(id)) : [];
  useEffect(() => { knownBefore.current = knownNow; });
  const stageTitles = new Map(progress.stages.map((stage) => [stage.id, stage.title]));

  return (
    <div className="study">
      <header className="study-head">
        <p className="study-kicker">Objective</p>
        <h1>{brief.objective ?? 'Frame the decision this study informs'}</h1>
        <p className="study-meta">
          {brief.known.length} of {brief.facts.length} facts known
          {state.journey && <> · Journey: {state.journey}</>}
          <span className="study-authority">Browser draft</span>
          <a href="#studio/quick-start">Quick Start</a>
        </p>
      </header>

      <div className="study-grid">
        <div className="study-main">
          <NextAction progress={progress} questions={brief.questions} onSelect={select} />

          <section className="study-brief" aria-labelledby="brief-heading">
            <div className="study-section-head">
              <h2 id="brief-heading">What Userly knows</h2>
              <p>Select a fact to see why it matters and edit it.</p>
            </div>
            <ul className="fact-list">
              {visibleFacts.map((item) => (
                <li key={item.id}>
                  <button type="button" className="fact" aria-pressed={item.id === selected} data-known={item.known}
                    data-emerged={emerged.includes(item.id) || undefined}
                    onClick={() => select(item.id)}>
                    <span className="fact-label">{item.label}</span>
                    <span className="fact-value">{item.known ? item.value : 'Unknown'}</span>
                  </button>
                </li>
              ))}
            </ul>
            {(hiddenCount > 0 || showAll) && (
              <button type="button" className="studio-link fact-toggle" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show only what matters now' : `Show ${hiddenCount} more unknown ${hiddenCount === 1 ? 'fact' : 'facts'}`}
              </button>
            )}
          </section>

          {brief.assumptions.length > 0 && (
            <section className="study-assumptions" aria-labelledby="assumptions-heading">
              <h2 id="assumptions-heading">Assumptions to test</h2>
              <p className="area-note">These are beliefs, not findings. The PMF experiment tries to prove them wrong.</p>
              <ul>{brief.assumptions.map((item) => <li key={item}><span className="assumption-tag">Untested</span>{item}</li>)}</ul>
            </section>
          )}

          <Lifecycle progress={progress} />
        </div>

        <FactInspector key={fact.id + state.revision} fact={fact} state={state} stageTitles={stageTitles} apply={apply} focusOnMount={userSelected} />
      </div>
    </div>
  );
}

function StepDetail({ stage, progress }: { stage: Stage; progress: ProjectProgress }) {
  const detail = stepExperience(stage, progress);
  return (
    <li className="step-detail" data-state={detail.state}>
      <div className="step-detail-head">
        <strong>{stage.title}</strong>
        <span className="step-headline" data-status={stage.status}><StatusGlyph status={stage.status} size={12} />{detail.headline}</span>
      </div>
      <p>{detail.reason}</p>
      {detail.prerequisites.length > 0 && (
        <p className="step-needs">Needs:{' '}
          {detail.prerequisites.map((item, index) => (
            <span key={item.title}>{index > 0 && ', '}
              <a href={item.href}>{item.title}</a>{item.settled ? ' (done)' : ''}
            </span>
          ))}
        </p>
      )}
      <p className="step-output">Produces: {detail.output}</p>
      {/* The focus card already carries the next step's action, so it is not repeated here. */}
      {detail.action && stage.id !== progress.next?.id && <a className="step-action" href={detail.action.href}>{detail.action.label}</a>}
    </li>
  );
}

function NextAction({ progress, questions, onSelect }: { progress: ProjectProgress; questions: readonly Fact[]; onSelect: (id: FactId) => void }) {
  const { next } = progress;
  return (
    <section className="focus-card study-next" aria-labelledby="studio-next-heading">
      {next ? (
        <>
          <span className="focus-eyebrow"><StatusGlyph status="next" size={13} />{statusLabels.next}<span className="focus-gate">{next.gate}</span></span>
          <h2 id="studio-next-heading">{next.title}</h2>
          <p>{next.summary}</p>
          {next.stale && <p className="focus-warning"><Icon name="refresh" size={15} />{next.detail}</p>}
          <a className="button-primary" href={next.href}>{next.action}</a>
        </>
      ) : (
        <>
          <h2 id="studio-next-heading">Every proof-of-concept step has a draft</h2>
          <p>Drafts are plans, not evidence. Review them with participant evidence before any gate can pass.</p>
          <a className="button-primary" href="#studio/artifacts">Review drafts</a>
        </>
      )}
      {questions.length > 0 && (
        <div className="study-questions">
          <p>{questions.length === 1 ? 'One answer would help' : `${questions.length} answers would help`} with this step:</p>
          <ul>
            {questions.map((fact) => (
              <li key={fact.id}><button type="button" className="studio-link" onClick={() => onSelect(fact.id)}>{fact.question}</button></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function FactInspector({ fact, state, stageTitles, apply, focusOnMount }: {
  fact: Fact; state: Workspace; stageTitles: Map<string, string>; apply: ApplyChange; focusOnMount: boolean;
}) {
  const [draft, setDraft] = useState(fact.input === 'list' ? fact.items.join('\n') : fact.value);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const errorId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusOnMount || !heading.current) return;
    // On one-column layouts the inspector sits below the brief, so bring it into view.
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [focusOnMount]);

  function save(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const { brief, journey } = editFact(state, fact.id, draft);
      apply((previous) => {
        if (previous.revision !== state.revision) throw new Error('This study changed in another tab. Reload before saving.');
        return updateBrief(previous, brief, journey);
      }, `${fact.label} saved.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The change could not be saved. Your text is kept.');
      field.current?.focus();
    }
  }

  const usedBy = fact.usedBy.map((id) => stageTitles.get(id)).filter(Boolean);
  return (
    <aside className="inspector" aria-labelledby="inspector-heading">
      <p className="study-kicker">{fact.known ? fact.source : 'Unknown'}</p>
      <h2 id="inspector-heading" ref={heading} tabIndex={-1} className="studio-focus-target">{fact.label}</h2>
      <p className="inspector-why">{fact.why}</p>
      {usedBy.length > 0 && <p className="inspector-used">Used by {usedBy.join(', ')}.</p>}
      {fact.input === 'tool' ? (
        <>
          <p className="inspector-value">{fact.known ? fact.value : fact.question}</p>
          <a className="button-quiet" href={fact.href}>{fact.known ? 'Change' : 'Answer'} in {fact.href === '#studio/codebase' ? 'Repository snapshot' : 'Research intake'}</a>
        </>
      ) : (
        <form onSubmit={save} className="inspector-form">
          <label htmlFor={'fact-' + fact.id}>{fact.question}</label>
          {fact.input === 'list'
            ? <textarea id={'fact-' + fact.id} ref={field} rows={4} maxLength={2000} value={draft}
              aria-describedby={error ? errorId : undefined} onChange={(event) => setDraft(event.target.value)} />
            : <input id={'fact-' + fact.id} ref={field} maxLength={300} value={draft}
              aria-describedby={error ? errorId : undefined} onChange={(event) => setDraft(event.target.value)} />}
          <div className="work-actions">
            <button type="submit" className="button-primary">Save {fact.label.toLowerCase()}</button>
          </div>
          {error && <p className="work-error" id={errorId} role="alert">{error}</p>}
          <p className="area-note">Saved in this browser as your text. Leave it empty to keep it as an explicit unknown.</p>
        </form>
      )}
    </aside>
  );
}

function Lifecycle({ progress }: { progress: ProjectProgress }) {
  const summary = lifecycleSummary(progress);
  const current = summary.find((item) => item.status === 'next')?.step.id;
  const [open, setOpen] = useState<string | undefined>(current);
  return (
    <section aria-labelledby="lifecycle-heading">
      <h2 id="lifecycle-heading" className="area-subhead">Research lifecycle</h2>
      <ol className="lifecycle-list">
        {summary.map(({ step, status, stages, settled, stale }) => {
          const expanded = open === step.id;
          const panelId = 'lifecycle-panel-' + step.id;
          return (
            <li key={step.id} data-status={status} data-open={expanded || undefined}>
              <button type="button" className="lifecycle-row" aria-expanded={expanded} aria-controls={panelId}
                onClick={() => setOpen(expanded ? undefined : step.id)}>
                <StatusGlyph status={status} size={14} />
                <span className="lifecycle-copy">
                  <span className="lifecycle-link">{step.label}<span className="sr-only">, {statusLabels[status]}</span></span>
                  <span className="lifecycle-question">{step.question}</span>
                </span>
                <span className="lifecycle-meta">
                  {stale ? <span className="lifecycle-stale"><Icon name="refresh" size={13} />Inputs changed</span> : `${settled} of ${stages.length} saved`}
                </span>
                <Icon name="chevron" size={15} />
              </button>
              <div className="lifecycle-panel" id={panelId} role="region" aria-label={step.label + ' steps'} hidden={!expanded}>
                <ul>
                  {stages.map((stage) => <StepDetail key={stage.id} stage={stage} progress={progress} />)}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
      <details className="work-details studio-docs">
        <summary>Documentation stages</summary>
        <p className="area-note">Long-form documentation for each step, drafted with a stage collaborator. It needs the workflow service. Everything above stays in this browser.</p>
        <ul className="studio-docs-links">
          {summary.map(({ step }) => <li key={step.id}><a href={'#studio/' + step.studioStage}>{step.label} documentation</a></li>)}
        </ul>
      </details>
    </section>
  );
}
