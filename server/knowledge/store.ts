// Knowledge dependency store (RF-08). This is the knowledge graph, separate from the execution
// graph: nodes are versioned knowledge records with explicit dependencies. History is append-only;
// a stale marker annotates the current version and a backfill creates a new version, so no version
// is ever erased. Edges between artifact kinds must be declared by the artifact model.
import { artifactKinds, type ArtifactKind } from '../../src/workflow/artifacts.ts';
import { upstreamOf } from '../../src/workflow/propagation.ts';

export interface KnowledgeNode {
  readonly tenantId: string;
  readonly projectId: string;
  readonly id: string;
  readonly kind: string;
  readonly version: number;
  readonly dependsOn: readonly string[];
  /** Fields the record could not state yet; downstream evidence may backfill them. */
  readonly unknowns: readonly string[];
  readonly facts: Readonly<Record<string, unknown>>;
  readonly stale?: true;
  readonly staleBecause?: readonly string[];
}

export interface BackfillProposal {
  readonly targetId: string;
  readonly baseVersion: number;
  readonly field: string;
  readonly value: unknown;
  readonly evidenceRef: string;
  readonly reason: string;
  readonly uncertainty: 'low' | 'medium' | 'high';
}

export interface KnowledgeStoreOptions {
  /** Require every edge between artifact kinds to exist in the artifact model (default true). */
  readonly enforceArtifactModel?: boolean;
}

const isArtifactKind = (kind: string): kind is ArtifactKind => (artifactKinds as readonly string[]).includes(kind);
const keyOf = (tenantId: string, projectId: string, id: string) => JSON.stringify([tenantId, projectId, id]);

export class MemoryKnowledgeStore {
  readonly #history = new Map<string, KnowledgeNode[]>();
  readonly #enforce: boolean;
  // A store targets one scope per proposal; proposals carry the target ID only, so remember scope.
  readonly #scopeOfProposal = new WeakMap<BackfillProposal, { tenantId: string; projectId: string }>();

  constructor(options: KnowledgeStoreOptions = {}) {
    this.#enforce = options.enforceArtifactModel ?? true;
  }

  save(node: KnowledgeNode): void {
    if (this.#enforce) this.#checkCausality(node);
    const key = keyOf(node.tenantId, node.projectId, node.id);
    this.#history.set(key, [...(this.#history.get(key) ?? []), structuredClone(node)]);
  }

  #checkCausality(node: KnowledgeNode): void {
    for (const dependency of node.dependsOn) {
      const upstream = this.get(node.tenantId, node.projectId, dependency);
      if (!upstream) continue;
      const declared = isArtifactKind(node.kind) && isArtifactKind(upstream.kind) && upstreamOf(node.kind).includes(upstream.kind);
      if (!declared) throw new Error(`UNSUPPORTED_CAUSALITY: ${node.kind} does not depend on ${upstream.kind} in the artifact model.`);
    }
  }

  get(tenantId: string, projectId: string, id: string): KnowledgeNode | null {
    const versions = this.#history.get(keyOf(tenantId, projectId, id));
    return versions ? structuredClone(versions[versions.length - 1]) : null;
  }

  history(tenantId: string, projectId: string, id: string): KnowledgeNode[] {
    return structuredClone(this.#history.get(keyOf(tenantId, projectId, id)) ?? []);
  }

  /** Nodes in the same tenant and project whose current version depends on `id`. */
  dependants(tenantId: string, projectId: string, id: string): KnowledgeNode[] {
    return [...this.#history.values()].map((versions) => versions[versions.length - 1])
      .filter((node) => node.tenantId === tenantId && node.projectId === projectId && node.dependsOn.includes(id))
      .map((node) => structuredClone(node));
  }

  /** Annotates the current version; it does not create a version or change content. */
  markStale(tenantId: string, projectId: string, id: string, because: readonly string[]): void {
    const key = keyOf(tenantId, projectId, id);
    const versions = this.#history.get(key);
    if (!versions) return;
    const current = versions[versions.length - 1];
    this.#history.set(key, [...versions.slice(0, -1), { ...current, stale: true, staleBecause: [...because] }]);
  }

  remember(proposal: BackfillProposal, scope: { tenantId: string; projectId: string }): BackfillProposal {
    this.#scopeOfProposal.set(proposal, scope);
    return proposal;
  }

  /** Applies a reviewed proposal as a new version, or refuses it when the target moved on. */
  applyProposal(proposal: BackfillProposal): KnowledgeNode {
    const scope = this.#scopeOfProposal.get(proposal);
    if (!scope) throw new Error('PROPOSAL_UNKNOWN: the proposal was not produced by this store.');
    const current = this.get(scope.tenantId, scope.projectId, proposal.targetId);
    if (!current || current.version !== proposal.baseVersion) throw new Error('VERSION_CONFLICT: the target changed since the proposal was prepared.');
    const { stale: _stale, staleBecause: _because, ...rest } = current;
    const next: KnowledgeNode = {
      ...rest, version: current.version + 1, facts: { ...current.facts, [proposal.field]: proposal.value },
      unknowns: current.unknowns.filter((field) => field !== proposal.field),
    };
    this.save(next);
    return next;
  }
}
