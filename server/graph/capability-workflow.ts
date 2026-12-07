// workflow.command: the existing runner and G01–G05 gate as a registered capability (RF-06/RF-07).
// The gate is the only authority: assess is runner.assess, commit is runner.execute.
import { eventInput } from '../../src/workflow/contracts.ts';
import type { WorkflowRunner } from '../runner.ts';
import type { CapabilityHandler } from './capabilities.ts';
import { decisionFor } from './parent-graph.ts';

export function workflowCommandCapability(runner: WorkflowRunner): CapabilityHandler {
  return {
    id: 'workflow.command',
    definition: {
      capabilityId: 'workflow-command', version: '1.0.0', purpose: 'Evaluate and commit a research workflow command through the G01–G05 gate',
      inputSchema: 'eventInput', outputSchema: 'gateResult', preconditions: ['activation.validated', 'actor.scoped'], dependencies: [],
      authority: 'commit', effects: ['domain_write'], failureModes: ['GATE_BLOCKED', 'REVISION_CONFLICT', 'HUMAN_APPROVER_REQUIRED'],
      budget: { maxModelCalls: 0, deadlineMs: 5_000, maxRetries: 1 }, evaluation: ['G01-G05'], usesModel: false,
    },
    input: eventInput,
    reassessOnApproval: true,
    async assess({ activation, principal, input }) {
      const result = await runner.assess(principal, activation.projectId, input);
      const gate = { status: result.status, reasons: result.reasons, stage: result.stage };
      // The principal being assessed decides human versus proposal: on approval it is the reviewer.
      const decision = decisionFor(gate, principal.kind ?? 'human');
      const needsHuman = decision === 'await_decision';
      return { ...gate, needsHuman, outcomes: gate.status === 'PASS' && !needsHuman ? ['gate:PASS'] : [] };
    },
    async commit({ activation, principal, input }) {
      const executed = await runner.execute(principal, activation.projectId, input);
      return { eventType: 'workflow.committed', changeRef: { entity: 'project', id: activation.projectId, revision: executed.project.revision } };
    },
  };
}
