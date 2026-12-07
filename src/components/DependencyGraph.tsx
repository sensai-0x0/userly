import { useEffect, useRef, useState } from 'react';
import cytoscape, { type Core, type ElementDefinition } from 'cytoscape';
import { githubFileUrl } from '@src/research/repository';
import { currentSnapshot, draftKey, draftTypes, type Workspace } from '@src/research/workspace';
import { useDocumentTheme } from './ui/useDocumentTheme';

interface GraphItem {
  id: string;
  kind: string;
  label: string;
  status: 'Supplied' | 'Pinned metadata' | 'Proposed' | 'Missing' | 'Synthetic fixture';
  target?: string;
}

function graphItems(state: Workspace): GraphItem[] {
  const snapshot = currentSnapshot(state);
  const goal = state.brief.decision;
  const hypothesis = state.brief.hypotheses?.[0];
  const memo = [...state.drafts].reverse().find((draft) =>
    (draft.kind === 'issue' || draft.kind === 'decision') && draft.key === draftKey(state, draft.kind));
  return [
    { id: 'goal', kind: 'Decision', label: goal || 'Decision unknown', status: goal ? 'Supplied' : 'Missing' },
    { id: 'journey', kind: 'Journey', label: state.journey || 'Journey unknown', status: state.journey ? 'Supplied' : 'Missing' },
    {
      id: 'component', kind: 'Code', label: state.linkedPath || 'Component unmapped',
      status: state.linkedPath ? snapshot?.source === 'fixture' ? 'Synthetic fixture' : 'Pinned metadata' : 'Missing',
      target: snapshot?.source === 'github' && state.linkedPath ? githubFileUrl(snapshot, state.linkedPath) : undefined,
    },
    { id: 'hypothesis', kind: 'Hypothesis', label: hypothesis || 'Hypothesis unset', status: hypothesis ? 'Proposed' : 'Missing' },
    { id: 'evidence', kind: 'Evidence', label: 'Participant evidence pending', status: 'Missing' },
    { id: 'action', kind: 'Action', label: memo ? draftTypes[memo.kind].title : 'Proposed action pending', status: memo ? 'Proposed' : 'Missing' },
  ];
}

export function DependencyGraph({ state }: { state: Workspace }) {
  const container = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<GraphItem[]>([]);
  const visual = useRef<Core | null>(null);
  const [selectedId, setSelectedId] = useState('goal');
  const items = graphItems(state);
  const snapshot = currentSnapshot(state);
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  itemsRef.current = items;
  const model = JSON.stringify(items);
  const theme = useDocumentTheme();

  useEffect(() => {
    if (!container.current) return;
    const tokens = getComputedStyle(document.documentElement);
    const token = (name: string) => tokens.getPropertyValue(name).trim();
    const nodes = itemsRef.current;
    const elements: ElementDefinition[] = [
      ...nodes.map((node) => ({ data: { id: node.id, label: node.kind }, classes: node.status === 'Missing' ? 'missing' : '' })),
      ...nodes.slice(1).map((node, index) => ({
        data: { id: `path-${node.id}`, source: nodes[index].id, target: node.id },
      })),
    ];
    const graph = cytoscape({
      container: container.current, elements, autoungrabify: true, userZoomingEnabled: false, minZoom: 0.2, maxZoom: 4,
      layout: { name: 'grid', rows: 2, padding: 20 },
      style: [
        { selector: 'node', style: { label: 'data(label)', 'background-color': token('--accent-soft'), 'border-color': token('--accent'), 'border-width': 1, color: token('--accent-strong'), width: 84, height: 36, shape: 'round-rectangle', 'font-size': 11, 'font-weight': 600, 'text-valign': 'center', 'text-halign': 'center' } },
        { selector: 'node.missing', style: { 'background-color': token('--surface-sunk'), 'border-color': token('--line-input'), 'border-style': 'dashed', 'border-width': 1, color: token('--muted') } },
        { selector: 'node:selected', style: { 'border-width': 2, 'border-color': token('--accent-strong') } },
        { selector: 'edge', style: { width: 1.5, 'line-color': token('--line-strong'), 'line-style': 'dashed', 'target-arrow-color': token('--line-strong'), 'target-arrow-shape': 'triangle', 'curve-style': 'bezier' } },
      ],
    });
    visual.current = graph;
    graph.on('tap', 'node', (event) => setSelectedId(event.target.id()));
    return () => { visual.current = null; graph.destroy(); };
  }, [model, theme]);

  function zoom(scale: number) {
    const graph = visual.current;
    if (graph) graph.zoom({
      level: graph.zoom() * scale,
      renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 },
    });
  }

  return (
    <section className="work-card" aria-labelledby="graph-heading">
      <div className="work-heading">
        <div><h2 id="graph-heading">Goal-to-action path</h2><p>Dashed links show proposed relationships.</p></div>
        {snapshot && <span className="work-badge"><code>{snapshot.commit.slice(0, 8)}</code></span>}
      </div>
      <div className="work-content">
        <div className="graph-canvas" ref={container} aria-hidden="true" />
        <div className="work-actions graph-tools" role="group" aria-label="Graph controls">
          <button type="button" onClick={() => zoom(1.2)}>Zoom in</button>
          <button type="button" onClick={() => zoom(1 / 1.2)}>Zoom out</button>
          <button type="button" onClick={() => visual.current?.fit(undefined, 20)}>Fit graph</button>
        </div>
        <ul className="graph-nodes" aria-label="Evidence graph nodes">
          {items.map((item) => <li key={item.id}><button type="button" aria-pressed={item.id === selected.id} onClick={() => setSelectedId(item.id)}>{item.kind}<small>{item.status}</small></button></li>)}
        </ul>
        <div className="work-note" role="region" aria-label="Selected graph node">
          <h3>{selected.kind}</h3>
          <p aria-live="polite">{selected.label} · {selected.status}</p>
          {selected.target && <a href={selected.target} target="_blank" rel="noreferrer">Open file at pinned commit</a>}
        </div>
      </div>
    </section>
  );
}
