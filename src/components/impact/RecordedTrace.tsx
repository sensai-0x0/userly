import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  actionLabel, connectorTo, executionLabels, freshnessLabels, integrationLabels, kindLabel, nodeDisplays, readinessLabels,
  reviewLabels, stepLabel, supportLabels, toneOf, traceSummary, type NodeDisplay,
} from '@src/research/impact-view';
import { changedSteps } from '@src/research/impact-motion';
import { readPreferences, writePreferences } from '@src/research/impact-preferences';
import { confirmedInvalidation, propagationLegend, relatedSteps, relationOf } from '@src/research/impact-propagation';
import type { ImpactTrace, TraceNode, TraceStep } from '@src/workflow/impact';
import { Icon } from '../ui/Icon';

export interface RecordedTraceProps {
  readonly trace: ImpactTrace;
  /** A step named by the route (`#impact/trace/<step>`): opened and focused once. */
  readonly focusStep?: TraceStep;
  /** Extra content for one step, such as artifact lineage or delivery records. */
  readonly renderDetail?: (node: TraceNode) => ReactNode;
  /** Where an artifact ID opens, when the source can show it. */
  readonly artifactHref?: (id: string) => string;
  /** Where an enabled action can be carried out (the workflow service commands view), when connected. */
  readonly commandHref?: string;
  /** Shown beside the summary: where this trace came from (service or synthetic fixture). */
  readonly source: string;
}

/**
 * The recorded Product Impact trace (impact-1). Every state comes from the workflow
 * service; this view names it and explains what blocks each step. It never shows a
 * step as further along than its record.
 */
export function RecordedTrace({ trace, focusStep, renderDetail, artifactHref, commandHref, source }: RecordedTraceProps) {
  const displays = nodeDisplays(trace);
  const [active, setActive] = useState<TraceStep | null>(null);
  const related = active ? relatedSteps(trace, active) : null;
  // Steps whose recorded state changed since the previous response settle in once (FE-06).
  const previous = useRef<ImpactTrace | null>(null);
  const [changed, setChanged] = useState<ReadonlySet<TraceStep>>(new Set());
  useEffect(() => {
    setChanged(changedSteps(previous.current, trace));
    previous.current = trace;
  }, [trace]);
  const invalidation = confirmedInvalidation(trace);
  // A saved view (FE-07): a display preference in this browser only.
  const [preferences, setPreferences] = useState(readPreferences);
  return (
    <section className="recorded-trace" aria-labelledby="recorded-trace-heading">
      <div className="recorded-summary">
        <h2 id="recorded-trace-heading">Recorded trace</h2>
        <p>{traceSummary(trace)}</p>
        {invalidation.message && <p className="recorded-invalidation">{invalidation.message}</p>}
        <p className="recorded-source">{source} · revision {trace.revision}</p>
        <details className="recorded-legend">
          <summary>How changes are shown</summary>
          <dl>{propagationLegend.map((item) => <div key={item.kind}><dt>{item.label}</dt><dd>{item.text}</dd></div>)}</dl>
          <p>Pointing at or focusing a step highlights the steps it builds on and the steps that build on it.</p>
        </details>
        <label className="recorded-preference">
          <input type="checkbox" checked={preferences.openAllSteps}
            onChange={(event) => setPreferences(writePreferences({ openAllSteps: event.target.checked }))} />
          Open every step (remembered in this browser)
        </label>
      </div>
      <ol className="trace" aria-label="Recorded trace from intent to outcome">
        {trace.nodes.map((node, index) => (
          <RecordedNode key={node.step} trace={trace} node={node}
            display={preferences.openAllSteps && displays.get(node.step) !== 'next' ? 'open' : displays.get(node.step) ?? 'compact'}
            connector={connectorTo(trace, index + 1)} focused={focusStep === node.step} renderDetail={renderDetail}
            artifactHref={artifactHref} commandHref={commandHref} relation={relationOf(related, node.step)}
            current={active === node.step} changed={changed.has(node.step)} onActivate={setActive} />
        ))}
      </ol>
    </section>
  );
}

interface NodeProps {
  trace: ImpactTrace; node: TraceNode; display: NodeDisplay; connector: 'solid' | 'dashed'; focused: boolean;
  renderDetail?: (node: TraceNode) => ReactNode; artifactHref?: (id: string) => string; commandHref?: string;
  relation?: 'upstream' | 'downstream' | 'both'; current: boolean; changed: boolean; onActivate: (step: TraceStep | null) => void;
}

