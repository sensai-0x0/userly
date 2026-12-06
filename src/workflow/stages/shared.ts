// Defaults shared by every stage profile, so policy is defined once (base.md §7: no duplicated prompts).
import { behaviourProfile, type BehaviourProfile } from '../behaviour.ts';

type StageSpecific = Pick<BehaviourProfile,
  'id' | 'stage' | 'role' | 'purpose' | 'objective' | 'requiredContext' | 'optionalContext' | 'outputSchema' |
  'interactionStyle' | 'validationRules'> & Partial<Pick<BehaviourProfile, 'prohibitedActions' | 'permittedTools'>>;

export function standardProfile(specific: StageSpecific): BehaviourProfile {
  return behaviourProfile.parse({
    permittedTools: ['template', 'model_generate', 'model_repair'],
    prohibitedActions: ['real_collection', 'external_write', 'publication', 'approve_research', 'mutate_state', 'contact_participants'],
    expectedArtifacts: [specific.outputSchema],
    questionStrategy: { mode: 'decision_critical_only', maxQuestionsPerRun: 4 },
    completionCriteria: ['required_sections_present', 'no_placeholder_text', 'unknowns_recorded'],
    approvalRequirements: { documentCompletion: 'none', researchPromotion: 'independent_reviewer' },
    recoveryPolicy: { maxTransientRetries: 2, maxRepairAttempts: 1 },
    modelCallBudget: { maxCallsPerRun: 3, maxContextChars: 24_000 },
    ...specific,
  });
}
