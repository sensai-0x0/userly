import { currentSnapshot, draftKey } from './workspace-keys.ts';
import type { DraftKind, Gate, Workspace } from './workspace.ts';

/**
 * Derived, read-only view of how far a browser project has moved from framing
 * the study through to a delivery issue. It never changes workspace state and
 * never claims research approval: drafted stages still wait on evidence review.
 */

export type StageStatus = 'done' | 'drafted' | 'next' | 'ready' | 'waiting' | 'blocked';
export type LaneId = 'context' | 'survey' | 'pmf' | 'usability' | 'development' | 'live';
export type ToolId = 'intake' | 'repository' | 'graph' | 'drafts' | 'validate' | 'propagate';

export interface Lane {
  id: LaneId;
  name: string;
  gate: Gate;
}

export interface Stage {
  id: string;
  title: string;
  summary: string;
  /** Imperative label for the control that opens this step. */
  action: string;
  lane: LaneId;
  gate: Gate;
  href: string;
  requires: readonly string[];
  status: StageStatus;
  stale: boolean;
  /** Plain-language explanation of the current status. */
  detail: string;
}

export interface ProjectProgress {
  started: boolean;
  stages: readonly Stage[];
  next: Stage | undefined;
  settled: number;
  total: number;
}

export const lanes: readonly Lane[] = [
  // Names follow the user-facing lifecycle (docs/design/userly-unified/README.md §3); IDs are unchanged.
  { id: 'context', name: 'Frame', gate: 'G01' },
  { id: 'survey', name: 'Discover', gate: 'G02' },
  { id: 'pmf', name: 'Validate', gate: 'G03' },
  { id: 'usability', name: 'Test', gate: 'G04' },
  { id: 'development', name: 'Build', gate: 'G04' },
  { id: 'live', name: 'Learn', gate: 'G05' },
];

type Settled = { settled: boolean; stale?: boolean; detail: string };

interface StageDefinition {
  id: string;
  action: string;
  title: string;
  summary: string;
  lane: LaneId;
  gate: Gate;
  href: string;
  requires: readonly string[];
  pending: string;
  evaluate?: (state: Workspace) => Settled;
  blocked?: string;
}

const drafted = (kind: DraftKind) => (state: Workspace): Settled => {
  const drafts = state.drafts.filter((draft) => draft.kind === kind);
  const current = drafts.some((draft) => draft.key === draftKey(state, kind));
  if (current) return { settled: true, detail: 'Draft saved. It still needs reviewed participant evidence.' };
  if (drafts.length) return { settled: false, stale: true, detail: 'The saved draft uses older inputs. Save it again.' };
  return { settled: false, detail: '' };
};

