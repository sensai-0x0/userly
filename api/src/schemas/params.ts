// Path, query and header parameter schemas, plus the standard error response map that every
// operation in the contract declares.
import { z } from '@hono/zod-openapi';
import { ErrorSchema, Identifier, Provider, Uuid } from './common.ts';

export const ProjectParams = z.object({
  project_id: Identifier.openapi({ param: { name: 'project_id', in: 'path' } }),
});
export const SynthesisParams = ProjectParams.extend({
  synthesis_id: Uuid.openapi({ param: { name: 'synthesis_id', in: 'path' } }),
});
export const JobParams = z.object({ job_id: Uuid.openapi({ param: { name: 'job_id', in: 'path' } }) });
export const EventParams = z.object({ event_id: Uuid.openapi({ param: { name: 'event_id', in: 'path' } }) });
export const ProviderParams = z.object({ provider: Provider.openapi({ param: { name: 'provider', in: 'path' } }) });

/** RFC-style idempotency key: printable ASCII, 1–255 chars. */
export const IdempotencyKey = z
  .string()
  .regex(/^[\x21-\x7E]{1,255}$/, 'Idempotency-Key must be 1–255 printable ASCII characters.');

// Hono lowercases header names before validation, and HTTP header names are case-insensitive,
// so the parameter is declared in lowercase; clients may send `Idempotency-Key`.
export const IdempotencyHeaders = z.object({
  'idempotency-key': IdempotencyKey.openapi({ param: { name: 'idempotency-key', in: 'header', required: true } }),
});

export const PageQuery = z.object({
  cursor: z.string().max(512).optional().openapi({ param: { name: 'cursor', in: 'query' } }),
  limit: z.coerce.number().int().min(1).max(100).default(50).openapi({ param: { name: 'limit', in: 'query' } }),
});

const errorContent = { 'application/json': { schema: ErrorSchema } };
const failure = (description: string) => ({ description, content: errorContent });

export const errorResponses = {
  400: failure('Malformed request'),
  401: failure('Missing or invalid bearer token'),
  403: failure('Not permitted for this principal or project'),
  404: failure('Resource not found'),
  409: failure('Conflicts with current state, or a prerequisite gate is not met'),
  422: failure('Request is well-formed but fails validation'),
  429: failure('Rate limit exceeded'),
  503: failure('Dependency or provider unavailable'),
} as const;

export const nextCursorHeader = {
  'X-Next-Cursor': { schema: { type: 'string' as const }, description: 'Opaque cursor for the next page; absent on the last page.' },
};

export const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
