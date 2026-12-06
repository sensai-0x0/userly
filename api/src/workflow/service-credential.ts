// Boot check for WORKFLOW_SERVICE_TOKEN. The job worker uses it to re-check approvals and project
// existence, so it must be a read-only operator with full scope. Any other role would give the
// worker write privileges in the workflow server, and a narrower scope would fail jobs at random.
import { ConfigError } from '../config/env.ts';
import type { WorkflowGateway } from './gateway.ts';

export type CredentialCheck = 'verified' | 'unverified';

/** Throws ConfigError for a wrong credential; returns 'unverified' when the workflow server is unreachable. */
export async function verifyServiceCredential(workflow: Pick<WorkflowGateway, 'session'>, token: string): Promise<CredentialCheck> {
  let session;
  try {
    session = await workflow.session(token);
  } catch {
    return 'unverified';
  }
  if (!session || session.role !== 'operator' || session.projects !== '*') {
    throw new ConfigError(['WORKFLOW_SERVICE_TOKEN']);
  }
  return 'verified';
}
