// Change propagation across the research and development corpus. A change found at any artifact
// can be pushed back to the upstream artifacts it contradicts, then forward through every
// dependant and derived document. Planning is pure and deterministic; nothing is persisted here.
import { z } from 'zod';
import { artifactKind, artifactKinds, text, type ArtifactKind } from './artifacts.ts';
import { phases, transitionsOf } from './machine.ts';
import {
  artifactProfiles, corpusDocumentIds, corpusDocuments, tools, type CorpusDocumentId, type Tool,
} from './corpus.ts';

export type Direction = 'backward' | 'origin' | 'forward';

export interface PropagationStep {
  readonly kind: ArtifactKind;
  readonly action: 'revise' | 'refresh';
  readonly direction: Direction;
  readonly tool: Tool;
  /** Direct upstream artifacts that are also changing in this plan. */
  readonly changedInputs: readonly ArtifactKind[];
  readonly tokens: number;
}

export interface DocumentUpdate {
  readonly id: CorpusDocumentId;
  readonly changedSources: readonly ArtifactKind[];
  readonly tokens: number;
}

export interface PropagationPlan {
  readonly origin: ArtifactKind;
  readonly backTo: readonly ArtifactKind[];
  readonly summary: string;
  readonly steps: readonly PropagationStep[];
  readonly documents: readonly DocumentUpdate[];
  readonly toolSwitches: number;
  readonly tokens: { readonly targeted: number; readonly full: number; readonly savedPercent: number };
}

export const propagationRequest = z.strictObject({
  origin: artifactKind,
  backTo: z.array(artifactKind).max(artifactKinds.length).default([]),
  summary: text,
  history: z.array(z.enum(tools)).max(500).default([]),
});
export type PropagationRequest = z.input<typeof propagationRequest>;

/** Direct inputs: declared needs and tracks plus the previous artifact written in the same phase. */
const upstream = new Map<ArtifactKind, readonly ArtifactKind[]>(phases.flatMap((phase) => {
  const writers = transitionsOf(phase).filter((step) => step.role === 'author' && step.artifact);
  return writers.map((step, index) => {
    const previous = index > 0 ? [writers[index - 1].artifact!] : [];
    const inputs = [...(step.needs ?? []), ...(step.tracks ?? []), ...previous];
    return [step.artifact!, [...new Set(inputs)].filter((kind) => kind !== step.artifact)] as const;
  });
}));

const downstream = new Map<ArtifactKind, readonly ArtifactKind[]>(artifactKinds.map((kind) => [
  kind, artifactKinds.filter((candidate) => upstreamOf(candidate).includes(kind)),
]));

export function upstreamOf(kind: ArtifactKind): readonly ArtifactKind[] {
  return upstream.get(kind) ?? [];
}

function closure(start: ArtifactKind, next: (kind: ArtifactKind) => readonly ArtifactKind[]): ReadonlySet<ArtifactKind> {
  const seen = new Set<ArtifactKind>();
  const queue = [...next(start)];
  while (queue.length) {
    const kind = queue.shift()!;
    if (!seen.has(kind)) { seen.add(kind); queue.push(...next(kind)); }
  }
  return seen;
}

export const ancestorsOf = (kind: ArtifactKind) => closure(kind, upstreamOf);
export const descendantsOf = (kind: ArtifactKind) => closure(kind, (item) => downstream.get(item) ?? []);

/** Default backtracking candidates: the artifacts a change most directly contradicts. */
export function suggestedBacktrack(kind: ArtifactKind): ArtifactKind[] {
  return [...upstreamOf(kind)];
}

/**
 * First-order Markov prediction of the next tool from observed tool sequences.
 * Ties and unseen transitions fall back to the canonical tool order.
 */
export function predictNextTool(history: readonly Tool[], current: Tool, candidates: readonly Tool[]): Tool | undefined {
  const counts = new Map<Tool, number>();
  history.forEach((tool, index) => {
    if (index > 0 && history[index - 1] === current) counts.set(tool, (counts.get(tool) ?? 0) + 1);
  });
  return [...candidates].sort((a, b) =>
    (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || tools.indexOf(a) - tools.indexOf(b))[0];
}

/** Topological order over the affected set, preferring the current tool, then the predicted one. */
function orderAffected(affected: ReadonlySet<ArtifactKind>, history: readonly Tool[]): ArtifactKind[] {
  const order: ArtifactKind[] = [];
  const pending = new Set(affected);
  while (pending.size) {
    const ready = [...pending].filter((kind) => upstreamOf(kind).every((input) => !pending.has(input)));
    const current = order.length ? artifactProfiles[order.at(-1)!].tool : undefined;
    const sameTool = ready.filter((kind) => artifactProfiles[kind].tool === current);
    const predicted = current && predictNextTool(history, current, ready.map((kind) => artifactProfiles[kind].tool));
    const pool = sameTool.length ? sameTool : ready.filter((kind) => !predicted || artifactProfiles[kind].tool === predicted);
    const next = [...pool].sort((a, b) => artifactKinds.indexOf(a) - artifactKinds.indexOf(b))[0];
    order.push(next);
    pending.delete(next);
  }
  return order;
}

function documentUpdates(affected: ReadonlySet<ArtifactKind>): DocumentUpdate[] {
  return corpusDocumentIds.flatMap((id) => {
    const document = corpusDocuments[id];
    const changedSources = document.sources.filter((source) => affected.has(source));
    if (!changedSources.length) return [];
    const share = changedSources.length / document.sources.length;
    return [{ id, changedSources, tokens: Math.ceil(document.tokens * share) }];
  });
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const fullCorpusTokens = sum(artifactKinds.map((kind) => artifactProfiles[kind].tokens)) +
  sum(corpusDocumentIds.map((id) => corpusDocuments[id].tokens));

/** Build a revision plan. Throws a ZodError or an Error naming the invalid input. */
export function planPropagation(request: PropagationRequest): PropagationPlan {
  const { origin, backTo, summary, history } = propagationRequest.parse(request);
  const ancestors = ancestorsOf(origin);
  const invalid = backTo.filter((kind) => !ancestors.has(kind));
  if (invalid.length) throw new Error(invalid.join(', ') + ' is not upstream of ' + origin);
  const roots = new Set<ArtifactKind>([origin, ...backTo]);
  const affected = new Set<ArtifactKind>([...roots].flatMap((kind) => [kind, ...descendantsOf(kind)]));
  const steps = orderAffected(affected, history).map((kind): PropagationStep => ({
    kind,
    action: roots.has(kind) ? 'revise' : 'refresh',
    direction: kind === origin ? 'origin' : roots.has(kind) ? 'backward' : 'forward',
    tool: artifactProfiles[kind].tool,
    changedInputs: upstreamOf(kind).filter((input) => affected.has(input)),
    tokens: artifactProfiles[kind].tokens,
  }));
  const documents = documentUpdates(affected);
  const targeted = sum(steps.map((step) => step.tokens)) + sum(documents.map((document) => document.tokens));
  return {
    origin, backTo: [...new Set(backTo)], summary, steps, documents,
    toolSwitches: steps.slice(1).filter((step, index) => step.tool !== steps[index].tool).length,
    tokens: { targeted, full: fullCorpusTokens, savedPercent: Math.round((1 - targeted / fullCorpusTokens) * 100) },
  };
}
