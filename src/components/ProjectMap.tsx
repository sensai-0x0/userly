import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { lanes, type ProjectProgress, type Stage, type StageStatus } from '@src/research/progress';
import { phases } from '@src/planning';
import { StatusGlyph, statusLabels, statusShortLabels } from './ui/StatusGlyph';
import { HelpTip } from './ui/Tooltip';
import { ImpactPanel, MapOutline, UnderstandingRail } from './MapInsights';
import { understanding } from '@src/research/intelligence';
import type { Workspace } from '@src/research/workspace';

interface Edge { id: string; source: string; target: string; d: string; settled: boolean }

const settled = (status: StageStatus) => status === 'done' || status === 'drafted';
const legend: readonly StageStatus[] = ['done', 'drafted', 'next', 'ready', 'waiting', 'blocked'];

/** Open steps explain what they are; settled or waiting steps explain their state. */
function nodeNote(stage: Stage) {
  if (stage.stale) return stage.detail;
  return stage.status === 'next' || stage.status === 'ready' ? stage.summary : stage.detail;
}

/** Every stage upstream of `id`, including itself. */
function lineage(stages: readonly Stage[], id: string, seen = new Set<string>()): Set<string> {
  if (seen.has(id)) return seen;
  seen.add(id);
  stages.find((stage) => stage.id === id)?.requires.forEach((parent) => lineage(stages, parent, seen));
  return seen;
}

function edgePath(board: DOMRect, from: DOMRect, to: DOMRect, sameLane: boolean) {
  const x = (value: number) => Math.round(value - board.left);
  const y = (value: number) => Math.round(value - board.top);
  if (sameLane) {
    const startX = x(from.left), startY = y(from.top + from.height / 2);
    const endX = x(to.left), endY = y(to.top + to.height / 2);
    const bend = Math.min(startX, endX) - 18;
    return `M${startX} ${startY} C${bend} ${startY} ${bend} ${endY} ${endX} ${endY}`;
  }
  const startX = x(from.right), startY = y(from.top + from.height / 2);
  const endX = x(to.left), endY = y(to.top + to.height / 2);
  const reach = Math.max(28, (endX - startX) / 2);
  return `M${startX} ${startY} C${startX + reach} ${startY} ${endX - reach} ${endY} ${endX} ${endY}`;
}

