// User-facing documentation lifecycle. Stages group the existing research phases (machine.ts);
// they never replace them. See docs/adr/0003-execution-state-dimension.md (D-1).
import { z } from 'zod';
import { phases, workflow, type GateId, type PhaseId } from './machine.ts';

export const lifecycleStages = ['ideation', 'discovery', 'pmf', 'poc', 'usability', 'deployment'] as const;
export const lifecycleStage = z.enum(lifecycleStages);
export type LifecycleStage = z.infer<typeof lifecycleStage>;

export interface StageDefinition {
  readonly label: string;
  readonly summary: string;
  readonly phases: readonly PhaseId[];
  /** Stages whose FINISHED documentation must exist before this stage can start. */
  readonly requires: readonly LifecycleStage[];
  /** Stages whose validated documentation is inherited when present, but never blocks. */
  readonly informedBy: readonly LifecycleStage[];
}

export const stageDefinitions = {
  ideation: {
    label: 'Ideation', summary: 'Product vision, problem, audience, objectives and initial assumptions.',
    phases: ['ideation'], requires: [], informedBy: [],
  },
  discovery: {
    label: 'Discovery', summary: 'Current state, research brief, provisional personas and discovery instruments.',
    phases: ['context', 'survey'], requires: ['ideation'], informedBy: [],
  },
  pmf: {
    label: 'PMF', summary: 'Problem and market hypotheses, alternatives and validation experiments.',
    phases: ['pmf'], requires: ['ideation'], informedBy: ['discovery'],
  },
  poc: {
    label: 'POC', summary: 'Proof-of-concept scope, journeys, feature mapping and evaluation plans.',
    phases: ['design', 'development'], requires: ['ideation'], informedBy: ['discovery', 'pmf'],
  },
  usability: {
    label: 'Usability', summary: 'Usability protocols, task scenarios, accessibility and measurement plans.',
    phases: ['usability', 'synthesis'], requires: ['ideation'], informedBy: ['discovery', 'poc'],
  },
  deployment: {
    label: 'Deployment', summary: 'Research handover, feedback strategy and continuous research plans. Documentation only.',
    phases: ['deployment', 'live'], requires: ['ideation'], informedBy: ['discovery', 'pmf', 'poc', 'usability'],
  },
} as const satisfies Record<LifecycleStage, StageDefinition>;

const phaseStage = new Map<PhaseId, LifecycleStage>(lifecycleStages.flatMap((stage) =>
  stageDefinitions[stage].phases.map((phase) => [phase, stage] as const)));

export function stageOfPhase(phase: PhaseId): LifecycleStage {
  const stage = phaseStage.get(phase);
  if (!stage) throw new Error('No lifecycle stage groups phase ' + phase);
  return stage;
}

export function gatesOf(stage: LifecycleStage): GateId[] {
  return [...new Set(stageDefinitions[stage].phases.map((phase) => workflow[phase].gate))];
}

/** All stages that may contribute context to `stage`, required first. */
export function upstreamOf(stage: LifecycleStage): LifecycleStage[] {
  const { requires, informedBy } = stageDefinitions[stage];
  return [...requires, ...informedBy];
}

/** Stages that consume `stage` directly or transitively. */
export function downstreamOf(stage: LifecycleStage): LifecycleStage[] {
  const found = new Set<LifecycleStage>();
  const visit = (source: LifecycleStage) => {
    for (const candidate of lifecycleStages) {
      if (!found.has(candidate) && upstreamOf(candidate).includes(source)) {
        found.add(candidate);
        visit(candidate);
      }
    }
  };
  visit(stage);
  return lifecycleStages.filter((candidate) => found.has(candidate));
}

/** Structural checks: every phase is grouped exactly once and stage dependencies point backwards. */
export function lifecycleProblems(): string[] {
  const problems: string[] = [];
  const grouped = lifecycleStages.flatMap((stage) => stageDefinitions[stage].phases);
  for (const phase of phases) {
    const count = grouped.filter((item) => item === phase).length;
    if (count !== 1) problems.push(phase + ': grouped ' + count + ' times');
  }
  lifecycleStages.forEach((stage, index) => {
    for (const upstream of upstreamOf(stage)) {
      if (lifecycleStages.indexOf(upstream) >= index) problems.push(stage + ': depends forward on ' + upstream);
    }
  });
  return problems;
}
