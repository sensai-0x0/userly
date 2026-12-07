// synthesis.draft (RF-07): a bounded draft through the application intelligence port, with a
// deterministic-only alternative when no model is available. Output is a proposal: it always waits
// for an independent human, and approval commits exactly the reviewed proposal without a new call.
import { z } from 'zod';
import { identifier, text } from '../../src/workflow/artifacts.ts';
import type { IntelligencePort } from '../ports/intelligence.ts';
import type { ChangeSetStore } from '../ports/change-sets.ts';
import type { Assessment, CapabilityHandler } from './capabilities.ts';

const synthesisInput = z.strictObject({
  synthesisId: identifier,
  evidenceRefs: z.array(z.string().trim().min(1).max(200)).min(1).max(50),
  question: text,
});
type SynthesisInput = z.infer<typeof synthesisInput>;
type Draft = { readonly body: string; readonly source: 'model' | 'deterministic' };

export interface SynthesisCapabilityDeps {
  readonly intelligence: IntelligencePort;
  readonly changeSets: ChangeSetStore;
}

/** The deterministic-only alternative: states what was asked and considered, interprets nothing. */
export function templateDraft({ question, evidenceRefs }: SynthesisInput): string {
  return [`Question: ${question}`, `Evidence considered: ${evidenceRefs.join(', ')}`,
    'This draft is a deterministic template. A reviewer must add the interpretation.'].join('\n');
}

export function synthesisCapability({ intelligence, changeSets }: SynthesisCapabilityDeps): CapabilityHandler {
  return {
    id: 'synthesis.draft',
    definition: {
      capabilityId: 'synthesis-draft', version: '1.0.0', purpose: 'Draft a synthesis section from validated evidence for human review',
      inputSchema: 'synthesisInput', outputSchema: 'synthesisSection', preconditions: ['evidence.validated'], dependencies: ['shared-processing'],
      authority: 'propose', effects: ['proposal', 'domain_write'], failureModes: ['MODEL_UNAVAILABLE', 'INVALID_MODEL_OUTPUT'],
      budget: { maxModelCalls: 1, deadlineMs: 20_000, maxRetries: 0 }, evaluation: ['EV-SYN-01'], usesModel: true,
    },
    input: synthesisInput,
    reassessOnApproval: false,
    async assess({ activation, input }): Promise<Assessment> {
      const value = input as SynthesisInput;
      const result = await intelligence.invoke({
        contractVersion: 'capability-1', requestId: activation.activationId, capabilityProfile: 'documentation.synthesis',
        purpose: 'Draft a synthesis section from validated evidence',
        scope: { tenantId: activation.tenantId, projectId: activation.projectId, actorId: activation.actor.id },
        allowedContext: value.evidenceRefs, outputSchema: 'synthesisSection', constraints: { maxOutputTokens: 800, deadlineMs: 20_000 },
      });
      const modelled = result.status === 'validated' ? (result.result as { body: string }).body : null;
      const draft: Draft = modelled ? { body: modelled, source: 'model' } : { body: templateDraft(value), source: 'deterministic' };
      const trace = modelled ? [`trace:${result.trace.traceId}`, `route:${result.trace.provider}/${result.trace.model}`] : ['trace:none'];
      const note = result.status === 'invalid' ? ['model:invalid_output'] : [];
      return { status: 'PASS', reasons: [], stage: 'execute', needsHuman: true, outcomes: [`synthesis:${draft.source}`, ...trace, ...note], proposal: draft };
    },
    async commit({ activation, input, assessment }) {
      const value = input as SynthesisInput;
      const draft = assessment.proposal as Draft;
      const scope = { tenantId: activation.tenantId, projectId: activation.projectId };
      const current = await changeSets.read(scope.tenantId, scope.projectId, 'synthesis', value.synthesisId);
      const applied = await changeSets.apply(scope, {
        changeSetId: `syn-${activation.activationId}`.slice(0, 63), targets: [{ entity: 'synthesis', id: value.synthesisId, expectedVersion: current?.version ?? 0 }],
        operations: [{ op: current ? 'update' : 'create', targetId: value.synthesisId, fields: { body: draft.body, source: draft.source, question: value.question, evidenceRefs: value.evidenceRefs } }],
        fieldMappings: [], evidenceRefs: value.evidenceRefs, reason: 'Reviewed synthesis draft.', approvalRequired: true,
        idempotencyKey: `synthesis:${activation.activationId}`,
      });
      return { eventType: 'synthesis.committed', changeRef: { entity: 'synthesis', id: value.synthesisId, revision: applied.revision } };
    },
  };
}
