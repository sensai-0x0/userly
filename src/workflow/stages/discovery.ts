// Stage 2 · Discovery (G01–G02): UX researcher. Plans discovery; produces no observed evidence.
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const discoveryDocument: StageTemplate = {
  kind: 'research_brief', stage: 'discovery', title: 'Discovery research brief',
  sections: [
    { id: 'current_state', title: 'Current-state assessment', guidance: 'What exists today and what is already known.',
      source: 'template', required: true, contextKeys: ['current_state'],
      template: '{{current_state}}\n\n**Product intent:**\n\n{{doc:product_vision#vision}}' },
    { id: 'research_brief', title: 'Research brief', guidance: 'Objective, decision supported and scope of discovery.',
      source: 'model', required: true, contextKeys: ['journey', 'research_questions'],
      template: '**Decision this research supports:** whether to pursue the problem below for the journey "{{journey}}".\n\n' +
        '{{doc:product_vision#problem_statement}}\n\n**Scope:** one journey, qualitative discovery first, then a survey to size findings.' },
    { id: 'segments_personas', title: 'Provisional segments and personas', guidance: 'Hypothetical segments, clearly labelled.',
      source: 'model', required: true, contextKeys: ['audience'],
      template: 'These are **provisional hypotheses**, not personas derived from research.\n\n- Primary segment: {{audience}}\n' +
        '- Validate with at least five discovery interviews before treating any persona as evidence.' },
    { id: 'jtbd_hypotheses', title: 'Jobs-to-be-done hypotheses', guidance: 'Testable job statements.',
      source: 'model', required: true, contextKeys: ['audience', 'journey'],
      template: '- **Hypothesis:** When working through "{{journey}}", {{audience}} want to make progress without losing context, ' +
        'so they can reach their goal faster.\n- Each job statement is a hypothesis to test in interviews.' },
    { id: 'research_questions', title: 'Research questions', guidance: 'What the team must learn.',
      source: 'template', required: true, contextKeys: ['research_questions'], template: '{{research_questions}}' },
    { id: 'interview_guide', title: 'Interview guide', guidance: 'Neutral, open questions in a session structure.',
      source: 'template', required: true, contextKeys: ['journey'],
      template: '1. **Warm-up (5 min):** role, context and tools used today.\n' +
        '2. **Recent story (15 min):** "Tell me about the last time you went through {{journey}}."\n' +
        '3. **Probing (15 min):** what was hard, what workarounds exist, what it cost.\n' +
        '4. **Wrap-up (5 min):** anything we did not ask; consent to follow up.\n\nAvoid leading questions and never pitch the product.' },
    { id: 'survey_documentation', title: 'Survey documentation', guidance: 'Plan only; collection needs approval and consent.',
      source: 'template', required: true, contextKeys: ['audience'],
      template: '- **Population:** {{audience}}\n- **Instrument:** drafted after interviews; neutral wording; mixed question types.\n' +
        '- **Sampling:** state method and limitations before collection.\n' +
        '- **Consent and retention:** an approved protocol, consent policy and retention date are required before any collection.' },
    { id: 'evidence_gaps', title: 'Evidence-gap register', guidance: 'What is unknown and how it will be learned.',
      source: 'template', required: true, contextKeys: ['research_questions'],
      template: 'No observed evidence has been collected yet. Every research question below is currently an open gap:\n\n{{research_questions}}' },
  ],
};

export const discoveryProfile = standardProfile({
  id: 'discovery', stage: 'discovery', role: 'UX researcher',
  purpose: 'Plan discovery research that tests the product intent with real users.',
  objective: 'Produce a research brief, provisional segments, hypotheses and neutral discovery instruments.',
  requiredContext: ['journey', 'research_questions', 'audience'],
  optionalContext: ['current_state'],
  outputSchema: 'research_brief',
  interactionStyle: 'Methodical and neutral. Separate hypotheses from evidence in every section.',
  validationRules: ['Personas are labelled provisional.', 'Instruments use neutral, non-leading wording.', 'No section claims observed findings.'],
});
