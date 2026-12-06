/**
 * The state experience of a browser project step, in the same four-state
 * vocabulary as the studio's documentation stages (INACTIVE, ACTIVE, FINISHED,
 * ERROR). Browser steps are saved synchronously, so they are only ever INACTIVE
 * or FINISHED at rest; ACTIVE and ERROR belong to operations in flight (a
 * snapshot capture, a documentation run) and are shown by those views. Pure.
 */
import type { ProjectProgress, Stage } from './progress.ts';

export type StepState = 'INACTIVE' | 'FINISHED';

export interface StepExperience {
  state: StepState;
  /** Same headlines as the studio (`view-model.ts`). */
  headline: string;
  /** Plain-language status for this step. */
  reason: string;
  /** Earlier steps that must be settled first, with where to settle them. */
  prerequisites: readonly { title: string; href: string; settled: boolean }[];
  /** What finishing the step produces, and what it is not. */
  output: string;
  /** The action that moves this step forward, if any is possible now. */
  action?: { label: string; href: string };
}

const outputs: Record<string, string> = {
  intake: 'A saved decision and journey. Every later step builds on them.',
  repository: 'One repository pinned at an exact commit, so findings point at real code.',
  journey: 'A link from the journey to the file that renders it.',
  survey: 'A survey guide draft. It is a plan, not evidence, until participants answer it.',
  pmf: 'A PMF experiment draft that tries to prove an assumption wrong.',
  usability: 'A usability protocol draft for the mapped journey.',
  decision: 'A decision memo draft that names the evidence it depends on.',
  development: 'A delivery issue draft that hands the change to engineering.',
  live: 'Live measurement of the shipped change. It comes after the proof of concept.',
};

export function stepExperience(stage: Stage, progress: ProjectProgress): StepExperience {
  const prerequisites = stage.requires.map((id) => {
    const required = progress.stages.find((item) => item.id === id);
    return {
      title: required?.title ?? id,
      href: required?.href ?? '#studio',
      settled: required?.status === 'done' || required?.status === 'drafted',
    };
  });
  const output = outputs[stage.id] ?? stage.summary;
  if (stage.status === 'done' || stage.status === 'drafted') {
    return {
      state: 'FINISHED', headline: 'Finished', output, prerequisites,
      reason: stage.status === 'drafted' ? 'Drafted. It still needs reviewed participant evidence.' : stage.detail || 'Inputs saved.',
      action: { label: stage.status === 'drafted' ? 'Open the draft' : 'Review the inputs', href: stage.href },
    };
  }
  if (stage.status === 'blocked') {
    return { state: 'INACTIVE', headline: 'Later', reason: stage.detail, output, prerequisites };
  }
  if (stage.status === 'waiting') {
    return { state: 'INACTIVE', headline: 'Waiting on earlier steps', reason: stage.detail, output, prerequisites };
  }
  return {
    state: 'INACTIVE', headline: 'Ready when you are', output, prerequisites,
    reason: stage.stale ? stage.detail : 'Nothing runs until you start it.',
    action: { label: stage.action, href: stage.href },
  };
}
