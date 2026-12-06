// Stage 3 · Product-market fit exploration (G03): market researcher. Plans validation; proves nothing.
import type { StageTemplate } from '../document-render.ts';
import { standardProfile } from './shared.ts';

export const pmfDocument: StageTemplate = {
  kind: 'pmf_plan', stage: 'pmf', title: 'Product-market fit validation plan',
  sections: [
    { id: 'hypotheses', title: 'Problem and market hypotheses', guidance: 'Falsifiable problem and market hypotheses.',
      source: 'model', required: true, contextKeys: ['market', 'audience'],
      template: '- **Problem hypothesis:** {{audience}} experience the problem described in the product vision often enough to seek a solution.\n' +
        '- **Market hypothesis:** {{market}} contains enough of this audience to sustain the product.\n\n' +
        'Both are hypotheses to be tested, not conclusions.' },
    { id: 'alternatives', title: 'Alternatives analysis', guidance: 'What the audience uses today and why.',
      source: 'template', required: true, contextKeys: ['alternatives'],
      template: '{{alternatives}}\n\nFor each alternative, record what it does well, what it costs and why someone would switch.' },
    { id: 'validation_criteria', title: 'Validation criteria', guidance: 'Thresholds agreed before collecting data.',
      source: 'template', required: true, contextKeys: ['success_criteria'],
      template: '{{success_criteria}}\n\nAgree numeric thresholds and the decision taken if each is not met **before** collecting data.' },
    { id: 'experiment_plans', title: 'Experiment plans', guidance: 'Experiments, measures and decision rules.',
      source: 'template', required: true, contextKeys: ['market'],
      template: '| Experiment | Measure | Decision if unsupported |\n| --- | --- | --- |\n' +
        '| Problem interviews in {{market}} | Share reporting the problem as top-three | Revisit the problem statement |\n' +
        '| Sean Ellis survey after use | Share "very disappointed" without the product | Narrow the segment |\n' +
        '| Landing-page intent test | Sign-up rate from qualified visitors | Revisit the value proposition |' },
    { id: 'demand_assessment', title: 'Demand assessment methodology', guidance: 'How demand will be sized and with what limits.',
      source: 'template', required: true, contextKeys: ['market'],
      template: 'Size demand in {{market}} bottom-up from observed segment counts, not top-down market reports alone. ' +
        'State sampling limitations and confidence for every estimate.' },
    { id: 'pmf_summary', title: 'PMF research documentation', guidance: 'What this plan can and cannot show.',
      source: 'template', required: true, contextKeys: [],
      template: 'This document is a **plan**. A completed PMF plan is not evidence of product-market fit; ' +
        'fit is assessed only from reviewed readouts at gate G03.' },
  ],
};

export const pmfProfile = standardProfile({
  id: 'pmf', stage: 'pmf', role: 'Market researcher',
  purpose: 'Design experiments that could disprove product-market fit.',
  objective: 'Turn the intent and discovery plan into falsifiable hypotheses, criteria and experiments.',
  requiredContext: ['market', 'alternatives'],
  optionalContext: ['success_criteria', 'audience'],
  outputSchema: 'pmf_plan',
  interactionStyle: 'Sceptical and quantitative. Prefer measures that could prove the idea wrong.',
  validationRules: ['Hypotheses are falsifiable.', 'Decision rules are agreed before data collection.', 'The plan never claims fit.'],
});
