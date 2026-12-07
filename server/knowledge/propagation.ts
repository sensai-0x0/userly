// Bounded knowledge propagation (RF-08). A committed change marks downstream dependants stale
// (breadth-first, cycle-safe, depth-bounded, scope-bound) and proposes backfills for upstream
// records whose declared unknowns the change now answers. Proposals are never applied here.
import type { BackfillProposal, MemoryKnowledgeStore } from './store.ts';

export interface CommittedChange {
  readonly tenantId: string;
  readonly projectId: string;
  readonly id: string;
  readonly revision: number;
  /** Facts the committed change establishes, keyed by field. */
  readonly facts: Readonly<Record<string, unknown>>;
}

export interface StaleMark { readonly id: string; readonly depth: number; readonly because: readonly string[] }

export interface ImpactReport {
  readonly origin: string;
  readonly stale: readonly StaleMark[];
  readonly proposals: readonly BackfillProposal[];
  readonly truncated: boolean;
}

export interface PropagationOptions { readonly maxDepth?: number }

const defaultMaxDepth = 8;

function markDownstream(store: MemoryKnowledgeStore, change: CommittedChange, origin: string, maxDepth: number) {
  const stale: StaleMark[] = [];
  const visited = new Set<string>([change.id]);
  let frontier: Array<{ id: string; path: readonly string[] }> = [{ id: change.id, path: [origin] }];
  let truncated = false;
  for (let depth = 1; frontier.length > 0; depth += 1) {
    const next: typeof frontier = [];
    for (const { id, path } of frontier) {
      for (const dependant of store.dependants(change.tenantId, change.projectId, id)) {
        if (visited.has(dependant.id)) continue;
        if (depth > maxDepth) { truncated = true; continue; }
        visited.add(dependant.id);
        stale.push({ id: dependant.id, depth, because: path });
        store.markStale(change.tenantId, change.projectId, dependant.id, path);
        next.push({ id: dependant.id, path: [...path, dependant.id] });
      }
    }
    frontier = next;
  }
  return { stale, truncated };
}

/** Upstream records (transitively) whose unknown fields this change states. Nothing is inferred. */
function backfills(store: MemoryKnowledgeStore, change: CommittedChange, origin: string): BackfillProposal[] {
  const proposals: BackfillProposal[] = [];
  const seen = new Set<string>();
  const queue = [...(store.get(change.tenantId, change.projectId, change.id)?.dependsOn ?? [])];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const upstream = store.get(change.tenantId, change.projectId, id);
    if (!upstream) continue;
    for (const field of upstream.unknowns) {
      if (!(field in change.facts)) continue;
      proposals.push(store.remember({
        targetId: upstream.id, baseVersion: upstream.version, field, value: change.facts[field], evidenceRef: origin,
        reason: 'A previously unknown fact was supplied by downstream evidence.', uncertainty: 'medium',
      }, { tenantId: change.tenantId, projectId: change.projectId }));
    }
    queue.push(...upstream.dependsOn);
  }
  return proposals;
}

export function propagateChange(store: MemoryKnowledgeStore, change: CommittedChange, options: PropagationOptions = {}): ImpactReport {
  const origin = `${change.id}@${change.revision}`;
  const { stale, truncated } = markDownstream(store, change, origin, options.maxDepth ?? defaultMaxDepth);
  return { origin, stale, proposals: backfills(store, change, origin), truncated };
}
