// Artifact-level relationships for Product Impact (BE-M01), change detection (M07), instance-level
// propagation (M08) and the governance a revision needs (M09). Pure and read-only: propagation lists
// what a change would affect and never revises anything. Revisions still go through the gate.
import { z } from 'zod';
import { artifactKind, identifier } from './artifacts.ts';
import type { Artifact, Project } from './contracts.ts';
import { impactContractVersion, stepOf, traceStep, traceSteps, type TraceStep } from './impact.ts';
import { isActive, kindLabel, reviewable } from './impact-records.ts';

export class ImpactLookupError extends Error {
  readonly code: 'ARTIFACT_NOT_FOUND' | 'NO_PREVIOUS_REVISION';
  constructor(code: ImpactLookupError['code'], message: string) {
    super(message);
    this.name = 'ImpactLookupError';
    this.code = code;
  }
}

export const relationshipTypes = ['depends_on', 'informs', 'tests', 'evidences', 'implements', 'delivers', 'measures', 'revises'] as const;
export type RelationshipType = (typeof relationshipTypes)[number];

/** An input edge is typed by the step of the artifact that consumes it. */
const typeByTarget = {
  intent: 'depends_on', assumptions: 'informs', research_plan: 'informs', evidence: 'tests',
  decision: 'evidences', engineering_change: 'implements', delivery: 'delivers', outcome: 'measures',
} as const satisfies Record<TraceStep, RelationshipType>;

const graphNode = z.strictObject({ id: identifier, kind: artifactKind, step: traceStep, revision: z.number().int().min(0), active: z.boolean() });
const edge = z.strictObject({ from: identifier, to: identifier, type: z.enum(relationshipTypes) });

export const relationshipsResponse = z.strictObject({
  contractVersion: z.literal(impactContractVersion), projectId: identifier, revision: z.number().int().min(0),
  nodes: z.array(graphNode), edges: z.array(edge),
  unresolved: z.array(z.strictObject({ artifactId: identifier, input: z.string() })),
  cycles: z.array(z.array(identifier)),
});

const nodeOf = ({ id, kind, revision, supersededBy }: Artifact) => ({ id, kind, step: stepOf(kind), revision, active: supersededBy === undefined });

const find = (project: Project, id: string) =>
  project.artifacts.find((item) => item.id === id) ?? notFound();

function notFound(): never {
  throw new ImpactLookupError('ARTIFACT_NOT_FOUND', 'No artifact has this ID in the project.');
}

/** Strongly connected components of size > 1, or self-loops: cycles that must not be followed. */
function findCycles(ids: readonly string[], next: (id: string) => readonly string[]): string[][] {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];
  const visit = (id: string) => {
    index.set(id, index.size);
    low.set(id, index.get(id)!);
    stack.push(id);
    onStack.add(id);
    for (const target of next(id)) {
      if (!index.has(target)) { visit(target); low.set(id, Math.min(low.get(id)!, low.get(target)!)); }
      else if (onStack.has(target)) low.set(id, Math.min(low.get(id)!, index.get(target)!));
    }
    if (low.get(id) === index.get(id)) {
      const component: string[] = [];
      let member: string;
      do { member = stack.pop()!; onStack.delete(member); component.push(member); } while (member !== id);
      if (component.length > 1 || next(id).includes(id)) cycles.push(component.sort());
    }
  };
  for (const id of ids) if (!index.has(id)) visit(id);
  return cycles;
}

export function relationships(project: Project): z.output<typeof relationshipsResponse> {
  const known = new Set(project.artifacts.map(({ id }) => id));
  const edges = project.artifacts.flatMap((artifact) => [
    ...artifact.inputs.filter((input) => known.has(input)).map((input) => ({ from: input, to: artifact.id, type: typeByTarget[stepOf(artifact.kind)] })),
    ...(artifact.revises && known.has(artifact.revises) ? [{ from: artifact.revises, to: artifact.id, type: 'revises' as const }] : []),
  ]);
  const unresolved = project.artifacts.flatMap((artifact) =>
    artifact.inputs.filter((input) => !known.has(input)).map((input) => ({ artifactId: artifact.id, input })));
  const dependants = (id: string) => edges.filter(({ from, type }) => from === id && type !== 'revises').map(({ to }) => to);
  return {
    contractVersion: impactContractVersion, projectId: project.id, revision: project.revision,
    nodes: project.artifacts.map(nodeOf), edges, unresolved, cycles: findCycles(project.artifacts.map(({ id }) => id), dependants),
  };
}

