// Stage 4 · Proof of concept (G04 design and development): product and design reviewer.
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const pocDocument: StageTemplate = {
  kind: 'poc_plan', stage: 'poc', title: 'Proof-of-concept plan',
  sections: [
    { id: 'poc_scope', title: 'Prioritised POC scope', guidance: 'Smallest scope that tests the riskiest assumption.',
      source: 'template', required: true, contextKeys: ['poc_features'],
      template: '{{poc_features}}\n\nEverything else is out of scope until the POC has been evaluated.' },
    { id: 'user_journeys', title: 'User journeys', guidance: 'Primary journey as numbered steps.',
      source: 'model', required: true, contextKeys: ['journey', 'audience'],
      template: '**Primary journey:** {{journey}}\n\n1. {{audience}} arrive with a goal.\n2. They complete the core task.\n' +
        '3. They confirm the outcome and know what happens next.' },
    { id: 'feature_goal_map', title: 'Feature-to-goal mapping', guidance: 'Each feature mapped to an objective.',
      source: 'model', required: true, contextKeys: ['poc_features'],
      template: '| Feature | Objective it serves |\n| --- | --- |\n| {{poc_features}} | {{doc:product_vision#objectives}} |' },
    { id: 'evaluation_plan', title: 'Prototype evaluation plan', guidance: 'How the prototype will be evaluated.',
      source: 'template', required: true, contextKeys: ['journey'],
      template: 'Evaluate the prototype with moderated task sessions on "{{journey}}", followed by an accessibility review. ' +
        'Record observations separately from interpretation.' },
    { id: 'dependency_graph', title: 'Research dependency graph', guidance: 'Which earlier documents this plan relies on.',
      source: 'template', required: true, contextKeys: [],
      template: '- Product vision → POC scope and objectives\n- Discovery brief → journeys and segments\n- PMF plan → which risk the POC reduces\n\n' +
        'If any of these change, this plan is marked stale.' },
    { id: 'acceptance_criteria', title: 'Acceptance criteria', guidance: 'Observable criteria for the POC.',
      source: 'template', required: true, contextKeys: ['success_criteria'],
      template: '- A first-time user completes "{{journey}}" without assistance.\n- {{success_criteria}}' },
  ],
};

export const pocProfile = standardProfile({
  id: 'poc', stage: 'poc', role: 'Product and design reviewer',
  purpose: 'Scope a proof of concept that reduces the riskiest product assumption.',
  objective: 'Define POC scope, journeys, feature mapping and an evaluation plan.',
  requiredContext: ['poc_features', 'journey'],
  optionalContext: ['success_criteria', 'audience'],
  outputSchema: 'poc_plan',
  interactionStyle: 'Pragmatic and scope-conscious. Push back on scope that does not test a risk.',
  validationRules: ['Every feature maps to an objective.', 'Acceptance criteria are observable.'],
  prohibitedActions: ['real_collection', 'external_write', 'publication', 'approve_research', 'mutate_state', 'contact_participants', 'deployment'],
});
