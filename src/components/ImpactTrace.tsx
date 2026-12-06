import { outcomeStages, traceChain, type LinkStatus } from '@src/research/trace';
import type { Workspace } from '@src/research/workspace';
import { Icon, type IconName } from './ui/Icon';

const statusInfo: Record<LinkStatus, { label: string; icon: IconName }> = {
  supported: { label: 'Supported', icon: 'done' },
  proposed: { label: 'Proposed, not evidence', icon: 'drafts' },
  missing: { label: 'Not there yet', icon: 'ring' },
  unsupported: { label: 'Unsupported: no source', icon: 'lock' },
  'not-recorded': { label: 'Not recorded', icon: 'clock' },
};

/**
 * Product impact: one decision followed from intent to measured outcome. Every
 * link states what supports it; links Userly cannot support are marked, never
 * filled in. The loop closes by sending new learning back into research.
 */
export function ImpactTrace({ state }: { state: Workspace }) {
  const chain = traceChain(state);
  const stages = outcomeStages(state);
  return (
    <div className="impact">
      <header className="view-heading">
        <span className="view-icon"><Icon name="target" size={22} /></span>
        <div><h1>Product impact</h1><p>Follow one decision from intent to measured outcome. Each link says what supports it.</p></div>
      </header>

      <ol className="trace" aria-label="Trace from intent to outcome">
        {chain.map((link) => (
          <li key={link.id} className="trace-link" data-status={link.status}>
            <span className="trace-mark" aria-hidden="true"><Icon name={statusInfo[link.status].icon} size={14} /></span>
            <div className="trace-body">
              <div className="trace-head">
                <h2>{link.label}</h2>
                <span className="trace-status" data-status={link.status}>{statusInfo[link.status].label}</span>
              </div>
              <p className="trace-value">{link.value}</p>
              <p className="trace-detail">{link.detail}</p>
              {link.href && link.status !== 'supported' && <a href={link.href} className="trace-action">{actionFor(link.id)}</a>}
            </div>
          </li>
        ))}
      </ol>

      <section className="delivery" aria-labelledby="delivery-heading">
        <h2 id="delivery-heading">Engineering delivery</h2>
        <ol className="delivery-steps">
          {stages.map((step) => (
            <li key={step.id} data-reached={step.reached}>
              <strong>{step.label}</strong>
              <span className="delivery-state">{step.reached ? 'Reached' : step.id === 'proposed' ? 'Not yet' : 'Not recorded'}</span>
              <span className="delivery-source">{step.source.replace(/^Not recorded\. /, '')}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="loop" aria-labelledby="loop-heading">
        <h2 id="loop-heading">Close the loop</h2>
        <p>When evidence or a measured outcome changes what you believe, reopen research rather than editing conclusions in place.
          Earlier versions are kept, so the history of what you believed stays visible.</p>
        <div className="loop-actions">
          <a className="button-primary" href="#impact/propagate">Plan what to revisit</a>
          <a className="button-quiet" href="#studio">Update the brief</a>
        </div>
      </section>
    </div>
  );
}

function actionFor(id: string) {
  switch (id) {
    case 'intent': case 'assumptions': return 'Open the brief';
    case 'research': return 'Draft research';
    case 'evidence': return 'See research activities';
    case 'decision': return 'Open the decision memo';
    case 'change': return 'Open the delivery issue';
    case 'code': return 'Pin and link the code';
    default: return 'Read about live measurement';
  }
}
