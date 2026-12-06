/**
 * The user-facing research lifecycle (Frame → Learn) mapped onto existing
 * identifiers without changing any contract. See
 * docs/design/userly-unified/README.md §3. Pure and import-free at runtime.
 */
import type { ProjectProgress, Stage, StageStatus } from './progress.ts';

export type LifecycleStepId = 'frame' | 'discover' | 'validate' | 'test' | 'build' | 'learn';

export interface LifecycleStep {
  id: LifecycleStepId;
  label: string;
  question: string;
  /** Studio documentation stage (`#studio/<stage>`). */
  studioStage: 'ideation' | 'discovery' | 'pmf' | 'usability' | 'poc' | 'deployment';
  gates: readonly string[];
  /** Browser project stage IDs from `projectProgress`. */
  projectStages: readonly string[];
}

export const lifecycleSteps: readonly LifecycleStep[] = [
  { id: 'frame', label: 'Frame', question: 'Which decision does this research inform, and for which journey?', studioStage: 'ideation', gates: ['G01'], projectStages: ['intake', 'repository', 'journey'] },
  { id: 'discover', label: 'Discover', question: 'Who are the people, what do they need and what do they use today?', studioStage: 'discovery', gates: ['G02'], projectStages: ['survey'] },
  { id: 'validate', label: 'Validate', question: 'Would people choose this over their alternatives?', studioStage: 'pmf', gates: ['G03'], projectStages: ['pmf'] },
  { id: 'test', label: 'Test', question: 'Can people complete the journey, and where do they struggle?', studioStage: 'usability', gates: ['G04'], projectStages: ['usability'] },
  { id: 'build', label: 'Build', question: 'What should engineering change, and on what evidence?', studioStage: 'poc', gates: ['G04'], projectStages: ['decision', 'development'] },
  { id: 'learn', label: 'Learn', question: 'Did the shipped change do what the evidence predicted?', studioStage: 'deployment', gates: ['G05'], projectStages: ['live'] },
];

export interface LifecycleSummary {
  step: LifecycleStep;
  status: StageStatus;
  stages: readonly Stage[];
  /** Steps in this lifecycle step that have saved inputs or drafts. */
  settled: number;
  /** Where to act next inside this step: the next stage if it is here, else the first unsettled stage. */
  href: string;
  stale: boolean;
}

const order: readonly StageStatus[] = ['next', 'ready', 'waiting', 'drafted', 'done', 'blocked'];

/**
 * Roll browser progress up into the six lifecycle steps. A step is `next` when
 * it holds the project's next stage, `done`/`drafted` only when every stage in
 * it is settled, and otherwise takes the most actionable status it contains.
 */
export function lifecycleSummary(progress: ProjectProgress): LifecycleSummary[] {
  return lifecycleSteps.map((step) => {
    const stages = progress.stages.filter((stage) => step.projectStages.includes(stage.id));
    const settledStages = stages.filter((stage) => stage.status === 'done' || stage.status === 'drafted');
    const allSettled = stages.length > 0 && settledStages.length === stages.length;
    const status: StageStatus = allSettled
      ? (stages.every((stage) => stage.status === 'done') ? 'done' : 'drafted')
      : order.find((candidate) => stages.some((stage) => stage.status === candidate && !(candidate === 'done' || candidate === 'drafted'))) ?? 'waiting';
    const target = stages.find((stage) => stage.id === progress.next?.id)
      ?? stages.find((stage) => stage.status !== 'done' && stage.status !== 'drafted') ?? stages[0];
    return {
      step, status, stages, settled: settledStages.length,
      href: target?.href ?? '#studio/' + step.studioStage,
      stale: stages.some((stage) => stage.stale),
    };
  });
}

export function lifecycleStepOfStudioStage(stage: string): LifecycleStep | undefined {
  return lifecycleSteps.find((step) => step.studioStage === stage);
}
