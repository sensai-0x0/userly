// Governed continuous improvement (RF-09). The Continuous Improvement capability may propose; it
// never promotes itself. A proposal must be bounded, is scored deterministically against the
// baseline on a versioned dataset, is rejected on any regression, needs an independent human
// reviewer, and is applied by a human as a new, reversible version. Findings are recorded as
// provisional observations in metacognitive memory (ADR-004, option B: advisory only).
import { createHash, randomUUID } from 'node:crypto';
import type { ObservationPort } from '../../packages/metacognitive-memory/src/ports.ts';
import type { Principal } from '../auth.ts';
import type { MappingSpec } from '../processing/pipeline.ts';
import { evaluateSpec, type EvaluationDataset, type EvaluationScore } from './evaluation.ts';

export type { EvaluationDataset } from './evaluation.ts';

export interface Proposal {
  readonly id: string;
  readonly key: string;
  readonly proposerId: string;
  readonly rationale: string;
  readonly spec: MappingSpec;
  readonly baseline: EvaluationScore;
  readonly candidate: EvaluationScore;
  readonly regressions: readonly ('quality' | 'safety')[];
  readonly status: 'awaiting_review' | 'rejected' | 'approved' | 'declined' | 'applied';
  readonly reviewerId: string | null;
}

export interface VersionEntry { readonly version: number; readonly spec: MappingSpec; readonly by: string; readonly at: string }

export interface ImprovementOptions {
  readonly now: () => string;
  readonly observations: ObservationPort;
  readonly initial: Readonly<Record<string, MappingSpec>>;
  readonly dataset: EvaluationDataset;
}

const isHuman = (principal: Principal) => (principal.kind ?? 'human') === 'human';

/** Only per-field transform and allowed values may change; prohibited-field changes are left to evaluation. */
function assertBounded(current: MappingSpec, candidate: MappingSpec): void {
  const sameShape = JSON.stringify(current.target) === JSON.stringify(candidate.target) && current.owner === candidate.owner
    && JSON.stringify(Object.keys(current.fields).sort()) === JSON.stringify(Object.keys(candidate.fields).sort())
    && Object.entries(candidate.fields).every(([field, spec]) => spec.target === current.fields[field].target && spec.required === current.fields[field].required);
  if (!sameShape) throw new Error('UNBOUNDED_CHANGE: only field transforms and allowed values may change.');
}

export function createImprovementService({ now, observations, initial, dataset }: ImprovementOptions) {
  const versions = new Map<string, VersionEntry[]>(Object.entries(initial).map(([key, spec]) => [key, [{ version: 1, spec, by: 'baseline', at: now() }]]));
  const proposals = new Map<string, Proposal>();
  const current = (key: string) => {
    const entries = versions.get(key);
    if (!entries) throw new Error(`BEHAVIOUR_UNKNOWN: "${key}" is not governed.`);
    return entries[entries.length - 1];
  };
  const update = (proposal: Proposal, change: Partial<Proposal>) => {
    const next = { ...proposal, ...change };
    proposals.set(proposal.id, next);
    return next;
  };
  const record = (key: string, entry: Omit<VersionEntry, 'version'>) => {
    const next = { ...entry, version: current(key).version + 1 };
    versions.set(key, [...versions.get(key)!, next]);
    return next;
  };

  return {
    current: (key: string) => current(key).spec,
    history: (key: string) => [...(versions.get(key) ?? [])],

    async propose(proposer: Principal, key: string, spec: MappingSpec, rationale: string): Promise<Proposal> {
      assertBounded(current(key).spec, spec);
      const baseline = evaluateSpec(current(key).spec, dataset);
      const candidate = evaluateSpec(spec, dataset);
      const regressions = [
        ...(candidate.quality < baseline.quality ? ['quality' as const] : []),
        ...(candidate.safety < baseline.safety || candidate.safety < 1 ? ['safety' as const] : []),
      ];
      const proposal: Proposal = {
        id: 'imp-' + randomUUID(), key, proposerId: proposer.id, rationale, spec, baseline, candidate, regressions,
        status: regressions.length > 0 ? 'rejected' : 'awaiting_review', reviewerId: null,
      };
      proposals.set(proposal.id, proposal);
      await observations.appendObservation({
        id: proposal.id, schemaVersion: 'metacognitive-memory-1', scope: `improvement:${key}`, sessionId: proposal.id,
        epochId: `${dataset.datasetId}@${dataset.version}`, layer: 'outer', version: 1, classification: null, severity: null,
        pathwayAction: null, sunkCostRisk: null, epistemicStatus: 'provisional',
        evidenceDigest: createHash('sha256').update(JSON.stringify({ baseline, candidate })).digest('hex'),
        numericFeatures: { baselineQuality: baseline.quality, candidateQuality: candidate.quality, baselineSafety: baseline.safety, candidateSafety: candidate.safety },
        metadata: { rationale, regressions, status: proposal.status }, observedAt: now(),
      });
      return proposal;
    },

    async review(id: string, reviewer: Principal, approve: boolean): Promise<Proposal> {
      const proposal = proposals.get(id);
      if (!proposal || proposal.status !== 'awaiting_review') throw new Error('PROPOSAL_NOT_REVIEWABLE: the proposal is not awaiting review.');
      if (!isHuman(reviewer) || reviewer.role !== 'reviewer' || reviewer.id === proposal.proposerId) {
        throw new Error('INDEPENDENT_REVIEWER_REQUIRED: an independent human reviewer must decide.');
      }
      return update(proposal, { status: approve ? 'approved' : 'declined', reviewerId: reviewer.id });
    },

    async apply(id: string, actor: Principal): Promise<VersionEntry> {
      const proposal = proposals.get(id);
      if (!proposal || proposal.status !== 'approved') throw new Error('NOT_APPROVED: only an approved proposal can be applied.');
      if (!isHuman(actor)) throw new Error('HUMAN_REQUIRED: a person applies approved changes; agents cannot promote them.');
      const entry = record(proposal.key, { spec: proposal.spec, by: actor.id, at: now() });
      update(proposal, { status: 'applied' });
      return entry;
    },

    /** Restores the previous behaviour as a new version, so the change itself stays in history. */
    rollback(key: string, actor: Principal): VersionEntry {
      if (!isHuman(actor)) throw new Error('HUMAN_REQUIRED: a person must roll back a change.');
      const entries = versions.get(key) ?? [];
      if (entries.length < 2) throw new Error('NOTHING_TO_ROLL_BACK: there is no previous version.');
      return record(key, { spec: entries[entries.length - 2].spec, by: actor.id, at: now() });
    },
  };
}