function useEdges(stages: readonly Stage[]) {
  const board = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const [edges, setEdges] = useState<Edge[]>([]);
  const model = stages.map((stage) => stage.id + stage.status).join();

  const measure = useCallback(() => {
    const root = board.current;
    if (!root) return;
    const frame = root.getBoundingClientRect();
    setEdges(stages.flatMap((stage) => stage.requires.flatMap((parentId) => {
      const from = nodes.current.get(parentId), to = nodes.current.get(stage.id);
      const parent = stages.find((item) => item.id === parentId);
      if (!from || !to || !parent) return [];
      return [{
        id: `${parentId}-${stage.id}`, source: parentId, target: stage.id,
        d: edgePath(frame, from.getBoundingClientRect(), to.getBoundingClientRect(), parent.lane === stage.lane),
        settled: settled(parent.status),
      }];
    })));
    // `model` captures every input that changes geometry or edge state.
  }, [model]);

  useLayoutEffect(() => {
    measure();
    const root = board.current;
    if (!root) return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [measure]);

  const register = useCallback((id: string) => (element: HTMLElement | null) => {
    if (element) nodes.current.set(id, element);
    else nodes.current.delete(id);
  }, []);

  return { board, edges, register };
}

export function ProjectMap({ progress, state }: { progress: ProjectProgress; state: Workspace }) {
  const { stages, next } = progress;
  const { board, edges, register } = useEdges(stages);
  const [focus, setFocus] = useState<string | null>(null);
  const [view, setView] = useState<'map' | 'outline'>('map');
  const insight = useMemo(() => understanding(state, progress), [state, progress]);
  const focused = stages.find((stage) => stage.id === focus);
  const trail = useMemo(() => (focus ? lineage(stages, focus) : null), [focus, stages]);
  const share = progress.total ? Math.round((progress.settled / progress.total) * 100) : 0;

  return (
    <div className="map-page">
      <header className="map-heading">
        <div>
          <h1>Intelligence map</h1>
          <p>
            {progress.settled} of {progress.total} steps have inputs.
            {next ? <> Up next: <a href={next.href}>{next.title}</a>.</> : ' Every proof-of-concept step has a draft.'}
          </p>
        </div>
        <div className="map-meter" role="img" aria-label={`${share}% of proof-of-concept steps have inputs`}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <circle className="meter-base" cx="18" cy="18" r="15.5" />
            <circle className="meter-fill" cx="18" cy="18" r="15.5" pathLength={100} strokeDasharray={`${share} 100`} />
          </svg>
          <span>{share}%</span>
        </div>
      </header>

      <div className="map-toolbar">
        <fieldset className="level-switch">
          <legend className="sr-only">Show the map as</legend>
          {(['map', 'outline'] as const).map((id) => (
            <label key={id}><input type="radio" name="map-view" value={id} checked={view === id} onChange={() => setView(id)} />
              <span>{id === 'map' ? 'Map' : 'Outline'}</span></label>
          ))}
        </fieldset>
        <ImpactPanel stage={focused} progress={progress} />
      </div>

      {view === 'outline' ? <MapOutline progress={progress} onFocus={setFocus} /> : <>
      <div className="map-board-scroll">
        <div className="map-board" ref={board} data-tracing={trail ? 'true' : undefined}>
          <svg className="map-edges" aria-hidden="true">
            <defs>
              <marker id="map-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 8 4 0 8z" />
              </marker>
            </defs>
            {edges.map((edge) => (
              <path key={edge.id} d={edge.d} markerEnd="url(#map-arrow)" className="map-edge"
                data-settled={edge.settled} data-traced={trail?.has(edge.target) && trail.has(edge.source) ? 'true' : undefined} />
            ))}
          </svg>
          <ol className="map-lanes">
            {lanes.map((lane) => {
              const phase = phases.find((item) => item.id === lane.gate);
              const laneStages = stages.filter((stage) => stage.lane === lane.id);
              return (
                <li key={lane.id} className="map-lane" aria-label={`${lane.name}, ${lane.gate}`}>
                  <div className="lane-heading">
                    <strong>{lane.name}</strong>
                    <a href={'#library/' + lane.gate} className="lane-gate" title={phase?.name}>{lane.gate}<span className="sr-only"> phase guide</span></a>
                  </div>
                  <ul>
                    {laneStages.map((stage) => (
                      <li key={stage.id}>
                        <a ref={register(stage.id)} href={stage.href} className="map-node" data-status={stage.status}
                          aria-describedby={`map-note-${stage.id}`}
                          data-traced={trail?.has(stage.id) ? 'true' : undefined}
                          onPointerEnter={() => setFocus(stage.id)} onPointerLeave={() => setFocus(null)}
                          onFocus={() => setFocus(stage.id)} onBlur={() => setFocus(null)}>
                          <span className="sr-only">{stage.title}, {statusLabels[stage.status]}</span>
                          <strong aria-hidden="true">{stage.title}</strong>
                          <span className="node-status" aria-hidden="true"><StatusGlyph status={stage.status} size={13} />{statusShortLabels[stage.status]}</span>
                          <small id={`map-note-${stage.id}`}>{nodeNote(stage)}</small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <footer className="map-footer">
        <ul className="map-legend" aria-label="Status key">
          {legend.map((status) => <li key={status}><StatusGlyph status={status} size={12} />{statusLabels[status]}</li>)}
        </ul>
        <HelpTip label="About drafted steps" placement="top">
          A drafted step has a saved local draft. It passes its gate only after reviewed participant evidence and human approval.
        </HelpTip>
      </footer>
      </>}

      <UnderstandingRail understanding={insight} />
    </div>
  );
}
