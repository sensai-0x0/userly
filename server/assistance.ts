// Providers receive workflow metadata only and return public, untrusted decision summaries.
import { randomUUID } from 'node:crypto';
import {
  availableActions, phaseStatus, suggestionInput, suggestionOutput, workflow,
  type AssistanceResponse, type PhaseId, type Project,
} from '../src/workflow/contracts.ts';
import { hold, parse } from './errors.ts';
import type { Principal } from './auth.ts';
import { revisionConflict } from './store.ts';

export interface AssistanceContext {
  phase: PhaseId; gate: string; state: string; status: string; next: string[]; stale: boolean;
}

export interface AssistanceProvider {
  readonly name: string;
  readonly source: 'deterministic' | 'model';
  suggest(context: AssistanceContext, signal: AbortSignal, invocation?: { principal?: Principal; project: Project; id: string }): Promise<unknown>;
}

export const localProvider: AssistanceProvider = {
  name: 'Local workflow guidance', source: 'deterministic',
  async suggest(context) {
    return {
      suggestions: [workflow[context.phase].assistance],
      openQuestions: context.next.map((action) => 'What evidence is needed before ' + action.replaceAll('_', ' ') + '?'),
      decisionSummary: 'Guidance comes from the active phase and its defined next actions.',
      considerations: ['Check the evidence and approvals required for the current phase.'],
    };
  },
};

function assistanceContext(project: Project, phase: PhaseId): AssistanceContext {
  const { state, stale } = project.phases[phase];
  return {
    phase, gate: workflow[phase].gate, state, status: phaseStatus(phase, state), stale: stale === true,
    next: availableActions(phase, state).map((step) => step.action),
  };
}

export async function suggest(provider: AssistanceProvider | null, project: Project, body: unknown, principal?: Principal): Promise<AssistanceResponse> {
  if (!provider) hold('ASSISTANCE_DISABLED', 'Optional assistance is disabled on this service.');
  const { phase, expectedRevision } = parse(suggestionInput, body);
  if (expectedRevision !== project.revision) revisionConflict();
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const context = assistanceContext(project, phase);
  const steps: AssistanceResponse['trace']['steps'] = [{ step: 'prepare_context', outcome: 'complete' }];
  function trace(): AssistanceResponse['trace'] {
    return {
      id, provider: provider!.name, source: provider!.source, phase, revision: project.revision,
      startedAt, finishedAt: new Date().toISOString(), steps,
    };
  }
  let result: unknown;
  try {
    const signal = AbortSignal.timeout(8_000);
    const expiration = new Promise<never>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    result = await Promise.race([provider.suggest(context, signal, { principal, project, id }), expiration]);
  } catch {
    steps.push({ step: 'request_suggestions', outcome: 'failed' });
    return { status: 'failed', trace: trace(), code: 'PROVIDER_FAILED' };
  }
  steps.push({ step: 'request_suggestions', outcome: 'complete' });
  const output = suggestionOutput.safeParse(result);
  if (!output.success) {
    steps.push({ step: 'validate_output', outcome: 'failed' });
    return { status: 'failed', trace: trace(), code: 'INVALID_OUTPUT' };
  }
  steps.push({ step: 'validate_output', outcome: 'complete' });
  return { status: 'complete', trace: trace(), output: output.data, untrusted: true };
}
