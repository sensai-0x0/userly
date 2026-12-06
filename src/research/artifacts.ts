/**
 * Research artifacts: saved browser drafts as persistent, versioned objects.
 * Each version keeps the exact inputs it was made from (its draft key), so
 * Userly can say which inputs changed since, without guessing. Drafts are
 * plans; evidence sections are kept apart from the plan. Pure.
 */
import { draftKey } from './workspace-keys.ts';
import type { DraftKind, Workspace } from './workspace.ts';

type SavedDraft = Workspace['drafts'][number];

export const artifactKinds = ['survey', 'pmf', 'usability', 'decision', 'issue', 'live'] as const satisfies readonly DraftKind[];

export const artifactInfo: Record<DraftKind, { title: string; gate: string; purpose: string; consent: boolean }> = {
  survey: { title: 'Survey guide', gate: 'G02', purpose: 'Neutral questions about needs and alternatives.', consent: true },
  pmf: { title: 'PMF experiment', gate: 'G03', purpose: 'An experiment that could prove an assumption wrong.', consent: false },
  usability: { title: 'Usability protocol', gate: 'G04', purpose: 'How participants will attempt the mapped journey.', consent: true },
  decision: { title: 'Decision memo', gate: 'G04', purpose: 'The recommendation and the evidence it depends on.', consent: false },
  issue: { title: 'Delivery issue', gate: 'G04', purpose: 'The change handed to engineering, linked to evidence and code.', consent: false },
  live: { title: 'Live event plan', gate: 'G05', purpose: 'How the shipped change will be measured.', consent: true },
};

/** Positions in the draft key, in `draftKey` order. */
const inputLabels = ['Artifact type', 'Product', 'Decision', 'Journey', 'Consent plan', 'Assumptions', 'Audience, questions and constraints', 'Journey file', 'Pinned snapshot'];

/** Inputs that differ between the key a version was saved with and the current key. */
export function changedInputs(savedKey: string, currentKey: string): string[] {
  if (savedKey === currentKey) return [];
  let saved: unknown; let current: unknown;
  try { saved = JSON.parse(savedKey); current = JSON.parse(currentKey); } catch { return ['Inputs (unreadable record)']; }
  if (!Array.isArray(saved) || !Array.isArray(current)) return ['Inputs (unreadable record)'];
  return inputLabels.filter((_, index) => JSON.stringify(saved[index] ?? null) !== JSON.stringify(current[index] ?? null));
}

export type ArtifactStatus = 'none' | 'current' | 'stale';

export interface Artifact {
  kind: DraftKind;
  title: string;
  gate: string;
  purpose: string;
  consent: boolean;
  /** Newest first. Older versions are kept, never overwritten. */
  versions: readonly SavedDraft[];
  status: ArtifactStatus;
  /** For the latest version: inputs that changed since it was saved. */
  changed: readonly string[];
}

export function artifactLibrary(state: Workspace): Artifact[] {
  return artifactKinds.map((kind) => {
    const versions = state.drafts.filter((draft) => draft.kind === kind).reverse();
    const latest = versions[0];
    const current = draftKey(state, kind);
    const status: ArtifactStatus = !latest ? 'none' : latest.key === current ? 'current' : 'stale';
    return { kind, ...artifactInfo[kind], versions, status, changed: latest ? changedInputs(latest.key, current) : [] };
  });
}

/** Case-insensitive match on title, purpose and saved content. */
export function searchArtifacts(artifacts: readonly Artifact[], query: string): Artifact[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [...artifacts];
  return artifacts.filter((artifact) => {
    const text = [artifact.title, artifact.purpose, ...artifact.versions.map((version) => version.content)].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

export interface DraftSections {
  title: string;
  /** Facts the draft was built from (the header list). */
  inputs: readonly string[];
  /** The plan: what the draft proposes to do. Interpretation, not evidence. */
  plan: readonly string[];
  /** What evidence exists and what is still open. Kept apart from the plan. */
  evidence: readonly string[];
}

/** Split a rendered draft into inputs, plan and evidence. Unknown structure degrades to plan lines. */
export function draftSections(content: string): DraftSections {
  const lines = content.split('\n');
  const title = lines.find((line) => line.startsWith('# '))?.slice(2).trim() ?? 'Draft';
  const bullets = (from: number, to: number) => lines.slice(from, to).filter((line) => line.startsWith('- ')).map((line) => line.slice(2).trim());
  const plan = lines.findIndex((line) => line.trim() === '## Plan');
  const evidence = lines.findIndex((line) => line.trim().startsWith('## Evidence'));
  if (plan < 0) return { title, inputs: [], plan: bullets(0, lines.length), evidence: [] };
  return {
    title,
    inputs: bullets(0, plan),
    plan: bullets(plan, evidence < 0 ? lines.length : evidence),
    evidence: evidence < 0 ? [] : bullets(evidence, lines.length),
  };
}
