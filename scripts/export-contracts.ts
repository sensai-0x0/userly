import { z } from 'zod';
import { Checkpoint } from 'sensai-uiux/src/schemas/checkpoint';
import { ResearchContext, ResearchContextDraft } from 'sensai-uiux/src/schemas/context';
import { EvidenceRegister } from 'sensai-uiux/src/schemas/evidence';
import { FeedbackEvent } from 'sensai-uiux/src/schemas/feedback';
import { ReviewRecord } from 'sensai-uiux/src/schemas/review';
import { llmHttpContract } from '../src/workflow/llm-http-contracts.ts';
import { httpContract } from '../src/workflow/http-contracts.ts';
import { principalConfig } from '../server/auth.ts';
import {
  apiContract, artifactSchema, consentSchema, projectSchema, suggestionOutput,
} from '../src/workflow/contracts.ts';

const contract = {
  http: httpContract(),
  llm: { transport: llmHttpContract() },
  research: {
    contextDraft: z.toJSONSchema(ResearchContextDraft),
    context: z.toJSONSchema(ResearchContext),
    evidenceRegister: z.toJSONSchema(EvidenceRegister),
    review: z.toJSONSchema(ReviewRecord),
    checkpoint: z.toJSONSchema(Checkpoint),
    feedbackEvent: z.toJSONSchema(FeedbackEvent),
  },
  workflow: {
    ...apiContract(),
    records: {
      project: z.toJSONSchema(projectSchema),
      artifact: z.toJSONSchema(artifactSchema),
      consent: z.toJSONSchema(consentSchema),
      suggestion: z.toJSONSchema(suggestionOutput),
    },
    localPrincipal: z.toJSONSchema(principalConfig),
  },
};

console.log(JSON.stringify(contract, null, 2));
