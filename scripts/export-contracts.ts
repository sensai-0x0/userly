import { z } from 'zod';
import { Checkpoint } from 'sensai-uiux/src/schemas/checkpoint';
import { ResearchContext, ResearchContextDraft } from '../packages/research-engine/src/schemas/context.ts';
import { EvidenceRegister } from '../packages/research-engine/src/schemas/evidence.ts';
import { FeedbackEvent } from 'sensai-uiux/src/schemas/feedback';
import { ReviewRecord } from 'sensai-uiux/src/schemas/review';
import { capabilityContracts } from '../src/workflow/capability-contracts.ts';
import { httpContract } from '../src/workflow/http-contracts.ts';
import { llmHttpContract } from '../src/workflow/llm-http-contracts.ts';
import { documentOutputVersion, modelDocumentOutput } from '../src/workflow/instructions.ts';
import { llmProviderVersion, providerRequest, providerResult } from '../server/llm-provider-contracts.ts';
import { impactContract } from '../src/workflow/impact.ts';
import { principalConfig } from '../server/auth.ts';
import {
  apiContract, artifactSchema, consentSchema, projectSchema, suggestionOutput,
} from '../src/workflow/contracts.ts';

const contract = {
  http: httpContract(),
  capability: capabilityContracts(),
  llm: {
    studioDocumentOutput: { version: documentOutputVersion, schema: z.toJSONSchema(modelDocumentOutput, { io: 'output' }) },
    ...llmHttpContract(),
    provider: { version: llmProviderVersion, request: z.toJSONSchema(providerRequest), result: z.toJSONSchema(providerResult) },
  },
  impact: impactContract(),
  research: {
    contextDraft: z.toJSONSchema(ResearchContextDraft),
    context: z.toJSONSchema(ResearchContext),
    evidenceRegister: z.toJSONSchema(EvidenceRegister),
  },
  inheritedReference: {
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
