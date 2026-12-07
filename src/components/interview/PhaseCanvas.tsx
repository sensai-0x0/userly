import { useState, type CSSProperties } from 'react';
import { canvasSections, coverageOf, nextStage, pendingFor, stageLabel } from '@src/research/interview';
import { documentFor } from '@src/workflow/behaviour-registry';
import { labelOf } from '@src/workflow/context-keys';
import type { InterviewProposal, InterviewView } from '@src/workflow/interview';
import type { LifecycleStage } from '@src/workflow/lifecycle';

interface CanvasProps {
  view: InterviewView;
  stage: LifecycleStage;
  fresh: readonly string[];
  /** Proposals that were unseen when this phase was opened: they keep the "updated" arrow this visit. */
  arrowIds: ReadonlySet<string>;
  onResolve: (proposal: InterviewProposal, action: 'accept' | 'dismiss') => Promise<void>;
}

/** The phase brief filling in live beside the conversation. */
export function PhaseCanvas({ view, stage, fresh, arrowIds, onResolve }: CanvasProps) {
  const coverage = coverageOf(view, stage);
  const settled = coverage.keys.filter(({ status }) => status !== 'missing').length;
  const next = nextStage(view, stage);
  const proposals = pendingFor(view, stage);
  // Keys with an update waiting anywhere: the row says so, here and in the phase that proposed it.
  const pendingKeys = new Set(view.proposals.filter(({ status }) => status === 'pending').map(({ key }) => key as string));
  return (
    <section className="phase-canvas" aria-labelledby="canvas-heading">
      <header className="canvas-heading">
        <p className="canvas-kicker">{stageLabel(stage)} brief</p>
        <h2 id="canvas-heading">{documentFor(stage).title}</h2>
        <div className="canvas-meter" style={{ '--settled': coverage.confidence } as CSSProperties}>
          <span className="canvas-bar" aria-hidden="true"><span /></span>
          <p>{settled} of {coverage.keys.length} settled
            {coverage.complete && <> · <strong>good enough to move on</strong></>}</p>
        </div>
        {coverage.complete && next && <a className="canvas-next" href={'#studio/interview/' + next}>Continue to {stageLabel(next)}</a>}
        {coverage.complete && !next && <a className="canvas-next" href="#studio/interview/connect">Connect your tools</a>}
      </header>
      {proposals.length > 0 && (
        <ul className="canvas-proposals" aria-label="Updates from later phases">
          {proposals.map((proposal) => (
            <ProposalCard key={proposal.id} proposal={proposal} arrow={arrowIds.has(proposal.id)} onResolve={onResolve} />
          ))}
        </ul>
      )}
      <ol className="canvas-sections">
        {canvasSections(view, stage).filter(({ keys }) => keys.length > 0).map((section) => (
          <li key={section.id}>
            <h3>{section.title}</h3>
            <dl>
              {section.keys.map((item) => (
                <div key={item.key} className="canvas-key" data-status={item.status} data-fresh={fresh.includes(item.key) || undefined}>
                  <dt>{item.label}
                    {item.status === 'assumed' && <span className="canvas-badge">Assumed</span>}
                    {item.owner !== stage && <span className="canvas-origin">from {stageLabel(item.owner)}</span>}
                    {pendingKeys.has(item.key) && <span className="canvas-pending">update pending</span>}
                  </dt>
                  <dd>{item.value ?? <span className="canvas-empty">Not settled yet</span>}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <p className="canvas-foot"><a href={'#studio/' + stage}>Open the full {documentFor(stage).title.toLowerCase()}</a></p>
    </section>
  );
}

function ProposalCard({ proposal, arrow, onResolve }: {
  proposal: InterviewProposal; arrow: boolean; onResolve: CanvasProps['onResolve'];
}) {
  const [pending, setPending] = useState<'accept' | 'dismiss' | null>(null);
  const [error, setError] = useState('');
  async function resolve(action: 'accept' | 'dismiss') {
    setPending(action);
    setError('');
    try {
      await onResolve(proposal, action);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save that decision.');
      setPending(null);
    }
  }
  return (
    <li className="proposal-card" data-arrow={arrow || undefined}>
      <p className="proposal-from">
        {arrow && <span className="proposal-updated"><span aria-hidden="true">↖</span> updated</span>}
        From {stageLabel(proposal.fromStage)}: <strong>{labelOf(proposal.key)}</strong>
      </p>
      <p className="proposal-change">
        <del><span className="sr-only">Currently: </span>{proposal.before}</del>
        <ins><span className="sr-only">Proposed: </span>{proposal.after}</ins>
      </p>
      <p className="proposal-reason">{proposal.reason}</p>
      <div className="proposal-actions">
        <button type="button" className="work-primary" disabled={pending !== null} onClick={() => void resolve('accept')}>
          {pending === 'accept' ? 'Updating…' : 'Accept update'}
        </button>
        <button type="button" className="button-quiet" disabled={pending !== null} onClick={() => void resolve('dismiss')}>Keep current</button>
      </div>
      {error && <p className="work-error" role="alert">{error}</p>}
    </li>
  );
}