const definitions: readonly StageDefinition[] = [
  {
    id: 'intake', action: 'Frame the study', title: 'Frame the study', lane: 'context', gate: 'G01', href: '#studio/frame', requires: [],
    summary: 'State the decision this research informs and the web journey it covers.',
    pending: 'Save the decision and the web journey.',
    evaluate: (state) => ({ settled: Boolean(state.brief.decision && state.journey), detail: 'Decision and journey saved.' }),
  },
  {
    id: 'repository', action: 'Pin a commit', title: 'Pin the codebase', lane: 'context', gate: 'G01', href: '#studio/codebase', requires: [],
    summary: 'Capture one repository at an exact commit so findings point at real code.',
    pending: 'Capture a pinned snapshot or load the sample.',
    evaluate: (state) => {
      const snapshot = currentSnapshot(state);
      return { settled: Boolean(snapshot), detail: snapshot?.source === 'fixture' ? 'Sample snapshot loaded.' : 'Commit pinned.' };
    },
  },
  {
    id: 'journey', action: 'Link the journey file', title: 'Map the journey to code', lane: 'context', gate: 'G01', href: '#studio/codebase',
    requires: ['intake', 'repository'],
    summary: 'Link the file that renders your journey so evidence can trace back to it.',
    pending: 'Link a file from the snapshot to the journey.',
    evaluate: (state) => ({ settled: Boolean(state.linkedPath), detail: state.linkedPath ? `Linked to ${state.linkedPath}.` : '' }),
  },
  {
    id: 'survey', action: 'Draft the survey guide', title: 'Survey guide', lane: 'survey', gate: 'G02', href: '#studio/artifacts/survey', requires: ['intake'],
    summary: 'Draft neutral questions about the people, needs and alternatives behind the journey.',
    pending: 'Draft the survey guide.', evaluate: drafted('survey'),
  },
  {
    id: 'pmf', action: 'Draft the experiment', title: 'PMF experiment', lane: 'pmf', gate: 'G03', href: '#studio/artifacts/pmf', requires: ['survey'],
    summary: 'Turn a hypothesis into an experiment that could prove it wrong.',
    pending: 'Draft the PMF experiment.', evaluate: drafted('pmf'),
  },
  {
    id: 'usability', action: 'Draft the protocol', title: 'Usability protocol', lane: 'usability', gate: 'G04', href: '#studio/artifacts/usability',
    requires: ['pmf', 'journey'],
    summary: 'Plan how participants will attempt the mapped journey.',
    pending: 'Draft the usability protocol.', evaluate: drafted('usability'),
  },
  {
    id: 'decision', action: 'Draft the memo', title: 'Decision memo', lane: 'development', gate: 'G04', href: '#studio/artifacts/decision',
    requires: ['usability'],
    summary: 'Record the recommendation and the evidence it depends on.',
    pending: 'Draft the decision memo.', evaluate: drafted('decision'),
  },
  {
    id: 'development', action: 'Draft the issue', title: 'Delivery issue', lane: 'development', gate: 'G04', href: '#studio/artifacts/issue',
    requires: ['decision'],
    summary: 'Hand the change to engineering with links to evidence and code.',
    pending: 'Draft the delivery issue.', evaluate: drafted('issue'),
  },
  {
    id: 'live', action: 'Read the Live UX phase', title: 'Live UX', lane: 'live', gate: 'G05', href: '#library/G05', requires: ['development'],
    summary: 'Measure the shipped change with approved product signals.',
    pending: '', blocked: 'Live capture comes after the proof of concept.',
  },
];

function stageName(id: string) {
  return definitions.find((definition) => definition.id === id)?.title ?? id;
}

export function projectProgress(state: Workspace): ProjectProgress {
  const settledIds = new Set<string>();
  const evaluated = definitions.map((definition) => {
    const result = definition.evaluate?.(state) ?? { settled: false, detail: '' };
    if (result.settled) settledIds.add(definition.id);
    return { definition, result };
  });

  let next: Stage | undefined;
  const stages = evaluated.map(({ definition, result }): Stage => {
    const { evaluate: _evaluate, pending, blocked, ...base } = definition;
    const stale = Boolean(result.stale);
    if (blocked) return { ...base, status: 'blocked', stale, detail: blocked };
    if (result.settled) {
      return { ...base, status: definition.lane === 'context' ? 'done' : 'drafted', stale, detail: result.detail };
    }
    const missing = definition.requires.filter((id) => !settledIds.has(id));
    if (missing.length) {
      return { ...base, status: 'waiting', stale, detail: `Comes after ${missing.map(stageName).join(' and ')}.` };
    }
    const stage: Stage = { ...base, status: next ? 'ready' : 'next', stale, detail: result.stale ? result.detail : pending };
    next ??= stage;
    return stage;
  });

  const started = Boolean(state.brief.product || state.brief.decision || state.journey ||
    state.snapshots.length || state.drafts.length);
  const total = stages.filter((stage) => stage.status !== 'blocked').length;
  return { started, stages, next, settled: settledIds.size, total };
}

export function visibleTools(state: Workspace): ToolId[] {
  const framed = Boolean(state.brief.decision || state.journey);
  return [
    'intake', 'repository',
    ...(framed || state.snapshots.length ? ['graph' as const] : []),
    ...(framed || state.drafts.length ? ['drafts' as const] : []),
    ...(framed ? ['propagate' as const] : []),
  ];
}

export function projectName(state: Workspace) {
  return state.brief.product || state.brief.project || 'Untitled study';
}
