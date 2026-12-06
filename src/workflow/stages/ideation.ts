// Stage 1 · Ideation: product strategist. Establishes the facts every later stage inherits.
import type { BehaviourProfile } from '../behaviour.ts';
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const ideationDocument: StageTemplate = {
  kind: 'product_vision', stage: 'ideation', title: 'Product vision and intent',
  sections: [
    { id: 'vision', title: 'Product vision', guidance: 'The future the product creates.', source: 'template', required: true,
      contextKeys: ['product_name', 'product_vision'], template: '**{{product_name}}**\n\n{{product_vision}}' },
    { id: 'problem_statement', title: 'Problem statement', guidance: 'The problem and who experiences it.', source: 'template',
      required: true, contextKeys: ['problem', 'audience'], template: '{{problem}}\n\n**Who experiences it:** {{audience}}' },
    { id: 'audience', title: 'Intended audience', guidance: 'Primary audience and first market.', source: 'template',
      required: true, contextKeys: ['audience', 'market'], template: '{{audience}}\n\n**First market:** {{market}}' },
    { id: 'value_proposition', title: 'Value proposition', guidance: 'Why the audience would switch.', source: 'model',
      required: true, contextKeys: ['value_proposition', 'alternatives'],
      template: '{{value_proposition}}\n\n**Compared with today:** {{alternatives}}' },
    { id: 'constraints', title: 'Constraints', guidance: 'Budget, time, technology and regulation.', source: 'template',
      required: false, contextKeys: ['constraints'], template: '{{constraints}}' },
    { id: 'objectives', title: 'Objectives', guidance: 'Measurable objectives for the next stage.', source: 'template',
      required: true, contextKeys: ['objectives'], template: '{{objectives}}' },
    { id: 'initial_assumptions', title: 'Initial assumptions', guidance: 'Untested beliefs, each labelled as an assumption.',
      source: 'model', required: true, contextKeys: ['assumptions'],
      template: 'The following are **assumptions**, not evidence:\n\n{{assumptions}}' },
    { id: 'success_criteria', title: 'Success criteria', guidance: 'Signals that show the product is succeeding.',
      source: 'template', required: true, contextKeys: ['success_criteria'], template: '{{success_criteria}}' },
  ],
};

export const ideationProfile: BehaviourProfile = standardProfile({
  id: 'ideation', stage: 'ideation', role: 'Product strategist',
  purpose: 'Establish a shared product intent that later research stages inherit.',
  objective: 'Turn the founder’s intent into a vision, problem statement, objectives and explicit assumptions.',
  requiredContext: ['product_name', 'problem', 'audience', 'objectives'],
  optionalContext: ['product_vision', 'market', 'value_proposition', 'alternatives', 'constraints', 'assumptions', 'success_criteria'],
  outputSchema: 'product_vision',
  interactionStyle: 'Concise and strategic. Ask only for facts that change the vision; record everything else as unknown.',
  validationRules: ['Every required section is non-empty.', 'Assumptions are labelled as assumptions, never as findings.'],
});
