// Catalogue of project context keys: what the collaborator may ask, and how to phrase it.
// Keys are shared across stages so a fact supplied once is inherited everywhere (base.md §8).
export interface ContextKeyDefinition {
  readonly label: string;
  readonly prompt: string;
}

export const contextKeys = {
  product_name: { label: 'Product name', prompt: 'What is the product or initiative called?' },
  product_vision: { label: 'Product vision', prompt: 'In one or two sentences, what future does the product create?' },
  problem: { label: 'Problem', prompt: 'What problem does it solve, and for whom?' },
  audience: { label: 'Intended audience', prompt: 'Who is the primary intended audience?' },
  value_proposition: { label: 'Value proposition', prompt: 'Why would the audience choose this over what they do today?' },
  constraints: { label: 'Constraints', prompt: 'What constraints apply (budget, time, technology, regulation)?' },
  objectives: { label: 'Objectives', prompt: 'What are the measurable objectives for the next stage?' },
  assumptions: { label: 'Initial assumptions', prompt: 'Which beliefs are you assuming but have not yet tested?' },
  success_criteria: { label: 'Success criteria', prompt: 'How will you know the product is succeeding?' },
  journey: { label: 'Primary journey', prompt: 'Which user journey matters most right now?' },
  current_state: { label: 'Current state', prompt: 'What exists today (product, prototype, research)?' },
  research_questions: { label: 'Research questions', prompt: 'What do you most need to learn from users?' },
  research_decision: { label: 'Research decision', prompt: 'What decision will the research inform?' },
  research_type: { label: 'Research type', prompt: 'What kind of research does the study need?' },
  privacy_posture: { label: 'Privacy posture', prompt: 'What privacy constraints apply to this study?' },
  alternatives: { label: 'Alternatives', prompt: 'What alternatives or competitors does the audience use today?' },
  market: { label: 'Market', prompt: 'Which market or segment are you targeting first?' },
  poc_features: { label: 'POC features', prompt: 'Which features must the proof of concept demonstrate?' },
  accessibility_needs: { label: 'Accessibility needs', prompt: 'Which accessibility standards or needs must be met?' },
  feedback_channels: { label: 'Feedback channels', prompt: 'Where can users give feedback after launch?' },
  release_context: { label: 'Release context', prompt: 'Where and to whom will the product first be released?' },
} as const satisfies Record<string, ContextKeyDefinition>;

export type ContextKeyName = keyof typeof contextKeys;

export function isContextKey(key: string): key is ContextKeyName {
  return Object.hasOwn(contextKeys, key);
}

export function labelOf(key: string): string {
  return isContextKey(key) ? contextKeys[key].label : key.replaceAll('_', ' ');
}
