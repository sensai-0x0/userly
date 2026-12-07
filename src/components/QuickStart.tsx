import { useEffect, useRef, useState } from 'react';
import { quickStart } from '@src/research/quick-start';
import { lifecycleStages, stageDefinitions, type LifecycleStage } from '@src/workflow/lifecycle';
import { stageEnhancement } from '@src/workflow/enhancement';
import { EnhancementButton, EnhancementColumns } from './ui/Enhancement';
import { Icon } from './ui/Icon';
import { LoadingModal } from './ui/LoadingModal';

export function QuickStart() {
  const [index, setIndex] = useState(0);
  const [next, setNext] = useState<number | null>(null);
  const [previews, setPreviews] = useState<ReadonlySet<LifecycleStage>>(() => new Set());
  const [decision, setDecision] = useState('');
  const [finished, setFinished] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = lifecycleStages[index];
  const example = quickStart.stages[stage];
  const last = index === lifecycleStages.length - 1;
  useEffect(() => {
    if (next === null) return;
    const timer = window.setTimeout(() => {
      setIndex(next);
      setNext(null);
      requestAnimationFrame(() => heading.current?.focus());
    }, 240);
    return () => window.clearTimeout(timer);
  }, [next]);

  function finish() {
    setFinished(true);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function restart() {
    setPreviews(new Set());
    setDecision('');
    setFinished(false);
    setNext(0);
  }

  return (
    <div className="project-page quick-start">
      <header className="view-heading">
        <span className="view-icon"><Icon name="flask" size={24} /></span>
        <div><h1>Quick Start</h1><p>Run a practice experiment using preloaded synthetic data.</p></div>
        <a className="button-quiet" href="#studio">Exit demo</a>
      </header>
      <div className="quick-study"><strong>{quickStart.title}</strong><span>{quickStart.question}</span></div>
      <nav className="quick-stages" aria-label="Demo stages">
        <ol>{lifecycleStages.map((item, position) => (
          <li key={item} aria-current={position === index && !finished ? 'step' : undefined}>{stageDefinitions[item].label}</li>
        ))}</ol>
      </nav>
      <section className="work-card quick-card" aria-labelledby="quick-stage-heading">
        <div className="work-heading">
          <div><h2 id="quick-stage-heading" ref={heading} tabIndex={-1}>{finished ? 'Experiment complete' : example.title}</h2>
            <p>{finished ? 'Your recommendation is ready for the demo handoff.' : example.task}</p></div>
          {!finished && <EnhancementButton action={stageEnhancement[stage].action}
            onEnhance={() => setPreviews((current) => new Set([...current, stage]))} />}
        </div>
        <div className="work-content">
          {finished ? (
            <>
              <h3>{decision === 'pilot' ? 'Propose a limited pilot' : 'Run a follow-up study'}</h3>
              <p>{decision === 'pilot'
                ? 'QS-P1 and QS-U1 met the sample thresholds. A pilot proposal can go to an independent reviewer with a plan to monitor checkout completion.'
                : 'QS-P1 and QS-U1 met the sample thresholds. A follow-up study can check how often shoppers overlook the guest option outside this small sample.'}</p>
              <p className="studio-muted">This was a synthetic run. Your research workspace is unchanged.</p>
            </>
          ) : (
            <>
              <EnhancementColumns original={<p className="enhancement-text">{example.original}</p>}
                transformed={previews.has(stage) ? example.preview : undefined} />
              <p className="quick-preview-hint" role="status">{previews.has(stage) ? 'Example enhancement shown alongside the original.' : 'Try the wand to reveal an example enhancement.'}</p>
              {last && <fieldset className="quick-decision">
                <legend>What would you recommend?</legend>
                <label><input type="radio" name="decision" value="pilot" checked={decision === 'pilot'} onChange={() => setDecision('pilot')} /> Propose a limited pilot</label>
                <label><input type="radio" name="decision" value="follow-up" checked={decision === 'follow-up'} onChange={() => setDecision('follow-up')} /> Run a follow-up study</label>
              </fieldset>}
            </>
          )}
          <div className="work-actions quick-actions">
            {finished ? <>
              <a className="button-primary" href="#studio/frame">Start your own research</a>
              <button type="button" onClick={restart}>Restart demo</button>
            </> : <>
              {index > 0 && <button type="button" onClick={() => setNext(index - 1)}>Back</button>}
              <button type="button" className="work-primary" disabled={last && !decision}
                onClick={() => last ? finish() : setNext(index + 1)}>{last ? 'Finish experiment' : 'Continue to ' + stageDefinitions[lifecycleStages[index + 1]].label}</button>
            </>}
          </div>
        </div>
      </section>
      {next !== null && <LoadingModal label={'Opening ' + stageDefinitions[lifecycleStages[next]].label + '…'} />}
    </div>
  );
}
