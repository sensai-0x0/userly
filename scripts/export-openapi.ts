/**
 * Generates an OpenAPI 3.1.0 specification (`docs/openapi/workflow_openapi.yaml`)
 * directly from the authoritative TypeScript/Zod contracts in `src/workflow/`
 * and `src/llm/` so the spec never drifts from runtime validation.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { z } from 'zod';
import { modelAvailability } from '../src/llm/catalog.ts';
import {
  assistanceResponse,
  eventInput,
  gateResultSchema,
  registeredEvidence,
  suggestionInput,
  workflowVersion,
} from '../src/workflow/contracts.ts';
import {
  apiError,
  apiPrefix,
  artifactPage,
  auditPage,
  commandResponse,
  findingsResponse,
  fixtureProjectInput,
  healthResponse,
  journalPage,
  lineageResponse,
  phaseDetail,
  projectSummary,
  readinessResponse,
  revisionTarget,
  sessionResponse,
} from '../src/workflow/http-contracts.ts';
import {
  llmCapabilities,
  llmDiagnostics,
  llmEvent,
  llmOperationalMetrics,
  llmRunTrace,
  llmUsage,
  queuedInstructionResponse,
  queueInstructionInput,
} from '../src/workflow/llm-http-contracts.ts';
import {
  activityResponse,
  approvalInput,
  contextResponse,
  contextUpdateInput,
  documentResponse,
  editSectionInput,
  provideInputInput,
  regenerateSectionInput,
  resolveConflictInput,
  runResponse,
  stageActionResponse,
  stageCommandInput,
  stageError,
  stageView,
  startRunInput,
  workspaceResponse,
} from '../src/workflow/stage-http-contracts.ts';

function toSchema(schema: z.ZodType, io: 'input' | 'output' = 'output'): Record<string, unknown> {
  const raw = z.toJSONSchema(schema, { io }) as Record<string, unknown>;
  const { $schema: _ignored, ...rest } = raw;
  return rest;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const jsonContent = (schemaName: string) => ({
  'application/json': { schema: ref(schemaName) },
});

const jsonRequest = (schemaName: string) => ({
  required: true,
  content: jsonContent(schemaName),
});

const errorResponses = {
  '400': { description: 'Validation or malformed request error', content: jsonContent('ApiError') },
  '401': { description: 'Missing or invalid bearer token', content: jsonContent('ApiError') },
  '403': { description: 'Actor role or project scope denied', content: jsonContent('ApiError') },
  '404': { description: 'Resource not found', content: jsonContent('ApiError') },
  '409': { description: 'Revision, idempotency, or gate hold conflict', content: jsonContent('ApiError') },
};

const projectIdParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,62}$' },
  description: 'Project identifier',
};

const stageParam = {
  name: 'stage',
  in: 'path',
  required: true,
  schema: {
    type: 'string',
    enum: ['ideation', 'discovery', 'synthesis', 'definition', 'design', 'delivery'],
  },
  description: 'Documentation lifecycle stage',
};

const runIdParam = {
  name: 'runId',
  in: 'path',
  required: true,
  schema: { type: 'string' },
  description: 'Stage run identifier',
};

const sectionParam = {
  name: 'section',
  in: 'path',
  required: true,
  schema: { type: 'string' },
  description: 'Document section identifier',
};

const pageParams = [
  { name: 'after', in: 'query', required: false, schema: { type: 'integer', minimum: 0 } },
  { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
];

const openApiDoc = {
  openapi: '3.1.0',
  jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
  info: {
    title: 'Userly Workflow, Studio & LLM Runtime API',
    version: '0.1.0',
    description:
      `Authoritative local HTTP v1 specification for Userly's workflow engine (${workflowVersion}), ` +
      '6-stage documentation Studio (ADR 0003), and model invocation transport (ADR 0006). ' +
      'Generated directly from Zod contracts in src/workflow/ and src/llm/. ' +
      'For the separate Bun/Hono external research facade, see external_openapi.yaml (ADR 0004).',
  },
  servers: [
    { url: `http://127.0.0.1:4174${apiPrefix}`, description: 'Local loopback workflow server' },
  ],
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'system', description: 'Health, readiness, model catalogue, and contract discovery' },
    { name: 'workflow', description: 'Authoritative research projects, phases, gates, artifacts, journal, and audit' },
    { name: 'studio', description: 'Documentation lifecycle stages, runs, append-only documents, context, and approvals' },
    { name: 'llm', description: 'Fixture/model event streams, queued instructions, capabilities, usage, and traces' },
  ],
  paths: {
    '/health': {
      get: {
        operationId: 'getHealth',
        tags: ['system'],
        security: [],
        summary: 'Service health and workflow policy version',
        responses: { '200': { description: 'Healthy', content: jsonContent('HealthResponse') } },
      },
    },
    '/health/ready': {
      get: {
        operationId: 'getReadiness',
        tags: ['system'],
        security: [],
        summary: 'Model adapter readiness probe',
        responses: {
          '200': { description: 'Ready', content: jsonContent('ReadinessResponse') },
          '503': { description: 'Adapter unavailable', content: jsonContent('ReadinessResponse') },
        },
      },
    },
    '/models': {
      get: {
        operationId: 'getModels',
        tags: ['system'],
        security: [],
        summary: 'Public model availability and deployment default pair',
        responses: {
          '200': { description: 'Model availability', content: jsonContent('ModelAvailability') },
          '404': { description: 'Catalogue disabled', content: jsonContent('ApiError') },
        },
      },
    },
    '/contracts': {
      get: {
        operationId: 'getContracts',
        tags: ['system'],
        security: [],
        summary: 'JSON Schema catalog for HTTP transport, workflow, and LLM contracts',
        responses: {
          '200': { description: 'Contract catalog', content: { 'application/json': { schema: { type: 'object' } } } },
        },
      },
    },
    '/contracts/lifecycle': {
      get: {
        operationId: 'getLifecycleContract',
        tags: ['system'],
        security: [],
        summary: 'Versioned workflow phase and gate lifecycle map',
        responses: {
          '200': { description: 'Lifecycle map', content: { 'application/json': { schema: { type: 'object' } } } },
        },
      },
    },
    '/session': {
      get: {
        operationId: 'getSession',
        tags: ['system'],
        summary: 'Resolve caller bearer token into principal identity, role, and project scopes (ADR 0004)',
        responses: {
          '200': { description: 'Caller session', content: jsonContent('SessionResponse') },
          '401': errorResponses['401'],
        },
      },
    },
    '/projects': {
      post: {
        operationId: 'createFixtureProject',
        tags: ['workflow'],
        summary: 'Create an explicitly synthetic fixture project',
        requestBody: jsonRequest('FixtureProjectInput'),
        responses: {
          '201': { description: 'Project created', content: jsonContent('ProjectSummary') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}': {
      get: {
        operationId: 'getProject',
        tags: ['workflow'],
        summary: 'Get project summary, phase statuses, and artifact counts',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Project summary', content: jsonContent('ProjectSummary') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/phases/{phase}': {
      get: {
        operationId: 'getPhaseDetail',
        tags: ['workflow'],
        summary: 'Inspect phase dependencies and available role-scoped actions',
        parameters: [
          projectIdParam,
          { name: 'phase', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Phase detail', content: jsonContent('PhaseDetail') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/findings': {
      get: {
        operationId: 'listFindings',
        tags: ['workflow'],
        summary: 'List findings from active ux_report artifacts with review status',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Findings list', content: jsonContent('FindingsResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/artifacts': {
      get: {
        operationId: 'listArtifacts',
        tags: ['workflow'],
        summary: 'List project artifact metadata newest-first with cursor pagination',
        parameters: [
          projectIdParam,
          { name: 'phase', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'kind', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['all', 'active', 'superseded'] } },
          { name: 'beforeRevision', in: 'query', required: false, schema: { type: 'integer', minimum: 0 } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          '200': { description: 'Artifact page', content: jsonContent('ArtifactPage') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/artifacts/{artifactId}': {
      get: {
        operationId: 'getArtifactLineage',
        tags: ['workflow'],
        summary: 'Inspect exact artifact revision, digest, direct inputs, and dependents',
        parameters: [
          projectIdParam,
          { name: 'artifactId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Artifact lineage', content: jsonContent('LineageResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/evidence/{evidenceId}': {
      get: {
        operationId: 'getEvidence',
        tags: ['workflow'],
        summary: 'Lookup scoped registered Sensai evidence by exact ID',
        parameters: [
          projectIdParam,
          { name: 'evidenceId', in: 'path', required: true, schema: { type: 'string', pattern: '^E[0-9]+$' } },
        ],
        responses: {
          '200': { description: 'Registered evidence record', content: jsonContent('RegisteredEvidence') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/revision-targets/{artifactId}': {
      get: {
        operationId: 'getRevisionTarget',
        tags: ['workflow'],
        summary: 'Load active fixture artifact payload as a revision target (author-only)',
        parameters: [
          projectIdParam,
          { name: 'artifactId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Revision target', content: jsonContent('RevisionTarget') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/journal': {
      get: {
        operationId: 'listJournal',
        tags: ['workflow'],
        summary: 'List committed workflow transitions by revision cursor',
        parameters: [projectIdParam, ...pageParams],
        responses: {
          '200': { description: 'Journal page', content: jsonContent('JournalPage') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/audit': {
      get: {
        operationId: 'listAudit',
        tags: ['workflow'],
        summary: 'List redacted denied-attempt metadata (reviewer-only)',
        parameters: [projectIdParam, ...pageParams],
        responses: {
          '200': { description: 'Audit page', content: jsonContent('AuditPage') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/assess': {
      post: {
        operationId: 'assessCommand',
        tags: ['workflow'],
        summary: 'Evaluate a fixture command against deterministic gates without writing',
        parameters: [projectIdParam],
        requestBody: jsonRequest('EventInput'),
        responses: {
          '200': { description: 'Gate evaluation result', content: jsonContent('GateResult') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/commands': {
      post: {
        operationId: 'executeCommand',
        tags: ['workflow'],
        summary: 'Execute a gated fixture command atomically with CAS and idempotency',
        parameters: [projectIdParam],
        requestBody: jsonRequest('EventInput'),
        responses: {
          '200': { description: 'Committed or replayed command result', content: jsonContent('CommandResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/assistance': {
      post: {
        operationId: 'requestAssistance',
        tags: ['workflow'],
        summary: 'Request read-only untrusted research assistance suggestions',
        parameters: [projectIdParam],
        requestBody: jsonRequest('SuggestionInput'),
        responses: {
          '200': { description: 'Assistance suggestions', content: jsonContent('AssistanceResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/workspace': {
      get: {
        operationId: 'getStudioWorkspace',
        tags: ['studio'],
        summary: 'Stage views for all six documentation lifecycle stages',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Studio workspace', content: jsonContent('WorkspaceResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/context': {
      get: {
        operationId: 'getProjectContext',
        tags: ['studio'],
        summary: 'Read versioned project context items with provenance',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Project context', content: jsonContent('ContextResponse') },
          ...errorResponses,
        },
      },
      post: {
        operationId: 'updateProjectContext',
        tags: ['studio'],
        summary: 'Append updated context facts; marks dependent finished stages stale',
        parameters: [projectIdParam],
        requestBody: jsonRequest('ContextUpdateInput'),
        responses: {
          '200': { description: 'Updated context', content: jsonContent('ContextResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/activity': {
      get: {
        operationId: 'getStudioActivity',
        tags: ['studio'],
        summary: 'Read recent execution history and stage runs',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Studio activity', content: jsonContent('ActivityResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/runs/{runId}': {
      get: {
        operationId: 'getStageRun',
        tags: ['studio'],
        summary: 'Read persisted status and observed steps for a stage run',
        parameters: [projectIdParam, runIdParam],
        responses: {
          '200': { description: 'Run status', content: jsonContent('RunResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}': {
      get: {
        operationId: 'getStageView',
        tags: ['studio'],
        summary: 'Read a single lifecycle stage view',
        parameters: [projectIdParam, stageParam],
        responses: {
          '200': { description: 'Stage view', content: jsonContent('StageView') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/start': {
      post: {
        operationId: 'startStageRun',
        tags: ['studio'],
        summary: 'Start a documentation stage run (optional model pair or null for templates)',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StartRunInput'),
        responses: {
          '202': { description: 'Run accepted', content: jsonContent('RunResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/input': {
      post: {
        operationId: 'provideStageInput',
        tags: ['studio'],
        summary: 'Submit decision-critical answers and resume a waiting run',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('ProvideInputInput'),
        responses: {
          '200': { description: 'Input accepted', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/cancel': {
      post: {
        operationId: 'cancelStageRun',
        tags: ['studio'],
        summary: 'Cancel an active stage run while preserving its last checkpoint',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StageCommandInput'),
        responses: {
          '200': { description: 'Stage cancelled', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/retry': {
      post: {
        operationId: 'retryStageRun',
        tags: ['studio'],
        summary: 'Retry a recoverable stage failure within its bounded attempt budget',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StageCommandInput'),
        responses: {
          '202': { description: 'Retry accepted', content: jsonContent('RunResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/reset': {
      post: {
        operationId: 'resetStage',
        tags: ['studio'],
        summary: 'Return an ERROR stage to INACTIVE',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StageCommandInput'),
        responses: {
          '200': { description: 'Stage reset', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/reopen': {
      post: {
        operationId: 'reopenStage',
        tags: ['studio'],
        summary: 'Reopen a FINISHED stage for manual revision',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StageCommandInput'),
        responses: {
          '200': { description: 'Stage reopened', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/complete': {
      post: {
        operationId: 'completeStage',
        tags: ['studio'],
        summary: 'Finish a reopened stage once its edited document passes deterministic validation',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('StageCommandInput'),
        responses: {
          '200': { description: 'Stage completed', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/approve': {
      post: {
        operationId: 'approveStageDocument',
        tags: ['studio'],
        summary: 'Independent reviewer approval of the current finished document revision',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('ApprovalInput'),
        responses: {
          '200': { description: 'Document approved', content: jsonContent('StageActionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/document': {
      get: {
        operationId: 'getLatestStageDocument',
        tags: ['studio'],
        summary: 'Get latest document revision and revision history',
        parameters: [projectIdParam, stageParam],
        responses: {
          '200': { description: 'Document revision', content: jsonContent('DocumentResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/document/{revision}': {
      get: {
        operationId: 'getStageDocumentRevision',
        tags: ['studio'],
        summary: 'Get a specific append-only document revision',
        parameters: [
          projectIdParam,
          stageParam,
          { name: 'revision', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
        ],
        responses: {
          '200': { description: 'Document revision', content: jsonContent('DocumentResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/export': {
      get: {
        operationId: 'exportStageDocumentMarkdown',
        tags: ['studio'],
        summary: 'Download Markdown export of the latest document revision',
        parameters: [projectIdParam, stageParam],
        responses: {
          '200': {
            description: 'Markdown attachment',
            content: { 'text/markdown': { schema: { type: 'string' } } },
          },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/sections/{section}': {
      put: {
        operationId: 'editDocumentSection',
        tags: ['studio'],
        summary: 'Edit a single section (revision-checked; stale revisions saved as conflict_copy)',
        parameters: [projectIdParam, stageParam, sectionParam],
        requestBody: jsonRequest('EditSectionInput'),
        responses: {
          '200': { description: 'Updated document', content: jsonContent('DocumentResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/sections/{section}/regenerate': {
      post: {
        operationId: 'regenerateDocumentSection',
        tags: ['studio'],
        summary: 'Regenerate a single section while preserving user-authored sections',
        parameters: [projectIdParam, stageParam, sectionParam],
        requestBody: jsonRequest('RegenerateSectionInput'),
        responses: {
          '202': { description: 'Regeneration accepted', content: jsonContent('RunResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/stages/{stage}/conflicts/resolve': {
      post: {
        operationId: 'resolveDocumentConflict',
        tags: ['studio'],
        summary: 'Resolve a section edit conflict by keeping one revision',
        parameters: [projectIdParam, stageParam],
        requestBody: jsonRequest('ResolveConflictInput'),
        responses: {
          '200': { description: 'Conflict resolved', content: jsonContent('DocumentResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/runs/{runId}/events': {
      get: {
        operationId: 'streamRunEvents',
        tags: ['llm'],
        summary: 'Server-Sent Events stream of llm-event-1 frames with Last-Event-ID replay',
        parameters: [
          projectIdParam,
          runIdParam,
          {
            name: 'Last-Event-ID',
            in: 'header',
            required: false,
            schema: { type: 'string', pattern: '^(0|[1-9][0-9]*)$' },
          },
        ],
        responses: {
          '200': {
            description: 'SSE event stream of LlmEvent envelopes',
            content: { 'text/event-stream': { schema: ref('LlmEvent') } },
          },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/runs/{runId}/instructions': {
      post: {
        operationId: 'queueRunInstruction',
        tags: ['llm'],
        summary: 'Queue a mid-run instruction for an open fixture run (idempotent)',
        parameters: [projectIdParam, runIdParam],
        requestBody: jsonRequest('QueueInstructionInput'),
        responses: {
          '200': { description: 'Replayed instruction receipt', content: jsonContent('QueuedInstructionResponse') },
          '202': { description: 'New instruction queued', content: jsonContent('QueuedInstructionResponse') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/runs/{runId}/trace': {
      get: {
        operationId: 'getRunTrace',
        tags: ['llm'],
        summary: 'Read task/attempt correlation metadata for a run (operator-only)',
        parameters: [projectIdParam, runIdParam],
        responses: {
          '200': { description: 'Run trace', content: jsonContent('LlmRunTrace') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/llm/capabilities': {
      get: {
        operationId: 'getLlmCapabilities',
        tags: ['llm'],
        summary: 'Read fixture model mode, streaming, and queued-instruction availability',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'LLM capabilities', content: jsonContent('LlmCapabilities') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/llm/usage': {
      get: {
        operationId: 'getLlmUsage',
        tags: ['llm'],
        summary: 'Read current UTC day project LLM billed/reserved micro-USD totals',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Daily usage totals', content: jsonContent('LlmUsage') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/llm/diagnostics': {
      get: {
        operationId: 'getLlmDiagnostics',
        tags: ['llm'],
        summary: 'Read metadata-only readiness diagnostics (operator-only)',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'LLM diagnostics', content: jsonContent('LlmDiagnostics') },
          ...errorResponses,
        },
      },
    },
    '/projects/{id}/llm/metrics': {
      get: {
        operationId: 'getLlmOperationalMetrics',
        tags: ['llm'],
        summary: 'Read daily attempt outcomes, usage, and latency metrics (operator-only)',
        parameters: [projectIdParam],
        responses: {
          '200': { description: 'Operational metrics', content: jsonContent('LlmOperationalMetrics') },
          ...errorResponses,
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Scoped bearer credential registered on the workflow server',
      },
    },
    schemas: {
      ApiError: toSchema(apiError),
      StageError: toSchema(stageError),
      HealthResponse: toSchema(healthResponse),
      ReadinessResponse: toSchema(readinessResponse),
      ModelAvailability: toSchema(modelAvailability),
      SessionResponse: toSchema(sessionResponse),
      FixtureProjectInput: toSchema(fixtureProjectInput, 'input'),
      ProjectSummary: toSchema(projectSummary),
      PhaseDetail: toSchema(phaseDetail),
      FindingsResponse: toSchema(findingsResponse),
      ArtifactPage: toSchema(artifactPage),
      LineageResponse: toSchema(lineageResponse),
      RegisteredEvidence: toSchema(registeredEvidence),
      RevisionTarget: toSchema(revisionTarget),
      JournalPage: toSchema(journalPage),
      AuditPage: toSchema(auditPage),
      EventInput: toSchema(eventInput, 'input'),
      GateResult: toSchema(gateResultSchema),
      CommandResponse: toSchema(commandResponse),
      SuggestionInput: toSchema(suggestionInput, 'input'),
      AssistanceResponse: toSchema(assistanceResponse),
      WorkspaceResponse: toSchema(workspaceResponse),
      StageView: toSchema(stageView),
      StartRunInput: toSchema(startRunInput, 'input'),
      ProvideInputInput: toSchema(provideInputInput, 'input'),
      StageCommandInput: toSchema(stageCommandInput, 'input'),
      ApprovalInput: toSchema(approvalInput, 'input'),
      EditSectionInput: toSchema(editSectionInput, 'input'),
      RegenerateSectionInput: toSchema(regenerateSectionInput, 'input'),
      ResolveConflictInput: toSchema(resolveConflictInput, 'input'),
      ContextUpdateInput: toSchema(contextUpdateInput, 'input'),
      RunResponse: toSchema(runResponse),
      StageActionResponse: toSchema(stageActionResponse),
      DocumentResponse: toSchema(documentResponse),
      ContextResponse: toSchema(contextResponse),
      ActivityResponse: toSchema(activityResponse),
      LlmEvent: toSchema(llmEvent),
      QueueInstructionInput: toSchema(queueInstructionInput, 'input'),
      QueuedInstructionResponse: toSchema(queuedInstructionResponse),
      LlmCapabilities: toSchema(llmCapabilities),
      LlmUsage: toSchema(llmUsage),
      LlmDiagnostics: toSchema(llmDiagnostics),
      LlmRunTrace: toSchema(llmRunTrace),
      LlmOperationalMetrics: toSchema(llmOperationalMetrics),
    },
  },
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, '../docs/openapi/workflow_openapi.yaml');
mkdirSync(dirname(outPath), { recursive: true });
const yamlText = stringify(openApiDoc, { lineWidth: 120 });
writeFileSync(outPath, yamlText, 'utf8');
console.log(
  `Wrote ${outPath} (${Object.keys(openApiDoc.paths).length} paths, ${Object.keys(openApiDoc.components.schemas).length} schemas).`,
);
