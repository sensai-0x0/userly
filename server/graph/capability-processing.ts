// shared.processing: the RF-03 deterministic pipeline as a graph capability (RF-07). No model and no
// live collection: scope is checked first, originals that cannot be mapped are quarantined under
// controlled access, partial results wait for a human, and approved change sets commit idempotently.
import { z } from 'zod';
import { processingRequest, type ChangeSet } from '../../src/workflow/capability-contracts.ts';
import type { ChangeSetStore } from '../ports/change-sets.ts';
import type { QuarantineStore } from '../ports/quarantine.ts';
import { processRecords, type MappingSpec } from '../processing/pipeline.ts';
import type { Assessment, CapabilityHandler } from './capabilities.ts';

const sourceRecord = z.strictObject({
  ref: z.string().trim().min(1).max(200),
  tenantId: z.string().min(1).max(64),
  projectId: z.string().min(1).max(64),
  data: z.record(z.string().min(1).max(200), z.unknown()),
});
const processingInput = z.strictObject({ request: processingRequest, sources: z.array(sourceRecord).min(1).max(100) });
type ProcessingInput = z.infer<typeof processingInput>;

export interface ProcessingCapabilityDeps {
  readonly specs: Readonly<Record<string, MappingSpec>>;
  readonly changeSets: ChangeSetStore;
  readonly quarantine: QuarantineStore;
}

const blocked = (reasons: readonly string[], outcome: string): Assessment =>
  ({ status: 'BLOCK', reasons, stage: 'execute', needsHuman: false, outcomes: [`processing:${outcome}`] });

export function processingCapability({ specs, changeSets, quarantine }: ProcessingCapabilityDeps): CapabilityHandler {
  return {
    id: 'shared.processing',
    definition: {
      capabilityId: 'shared-processing', version: '1.0.0', purpose: 'Validate, normalise and reconcile authorised inputs into a typed change set',
      inputSchema: 'processingRequest', outputSchema: 'processingResult', preconditions: ['scope.validated', 'source.authorised'], dependencies: [],
      authority: 'propose', effects: ['proposal', 'domain_write'], failureModes: ['SCOPE_MISMATCH', 'SCHEMA_INVALID', 'UNMAPPED_FIELDS', 'CONFLICT'],
      budget: { maxModelCalls: 0, deadlineMs: 5_000, maxRetries: 1 }, evaluation: ['EV-PROC-01'], usesModel: false,
    },
    input: processingInput,
    reassessOnApproval: true,
    async assess({ activation, input }) {
      const { request, sources } = input as ProcessingInput;
      if (request.scope.tenantId !== activation.tenantId || request.scope.projectId !== activation.projectId) return blocked(['SCOPE_MISMATCH'], 'rejected');
      const spec = specs[request.mappingVersion];
      if (!spec) return blocked(['MAPPING_UNKNOWN'], 'rejected');
      const { result, quarantine: originals } = processRecords(request, sources, spec);
      if (result.outcome === 'rejected') return blocked(result.reasonCodes, 'rejected');
      await quarantine.put({ tenantId: activation.tenantId, projectId: activation.projectId }, originals);
      if (result.outcome === 'quarantined') {
        return { status: 'HOLD', reasons: result.reasonCodes, stage: 'execute', needsHuman: false, outcomes: ['processing:quarantined'] };
      }
      return { status: 'PASS', reasons: result.reasonCodes, stage: 'execute', needsHuman: result.outcome === 'partial',
        outcomes: [`processing:${result.outcome}`], proposal: result.changeSet };
    },
    async commit({ activation, assessment }) {
      const change = assessment.proposal as ChangeSet;
      const applied = await changeSets.apply({ tenantId: activation.tenantId, projectId: activation.projectId }, change);
      const [target] = change.targets;
      return { eventType: 'processing.committed', changeRef: { entity: target.entity, id: target.id, revision: applied.revision } };
    },
  };
}