export const affectedResponse = z.strictObject({
  contractVersion: z.literal(impactContractVersion), projectId: identifier, revision: z.number().int().min(0),
  origin: graphNode,
  affected: z.array(graphNode.extend({ path: z.array(identifier).min(2), reason: z.string() })),
  steps: z.array(traceStep),
  governance: z.strictObject({
    command: z.literal('revise_artifact'), role: z.literal('author'), target: z.string(), concurrency: z.string(),
    reviewBy: z.enum(['independent human reviewer', 'reviewed through a later step']), preview: z.string(),
  }),
});

/** Active artifacts that use `id` directly or transitively, breadth first, each with the path that reaches it. */
export function affectedBy(project: Project, id: string): z.output<typeof affectedResponse> {
  const origin = find(project, id);
  const byId = new Map(project.artifacts.map((item) => [item.id, item]));
  const seen = new Set([id]);
  const queue: string[][] = [[id]];
  const affected: z.output<typeof affectedResponse>['affected'] = [];
  while (queue.length) {
    const path = queue.shift()!;
    const current = path.at(-1)!;
    for (const dependant of project.artifacts.filter((item) => isActive(item) && item.inputs.includes(current))) {
      if (seen.has(dependant.id)) continue;
      seen.add(dependant.id);
      const next = [...path, dependant.id];
      affected.push({ ...nodeOf(dependant), path: next, reason: 'Uses the ' + kindLabel(byId.get(current)!.kind) + ' as an input.' });
      queue.push(next);
    }
  }
  const touched = new Set(affected.map(({ step }) => step));
  return {
    contractVersion: impactContractVersion, projectId: project.id, revision: project.revision, origin: nodeOf(origin), affected,
    steps: traceSteps.filter((step) => touched.has(step)),
    governance: {
      command: 'revise_artifact', role: 'author', target: 'The active artifact ID and its current digest.',
      concurrency: 'The expected project revision.',
      reviewBy: reviewable(origin.kind) ? 'independent human reviewer' : 'reviewed through a later step',
      preview: 'POST /api/v1/projects/' + project.id + '/assess returns the gate result and impact without writing.',
    },
  };
}

export const changesResponse = z.strictObject({
  contractVersion: z.literal(impactContractVersion), projectId: identifier,
  artifactId: identifier, previous: identifier, kind: artifactKind, step: traceStep,
  changed: z.array(z.strictObject({ path: z.string(), change: z.enum(['added', 'removed', 'changed']) })),
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Field paths that differ. Arrays and scalars compare as whole values; objects recurse. */
function differences(before: unknown, after: unknown, path: string): z.output<typeof changesResponse>['changed'] {
  if (isRecord(before) && isRecord(after)) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].sort().flatMap((key) =>
      differences(before[key], after[key], path ? path + '.' + key : key));
  }
  if (before === undefined && after !== undefined) return [{ path, change: 'added' }];
  if (before !== undefined && after === undefined) return [{ path, change: 'removed' }];
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ path, change: 'changed' }];
}

/** What a revision changed relative to the artifact it replaced. Paths only, never values. */
export function changesOf(project: Project, id: string): z.output<typeof changesResponse> {
  const artifact = find(project, id);
  if (!artifact.revises) throw new ImpactLookupError('NO_PREVIOUS_REVISION', 'This artifact does not revise an earlier one.');
  const previous = find(project, artifact.revises);
  return {
    contractVersion: impactContractVersion, projectId: project.id, artifactId: artifact.id, previous: previous.id,
    kind: artifact.kind, step: stepOf(artifact.kind), changed: differences(previous.data, artifact.data, ''),
  };
}
