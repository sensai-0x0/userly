import type { LifecycleStage } from './lifecycle.ts';

export const stageEnhancement = {
  ideation: {
    action: 'Clarify the research question',
    instruction: 'Clarify the audience, problem, decision and research objective. Separate assumptions from established facts.',
  },
  discovery: {
    action: 'Sharpen discovery questions',
    instruction: 'Turn leading or vague questions into neutral questions about concrete past behaviour. Preserve evidence references and call out gaps.',
  },
  pmf: {
    action: 'Make hypotheses testable',
    instruction: 'Express hypotheses as falsifiable claims. Distinguish the test, metric and decision rule. Keep supplied thresholds and mark missing thresholds as unknown.',
  },
  poc: {
    action: 'Tighten prototype scope',
    instruction: 'Identify the smallest prototype that tests the stated journey. Separate in-scope work, exclusions and observable success criteria.',
  },
  usability: {
    action: 'Improve usability tasks',
    instruction: 'Use neutral task wording and observable outcomes. Distinguish observed behaviour from interpretations and retain limitations and evidence IDs.',
  },
  deployment: {
    action: 'Refine the handoff plan',
    instruction: 'Organise the handoff into a decision, follow-up owners, monitoring and rollback conditions. Keep approval status explicit and missing owners or thresholds unknown.',
  },
} as const satisfies Record<LifecycleStage, { action: string; instruction: string }>;
