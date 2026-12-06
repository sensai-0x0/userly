// Stage 5 · Usability research (G04 usability and synthesis): usability researcher.
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const usabilityDocument: StageTemplate = {
  kind: 'usability_plan', stage: 'usability', title: 'Usability research plan',
  sections: [
    { id: 'protocol', title: 'Usability research protocol', guidance: 'Method, session flow and ethics.',
      source: 'template', required: true, contextKeys: ['journey'],
      template: 'Moderated think-aloud sessions (45 minutes) on "{{journey}}". Sessions start only after an approved protocol, ' +
        'informed consent and a retention date are recorded.' },
    { id: 'recruitment', title: 'Participant recruitment criteria', guidance: 'Who qualifies and who does not.',
      source: 'template', required: true, contextKeys: ['audience'],
      template: '- **Include:** {{audience}}\n- **Exclude:** employees, close contacts and prior participants in the last six months\n' +
        '- **Target:** five to eight participants per segment; pseudonymous IDs only.' },
    { id: 'task_scenarios', title: 'Task scenarios', guidance: 'Realistic, non-leading tasks.',
      source: 'model', required: true, contextKeys: ['journey'],
      template: '1. "You want to complete {{journey}}. Show me how you would start."\n' +
        '2. "Something went wrong part-way through. What would you do?"\n3. "Find out what happens next."' },
    { id: 'accessibility_plan', title: 'Accessibility assessment plan', guidance: 'Standards and methods.',
      source: 'template', required: true, contextKeys: ['accessibility_needs'],
      template: '{{accessibility_needs}}\n\nCombine automated checks with manual keyboard and screen-reader review; ' +
        'record automated and manual observations separately.' },
    { id: 'measurement', title: 'Measurement framework', guidance: 'Metrics and how each is captured.',
      source: 'template', required: true, contextKeys: [],
      template: '| Metric | Capture |\n| --- | --- |\n| Task success | Observer rating per task |\n| Time on task | Session timer |\n' +
        '| Errors | Observer tally |\n| SUS | Post-session questionnaire |' },
    { id: 'findings_template', title: 'Findings template', guidance: 'Observation, interpretation, evidence, severity.',
      source: 'template', required: true, contextKeys: [],
      template: '| ID | Observation | Interpretation | Evidence refs | Severity |\n| --- | --- | --- | --- | --- |\n| F-1 | | | | |' },
    { id: 'recommendation_template', title: 'Recommendation template', guidance: 'Recommendation linked to findings.',
      source: 'template', required: true, contextKeys: [],
      template: '| Recommendation | Findings addressed | Effort | Retest plan |\n| --- | --- | --- | --- |\n| R-1 | F-1 | | |' },
  ],
};

export const usabilityProfile = standardProfile({
  id: 'usability', stage: 'usability', role: 'Usability researcher',
  purpose: 'Prepare usability research that can show whether people can use the product.',
  objective: 'Produce a protocol, recruitment criteria, tasks, an accessibility plan and reporting templates.',
  requiredContext: ['journey', 'accessibility_needs'],
  optionalContext: ['audience'],
  outputSchema: 'usability_plan',
  interactionStyle: 'Careful and participant-centred. Keep ethics and consent explicit.',
  validationRules: ['Tasks are non-leading.', 'A protocol is not evidence that the product is usable.'],
});
