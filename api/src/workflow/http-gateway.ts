// HTTP adapter for the workflow gateway. Each call forwards the caller's bearer token, validates
// the response at this boundary and maps workflow errors onto this API's error model without
// passing upstream bodies through.
import { z } from 'zod';
import { EvidenceId } from '../../../packages/research-engine/src/schemas/evidence.ts';
import { ApiError, unauthorized, unavailable } from '../lib/errors.ts';
import type { FetchLike } from '../lib/http-client.ts';
import { roles, type WorkflowGateway, type WorkflowProject } from './gateway.ts';

export interface HttpWorkflowGatewayOptions {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly fetch?: FetchLike;
}

const Identifier = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);

const SessionBody = z.object({
  id: Identifier,
  role: z.enum(roles),
  projects: z.union([z.literal('*'), z.array(Identifier)]),
});

const ProjectSummaryBody = z.object({
  project: z.object({ id: Identifier, name: z.string(), mode: z.enum(['fixture', 'research']), revision: z.number().int().min(0) }),
  phases: z.array(z.object({ phase: z.string(), label: z.string(), state: z.string(), status: z.string(), stale: z.boolean() })),
});

const CommandBody = z.object({
  summary: ProjectSummaryBody,
  entry: z.object({ revision: z.number().int(), phase: z.string(), action: z.string(), actor: z.string(), at: z.string() }),
  replayed: z.boolean(),
});

const FindingsBody = z.object({
  revision: z.number().int().min(0),
  items: z.array(
    z.object({
      id: Identifier,
      observation: z.string(),
      interpretation: z.string(),
      confidence: z.enum(['low', 'medium', 'high']),
      evidenceRefs: z.array(z.union([Identifier, EvidenceId])),
      artifactId: Identifier,
      artifactDigest: z.string().regex(/^[a-f0-9]{64}$/),
      artifactRevision: z.number().int().min(0),
      author: Identifier,
      status: z.enum(['draft', 'approved', 'blocked']),
    }),
  ),
});

const ErrorBody = z.object({
  code: z.string().max(64),
  message: z.string().max(500),
  missing: z.array(z.string().max(200)).max(50).optional(),
});

/** Tolerant readers for workflow-server responses; checked against the server's schemas in tests. */
export const workflowReaders = {
  session: SessionBody,
  projectSummary: ProjectSummaryBody,
  command: CommandBody,
  findings: FindingsBody,
  error: ErrorBody,
} as const;

const toProject = ({ project, phases }: z.infer<typeof ProjectSummaryBody>): WorkflowProject => ({
  ...project,
  phases: phases.map(({ phase, label, state, status, stale }) => ({ phase, label, state, status, stale })),
});

/** Map a workflow error status onto this API's error model. */
function mapError(status: number, body: unknown): ApiError {
  const parsed = ErrorBody.safeParse(body);
  const code = parsed.success ? parsed.data.code : 'WORKFLOW_ERROR';
  const message = parsed.success ? parsed.data.message : 'The workflow server rejected the request.';
  const missing = parsed.success ? (parsed.data.missing ?? []) : [];
  if (status === 401) return unauthorized();
  if (status === 403) return new ApiError(403, code, message, { retryable: false, missing });
  if (status === 404) return new ApiError(404, code, message, { retryable: false });
  if (status === 409) return new ApiError(409, code, message, { retryable: false, missing });
  if (status === 400 || status === 413 || status === 415) return new ApiError(422, code, message, { retryable: false, missing });
  return unavailable('WORKFLOW_UNAVAILABLE', 'The workflow server is unavailable; retry shortly.', 2);
}

export function createHttpWorkflowGateway(options: HttpWorkflowGatewayOptions): WorkflowGateway {
  const doFetch = options.fetch ?? fetch;
  const base = options.baseUrl.endsWith('/') ? options.baseUrl : `${options.baseUrl}/`;

  async function call<S extends z.ZodType>(path: string, schema: S, token: string | null, body?: unknown): Promise<z.infer<S>> {
    let response: Response;
    try {
      response = await doFetch(new URL(path, base), {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (cause) {
      throw new ApiError(503, 'WORKFLOW_UNAVAILABLE', 'The workflow server is unavailable; retry shortly.', {
        retryable: true,
        headers: { 'Retry-After': '2' },
        cause,
      });
    }
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw mapError(response.status, payload);
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw unavailable('WORKFLOW_CONTRACT_MISMATCH', 'The workflow server returned an unexpected response.');
    }
    return parsed.data;
  }

  const projectPath = (projectId: string) => `projects/${encodeURIComponent(projectId)}`;

  return {
    async session(token) {
      try {
        return await call('session', SessionBody, token);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    createProject: async (token, input) => toProject(await call('projects', ProjectSummaryBody, token, input)),
    getProject: async (token, projectId) => toProject(await call(projectPath(projectId), ProjectSummaryBody, token)),
    async submitCommand(token, projectId, command) {
      const result = await call(`${projectPath(projectId)}/commands`, CommandBody, token, command);
      return { project: toProject(result.summary), entry: result.entry, replayed: result.replayed };
    },
    listFindings: (token, projectId) => call(`${projectPath(projectId)}/findings`, FindingsBody, token),
    async healthy() {
      try {
        await call('health', z.object({ status: z.literal('ok') }), null);
        return true;
      } catch {
        return false;
      }
    },
  };
}
