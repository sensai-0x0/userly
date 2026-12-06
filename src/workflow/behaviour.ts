// Stage behaviour profile contract (base.md §7). Profiles configure one model interface; they
// never authorise actions. Enforcement of prohibited actions lives in the runner, not the prompt.
import { z } from 'zod';
import { lifecycleStage } from './lifecycle.ts';

const line = z.string().trim().min(1).max(600);
const key = z.string().regex(/^[a-z][a-z0-9_]{1,62}$/);

export const permittedTools = ['template', 'model_generate', 'model_repair', 'engine_methods'] as const;
export const prohibitedActions = [
  'real_collection', 'external_write', 'publication', 'deployment', 'instrumentation',
  'approve_research', 'mutate_state', 'contact_participants',
] as const;
export type ProhibitedAction = (typeof prohibitedActions)[number];

/** Every profile must prohibit these: they need independent human approval outside this milestone. */
export const mandatoryProhibitions: readonly ProhibitedAction[] = [
  'real_collection', 'external_write', 'publication', 'approve_research', 'mutate_state',
];

export const completionChecks = [
  'required_sections_present', 'no_placeholder_text', 'assumptions_classified', 'unknowns_recorded',
] as const;

export const behaviourProfile = z.strictObject({
  id: key,
  stage: lifecycleStage,
  purpose: line,
  role: z.string().trim().min(1).max(80),
  objective: line,
  requiredContext: z.array(key).max(20),
  optionalContext: z.array(key).max(30),
  permittedTools: z.array(z.enum(permittedTools)).min(1),
  prohibitedActions: z.array(z.enum(prohibitedActions)).min(1),
  expectedArtifacts: z.array(key).min(1).max(12),
  outputSchema: key,
  questionStrategy: z.strictObject({
    mode: z.enum(['decision_critical_only', 'none']),
    maxQuestionsPerRun: z.number().int().min(0).max(5),
  }),
  interactionStyle: line,
  completionCriteria: z.array(z.enum(completionChecks)).min(1),
  validationRules: z.array(line).min(1).max(12),
  approvalRequirements: z.strictObject({
    documentCompletion: z.literal('none'),
    researchPromotion: z.literal('independent_reviewer'),
  }),
  recoveryPolicy: z.strictObject({
    maxTransientRetries: z.number().int().min(0).max(5),
    maxRepairAttempts: z.number().int().min(0).max(3),
  }),
  modelCallBudget: z.strictObject({
    maxCallsPerRun: z.number().int().min(0).max(10),
    maxContextChars: z.number().int().min(1_000).max(60_000),
  }),
}).superRefine((profile, context) => {
  for (const action of mandatoryProhibitions) {
    if (!profile.prohibitedActions.includes(action)) {
      context.addIssue({ code: 'custom', path: ['prohibitedActions'], message: 'Must prohibit ' + action });
    }
  }
  if (!profile.expectedArtifacts.includes(profile.outputSchema)) {
    context.addIssue({ code: 'custom', path: ['outputSchema'], message: 'Output schema must be an expected artifact' });
  }
  const overlap = profile.requiredContext.filter((item) => profile.optionalContext.includes(item));
  if (overlap.length) context.addIssue({ code: 'custom', path: ['optionalContext'], message: 'Context is both required and optional' });
});

export type BehaviourProfile = z.infer<typeof behaviourProfile>;
