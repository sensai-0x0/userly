/**
 * Product understanding derived from the browser study: what depends on what
 * (impact), what is missing (gaps), what disagrees (contradictions) and what
 * changed (timeline). Every item is computed from saved state. Nothing is
 * inferred from text, and hypotheses are never counted as evidence. Pure.
 */
import { artifactLibrary } from './artifacts.ts';
import type { ProjectProgress, Stage } from './progress.ts';
import { studyBrief } from './study-brief.ts';
import { currentSnapshot } from './workspace-keys.ts';
import type { Workspace } from './workspace.ts';

/** Every stage that depends on `id`, directly or through other stages. */
export function impactOf(stages: readonly Stage[], id: string): Stage[] {
  const found = new Set<string>();
  const visit = (parent: string) => {
    for (const stage of stages) {
      if (stage.requires.includes(parent) && !found.has(stage.id)) {
        found.add(stage.id);
        visit(stage.id);
      }
    }
  };
  visit(id);
  return stages.filter((stage) => found.has(stage.id));
}

/** Every stage `id` depends on, directly or indirectly. */
export function dependenciesOf(stages: readonly Stage[], id: string): Stage[] {
  const found = new Set<string>();
  const visit = (child: string) => {
    for (const parent of stages.find((stage) => stage.id === child)?.requires ?? []) {
      if (!found.has(parent)) { found.add(parent); visit(parent); }
    }
  };
  visit(id);
  return stages.filter((stage) => found.has(stage.id));
}

export interface Insight {
  id: string;
  title: string;
  detail: string;
  href: string;
}

/** Unknowns that hold up a step, most blocking first. */
export function gaps(state: Workspace, progress: ProjectProgress): Insight[] {
  const titles = new Map(progress.stages.map((stage) => [stage.id, stage.title]));
  return studyBrief(state, progress).unknown
    .filter((fact) => fact.usedBy.length > 0)
    .sort((a, b) => b.usedBy.length - a.usedBy.length)
    .map((fact) => ({
      id: 'gap-' + fact.id,
      title: `${fact.label} ${/s$|to test$/.test(fact.label) ? 'are' : 'is'} unknown`,
      detail: `Needed by ${fact.usedBy.map((id) => titles.get(id) ?? id).join(', ')}.`,
      href: fact.href ?? '#studio',
    }));
}

/** Places where saved work disagrees with the current brief or code. */
export function contradictions(state: Workspace): Insight[] {
  const found: Insight[] = [];
  for (const artifact of artifactLibrary(state)) {
    if (artifact.status === 'stale') {
      found.push({
        id: 'stale-' + artifact.kind,
        title: `${artifact.title} no longer matches the brief`,
        detail: `It was drafted before these changed: ${artifact.changed.join(', ')}.`,
        href: '#studio/artifacts/' + artifact.kind,
      });
    }
  }
  const snapshot = currentSnapshot(state);
  if (state.linkedPath && snapshot && !snapshot.files.some((file) => file.path === state.linkedPath)) {
    found.push({
      id: 'missing-file',
      title: 'The journey file is not in the pinned code',
      detail: `${state.linkedPath} is not part of ${snapshot.repository} at ${snapshot.commit.slice(0, 12)}.`,
      href: '#studio/codebase',
    });
  }
  return found;
}

export interface Change { id: string; at: string; title: string; detail: string }

/** What changed, newest first, from the timestamps saved state actually records. */
export function changeTimeline(state: Workspace): Change[] {
  const titles: Record<string, string> = { survey: 'Survey guide', pmf: 'PMF experiment', usability: 'Usability protocol', decision: 'Decision memo', issue: 'Delivery issue', live: 'Live event plan' };
  const drafts = state.drafts.map((draft) => ({
    id: draft.id, at: draft.createdAt, title: `${titles[draft.kind] ?? draft.kind} drafted`,
    detail: draft.snapshotId ? 'Built against the pinned code.' : 'Built without pinned code.',
  }));
  const snapshots = state.snapshots.map((snapshot) => ({
    id: snapshot.id + snapshot.capturedAt, at: snapshot.capturedAt, title: 'Code pinned',
    detail: `${snapshot.repository} at ${snapshot.commit.slice(0, 12)}${snapshot.source === 'fixture' ? ' (synthetic sample)' : ''}.`,
  }));
  return [...drafts, ...snapshots].sort((a, b) => b.at.localeCompare(a.at));
}

export interface Understanding {
  assumptions: readonly string[];
  /** Participant evidence registered in the browser. Always empty until a research service is connected. */
  evidence: readonly string[];
  gaps: Insight[];
  contradictions: Insight[];
  changes: Change[];
}

export function understanding(state: Workspace, progress: ProjectProgress): Understanding {
  return {
    assumptions: state.brief.hypotheses ?? [],
    evidence: [],
    gaps: gaps(state, progress),
    contradictions: contradictions(state),
    changes: changeTimeline(state),
  };
}