function RecordedNode({
  trace, node, display, connector, focused, renderDetail, artifactHref, commandHref, relation, current, changed, onActivate,
}: NodeProps) {
  const feeds = trace.nodes.filter((item) => item.dependsOn.includes(node.step));
  const [expanded, setExpanded] = useState(focused);
  const heading = useRef<HTMLHeadingElement>(null);
  const tone = toneOf(node);
  const detailId = 'recorded-detail-' + node.step;
  const open = display !== 'compact' || expanded;
  useEffect(() => {
    if (!focused) return;
    setExpanded(true);
    heading.current?.focus();
  }, [focused]);
  return (
    <li className="trace-link recorded-node" data-tone={tone.tone} data-display={display} data-connector={connector} id={'impact-step-' + node.step}
      data-related={relation} data-current={current || undefined} data-changed={changed || undefined}
      onMouseEnter={() => onActivate(node.step)} onMouseLeave={() => onActivate(null)}
      onFocus={() => onActivate(node.step)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onActivate(null); }}>
      <span className="trace-mark" aria-hidden="true"><Icon name={tone.tone === 'done' ? 'done' : tone.tone === 'blocked' ? 'lock' : 'ring'} size={14} /></span>
      <div className="trace-body">
        <div className="trace-head">
          <h3 ref={heading} tabIndex={-1}>
            {display === 'compact'
              ? (
                <button type="button" className="trace-toggle" aria-expanded={expanded} aria-controls={detailId}
                  onClick={() => setExpanded((value) => !value)}>
                  {node.label}<Icon name="chevron" size={14} />
                </button>
              )
              : node.label}
          </h3>
          {display === 'next' && <span className="trace-next">Up next</span>}
          <span className="trace-status" data-tone={tone.tone}>{tone.label}</span>
        </div>
        <div id={detailId} className="trace-detail-block" hidden={!open}>
          <p className="trace-detail">{node.because.execution}</p>
          <dl className="recorded-dimensions">
            <Dimension term="Execution" value={executionLabels[node.execution]} />
            <Dimension term="Readiness" value={readinessLabels[node.readiness]} reason={node.because.readiness} />
            <Dimension term="Evidence" value={supportLabels[node.evidenceSupport]} reason={node.because.evidenceSupport} />
            <Dimension term="Review" value={node.review ? reviewLabels[node.review] : 'No review step'} reason={node.because.review} />
            <Dimension term="Freshness" value={freshnessLabels[node.freshness]} reason={node.because.freshness} />
            <Dimension term="Source" value={integrationLabels[node.integration]} reason={node.because.integration} />
          </dl>
          {node.dependsOn.length > 0 && (
            <p className="recorded-depends">Builds on {node.dependsOn.map((step) => stepLabel(trace, step)).join(', ')}.</p>
          )}
          {feeds.length > 0 && (
            <p className="recorded-depends">Feeds {feeds.map((item) => item.label).join(', ')}.</p>
          )}
          {node.blockers.length > 0 && (
            <div className="recorded-blockers">
              <h4>Why it cannot move yet</h4>
              <ul>{node.blockers.map((blocker, index) => <li key={index}>{blocker.message}</li>)}</ul>
            </div>
          )}
          {node.actions.length > 0 && (
            <div className="recorded-actions">
              <h4>Actions on this step</h4>
              <ul>
                {node.actions.map((action) => (
                  <li key={action.action} data-enabled={action.enabled}>
                    <strong>{actionLabel(action.action)}</strong>
                    <span>{action.enabled
                      ? (commandHref ? <a href={commandHref}>Available to you: open in the workflow service</a> : 'Available to you')
                      : action.unavailableBecause}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {node.artifacts.length > 0 && (
            <ul className="recorded-artifacts" aria-label={'Artifacts on ' + node.label}>
              {node.artifacts.map((artifact) => (
                <li key={artifact.id}>
                  <span>{kindLabel(artifact.kind)}</span>
                  {artifactHref ? <a href={artifactHref(artifact.id)}><code>{artifact.id}</code></a> : <code>{artifact.id}</code>}
                  <span>{artifact.review ? reviewLabels[artifact.review] : 'Reviewed through a later step'}</span>
                  <span>{freshnessLabels[artifact.freshness]}</span>
                  {artifact.history.length > 0 && <span>{artifact.history.length} earlier version{artifact.history.length === 1 ? '' : 's'}</span>}
                </li>
              ))}
            </ul>
          )}
          {renderDetail?.(node)}
        </div>
      </div>
    </li>
  );
}

function Dimension({ term, value, reason }: { term: string; value: string; reason?: string }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{value}{reason && <span className="recorded-reason">{reason}</span>}</dd>
    </div>
  );
}
