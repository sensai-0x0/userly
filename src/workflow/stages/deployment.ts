// Stage 6 · Deployment readiness (G04 deployment, G05 live planning): continuous improvement
// researcher. Documentation only: no deployment, instrumentation or live collection (D-7).
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const deploymentDocument: StageTemplate = {
  kind: 'research_handover', stage: 'deployment', title: 'Research handover and continuous research plan',
  sections: [
    { id: 'handover', title: 'Research handover', guidance: 'What the delivery team inherits.',
      source: 'model', required: true, contextKeys: ['release_context'],
      template: '**Release context:** {{release_context}}\n\nThe team inherits the product vision, discovery brief, PMF plan, POC plan ' +
        'and usability plan. Each is documentation; check gate status before relying on any finding.' },
    { id: 'feedback_strategy', title: 'Feedback collection strategy', guidance: 'Channels, cadence and triage.',
      source: 'template', required: true, contextKeys: ['feedback_channels'],
      template: '{{feedback_channels}}\n\nTriage feedback weekly into themes; link each theme to evidence before acting on it.' },
    { id: 'analytics_taxonomy', title: 'Proposed analytics event taxonomy', guidance: 'Proposed events; nothing is instrumented.',
      source: 'template', required: true, contextKeys: [],
      template: '*Proposal only — no instrumentation is performed by this stage.*\n\n| Event | When | Allowed properties |\n| --- | --- | --- |\n' +
        '| journey_started | User begins the primary journey | step |\n| journey_completed | User completes it | duration_bucket |\n' +
        '| journey_abandoned | User leaves part-way | step |' },
    { id: 'instrumentation', title: 'Instrumentation requirements', guidance: 'Requirements and privacy constraints.',
      source: 'template', required: true, contextKeys: [],
      template: '- Minimise data: no free text, no personal data in event properties.\n- Define retention before capture.\n' +
        '- Live capture requires independent approval at gate G05 and is outside the current milestone.' },
    { id: 'continuous_research', title: 'Continuous UX research plan', guidance: 'Ongoing research cadence.',
      source: 'template', required: true, contextKeys: [],
      template: '- Monthly: five interviews with recent users.\n- Quarterly: usability benchmark on the primary journey.\n' +
        '- Ongoing: feedback themes reviewed against the research questions.' },
    { id: 'roadmap', title: 'Measurement and improvement roadmap', guidance: 'Sequence of improvements and measures.',
      source: 'template', required: true, contextKeys: ['release_context'],
      template: '1. Baseline the primary journey after release to {{release_context}}.\n2. Address the highest-severity usability findings.\n' +
        '3. Re-measure and compare against the success criteria.' },
  ],
};

export const deploymentProfile = standardProfile({
  id: 'deployment', stage: 'deployment', role: 'Continuous improvement researcher',
  purpose: 'Prepare documentation for research after release.',
  objective: 'Produce a handover, feedback strategy, proposed taxonomy and continuous research plan.',
  requiredContext: ['release_context', 'feedback_channels'],
  optionalContext: [],
  outputSchema: 'research_handover',
  interactionStyle: 'Operational and privacy-conscious. Everything here is a plan, never an action.',
  validationRules: ['Nothing is deployed or instrumented.', 'Every event proposal is privacy-minimised.'],
  prohibitedActions: ['real_collection', 'external_write', 'publication', 'approve_research', 'mutate_state', 'contact_participants',
    'deployment', 'instrumentation'],
});
