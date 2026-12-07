import { useState, type ReactNode } from 'react';
import { outcomeStages, traceChain, type LinkStatus, type TraceLink } from '@src/research/trace';
import { deliveryNote, traceIntro, traceRows, type RowDisplay } from '@src/research/trace-view';
import type { Workspace } from '@src/research/workspace';
import { Icon, type IconName } from './ui/Icon';
import { Panel } from './ui/Panel';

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
 * filled in. The page leads with the one link that can move next; pending links
 * after it fold to one line and open in place. The loop closes by sending new
 * learning back into research.
 */
export function ImpactTrace({ state }: { state: Workspace }) {
  const chain = traceChain(state);
  const stages = outcomeStages(state);
  const note = deliveryNote(stages);
  return (
    <div className="impact">
      <header className="view-heading">
        <span className="view-icon"><Icon name="target" size={22} /></span>
        <div><h1>Product impact</h1><p>{traceIntro(chain)}</p></div>
      </header>

      <ol className="trace" aria-label="Trace from intent to outcome">
        {traceRows(chain).map(({ link, display }) => (
          <TraceRow key={link.id} link={link} display={display}>
            {link.id === 'change' && (
              <div className="delivery-fold">
                <ol className="delivery-steps" aria-label="Delivery stages">
                  {stages.map((step) => (
                    <li key={step.id} data-reached={step.reached}>
                      <strong>{step.label}</strong>
                      <span className="delivery-state">{step.reached ? 'Reached' : step.id === 'proposed' ? 'Not yet' : 'Not recorded'}</span>
                      {step.id === 'proposed' && <span className="delivery-source">{step.source}</span>}
                    </li>
                  ))}
                </ol>
                {note && <p className="delivery-note">{note}</p>}
              </div>
            )}
          </TraceRow>
        ))}
      </ol>

      <Panel className="loop" headingId="loop-heading" title="Close the loop">
        <p>When evidence or a measured outcome changes what you believe, reopen research rather than editing conclusions in place.
          Earlier versions are kept, so the history of what you believed stays visible.</p>
        <div className="loop-actions">
          <a className="button-quiet" href="#impact/propagate">Plan what to revisit</a>
          <a className="button-quiet" href="#studio">Update the brief</a>
        </div>
      </Panel>
    </div>
  );
}

function TraceRow({ link, display, children }: { link: TraceLink; display: RowDisplay; children?: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const info = statusInfo[link.status];
  const detailId = 'trace-detail-' + link.id;
  const open = display !== 'compact' || expanded;
  return (
    <li className="trace-link" data-status={link.status} data-display={display}>
      <span className="trace-mark" aria-hidden="true"><Icon name={info.icon} size={14} /></span>
      <div className="trace-body">
        <div className="trace-head">
          <h2>
            {display === 'compact'
              ? (
                <button type="button" className="trace-toggle" aria-expanded={expanded} aria-controls={detailId}
                  onClick={() => setExpanded((value) => !value)}>
                  {link.label}<Icon name="chevron" size={14} />
                </button>
              )
              : link.label}
          </h2>
          {display === 'next' && <span className="trace-next">Up next</span>}
          <span className="trace-status" data-status={link.status}>{info.label}</span>
        </div>
        <div id={detailId} className="trace-detail-block" hidden={!open}>
          <p className="trace-value">{link.value}</p>
          <p className="trace-detail">{link.detail}</p>
          {link.href && link.status !== 'supported' && (
            <a href={link.href} className={display === 'next' ? 'button-primary trace-primary' : 'trace-action'}>{actionFor(link.id)}</a>
          )}
          {children}
        </div>
      </div>
    </li>
  );
}

function actionFor(id: string) {
  switch (id) {
    case 'intent': return 'Frame product intent';
    case 'assumptions': return 'Open the brief';
    case 'research': return 'Draft research';
    case 'evidence': return 'See research activities';
    case 'decision': return 'Open the decision memo';
    case 'change': return 'Open the delivery issue';
    case 'code': return 'Pin and link the code';
    default: return 'Read about live measurement';
  }
}
