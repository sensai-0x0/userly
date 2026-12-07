// Loopback fixtures for the published BE-02 contract. This module is only loaded by the browser test server.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { authenticate, tokenDigest, type Principal } from '../../../server/auth.ts';
import { hashPayload } from '../../../server/digest.ts';
import { block, hold, notFound, parse, WorkflowError } from '../../../server/errors.ts';
import type { GenerationProvider } from '../../../server/generation.ts';
import { createWorkflowServer } from '../../../server/http.ts';
import type { WorkflowRunner } from '../../../server/runner.ts';
import { StageService } from '../../../server/stage-service.ts';
import { MemoryStageStore } from '../../../server/stage-store.ts';
import type { WorkflowStore } from '../../../server/store.ts';
import { exceptionCode, mayRetry, ResearchException } from '../../../src/workflow/exceptions.ts';
import { runIdSchema } from '../../../src/workflow/execution.ts';
import { apiPrefix } from '../../../src/workflow/http-contracts.ts';
import {
  lastEventId, llmCapabilities, llmEvent, llmUsage, queueInstructionInput, queuedInstructionResponse, type LlmEvent,
} from '../../../src/workflow/llm-http-contracts.ts';
import type { RunRecord } from '../../../src/workflow/runs.ts';

const scenarios = ['success', 'reconnect', 'failure', 'cancel', 'approval'] as const;
type Scenario = typeof scenarios[number];
const fixtureId = (scenario: Scenario) => 'llm-fixture-' + scenario;
export const llmAuthorToken = 'studio-llm-fixture-author-0001';
export const llmReviewerToken = 'studio-llm-fixture-reviewer-0001';

const author: Principal = {
  id: 'llm-fixture-author', role: 'author', projects: scenarios.map(fixtureId), tokenSha256: tokenDigest(llmAuthorToken),
};
const reviewer: Principal = {
  id: 'llm-fixture-reviewer', role: 'reviewer', projects: [fixtureId('approval')], tokenSha256: tokenDigest(llmReviewerToken),
};
export const llmFixturePrincipals = [author, reviewer];

const published = z.strictObject({
  success: z.array(llmEvent), approval: z.array(llmEvent), cancelled: z.array(llmEvent), error: z.array(llmEvent),
  reconnect: z.strictObject({
    firstConnection: z.array(llmEvent), lastEventId: lastEventId, secondConnection: z.array(llmEvent),
  }),
}).parse(JSON.parse(readFileSync(new URL(
  '../../../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/events-v1.json', import.meta.url,
), 'utf8')));

const capabilities = llmCapabilities.parse({ mode: 'mock', streaming: true, queuedInstructions: true });
const usage = llmUsage.parse({
  windowStart: '2026-12-07T00:00:00.000Z', windowEnd: '2026-12-08T00:00:00.000Z',
  billedUsdMicros: 0, reservedUsdMicros: 0, unknownAttempts: 0,
});

function fixtureProvider(scenario: Scenario): GenerationProvider {
  let failuresRemaining = scenario === 'failure' ? 3 : 0;
  return {
    name: 'Synthetic fixture provider',
    source: 'model',
    async generate({ user }, signal) {
      if (failuresRemaining > 0) {
        failuresRemaining -= 1;
        await delay(240, undefined, { signal });
        throw new ResearchException('MODEL_TIMEOUT');
      }
      const latency = scenario === 'cancel' ? 12_000 : scenario === 'reconnect' ? 4_500 : 2_400;
      await delay(latency, undefined, { signal });
      const targets = /Return exactly these section IDs: ([a-z_, ]+)\.$/.exec(user)?.[1].split(', ') ?? [];
      return {
        sections: targets.map((id) => ({
          id,
          body: id === 'initial_assumptions' ? '**Assumption:** The sample workflow fits the intended audience.'
            : 'Validated synthetic section for the sample decision.',
        })),
        assumptions: ['Synthetic assumption awaiting research.'],
        unknowns: ['Participant evidence is unavailable in the synthetic fixture.'],
      };
    },
  };
}

type Instruction = {
  actor: string;
  digest: string;
  instructionId: string;
  sequence: number;
};

interface RunStream {
  events: LlmEvent[];
  previewDisconnected: boolean;
  instructions: Map<string, Instruction>;
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(body));
}

async function readInstruction(request: IncomingMessage) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new WorkflowError(415, 'JSON_REQUIRED', 'Send an application/json request body.');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 32 * 1024) throw new WorkflowError(413, 'BODY_TOO_LARGE', 'The fixture instruction exceeds 32 KiB.');
    chunks.push(buffer);
  }
  let json: unknown;
  try {
    json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new WorkflowError(400, 'INVALID_JSON', 'The request contains invalid JSON.');
  }
  return parse(queueInstructionInput, json);
}

function isPending(run: RunRecord) {
  return run.status === 'running' || run.status === 'waiting';
}

function writeFrame(response: ServerResponse, event: LlmEvent) {
  if (event.durability === 'durable') response.write('id: ' + event.sequence + '\n');
  response.write('event: ' + event.type + '\ndata: ' + JSON.stringify(event) + '\n\n');
}

const templates = [...published.success, ...published.approval, ...published.cancelled, ...published.error];
const taskTemplate = published.success.find((event) => event.type === 'task.started');
const deltaTemplate = published.reconnect.firstConnection.find((event) => event.type === 'text.delta');

function refreshEventLog(state: RunStream, scenario: Scenario, run: RunRecord, documentRevision: number | undefined, contextCount: number) {
  if (state.events.some(({ type }) => type === 'run.completed' || type === 'run.failed' || type === 'run.cancelled')) return;

  function append(type: LlmEvent['type'], data: LlmEvent['data'], at: string) {
    if (state.events.some((event) => event.type === type)) return;
    const templateType = type === 'artifact.updated' ? 'artifact.created' : type;
    const template = templates.find((event) => event.type === templateType);
    state.events.push(llmEvent.parse({ ...template, type, runId: run.runId, sequence: state.events.length + 1, at, data }));
  }

  append('run.started', { stage: run.stage }, run.startedAt);
  const gathered = run.steps.find(({ step, outcome }) => step === 'gather_context' && outcome === 'complete');
  if (gathered) {
    append('context.prepared', { referenceCount: contextCount }, gathered.at);
    if (taskTemplate) append('task.started', taskTemplate.data, gathered.at);
    if (deltaTemplate && run.status === 'running' && scenario !== 'failure') append('text.delta', deltaTemplate.data, gathered.at);
  }

  if (isPending(run)) return;
  const at = run.finishedAt ?? run.startedAt;
  if (run.status === 'succeeded' && documentRevision) {
    const document = { stage: run.stage, revision: documentRevision };
    append(run.checkpointRevision === null ? 'artifact.created' : 'artifact.updated', document, at);
    const task = state.events.find((event) => event.type === 'task.started');
    if (task) append('usage.updated', { ...task.data, status: 'not_incurred' }, at);
    if (scenario === 'approval') append('approval.required', document, at);
    append('run.completed', document, at);
  } else if (run.status === 'failed' || run.status === 'interrupted') {
    const code = exceptionCode.safeParse(run.error?.code);
    append('run.failed', { code: code.success ? code.data : 'UNEXPECTED_ERROR', recoverable: code.success && mayRetry(code.data, run.attempts) }, at);
  } else {
    append('run.cancelled', { checkpointRevision: run.checkpointRevision }, at);
  }
}

type Fixture = { scenario: Scenario; service: StageService; workflow: ReturnType<typeof createWorkflowServer>; streams: Map<string, RunStream> };

async function serveFixture(
  fixture: Fixture, request: IncomingMessage, response: ServerResponse, projectId: string, resource: string, id: string, suffix: string,
) {
  const principal = authenticate(llmFixturePrincipals, request.headers.authorization);
  if (!principal) {
    response.setHeader('WWW-Authenticate', 'Bearer');
    throw new WorkflowError(401, 'AUTH_REQUIRED', 'Use a valid scoped bearer credential.');
  }
  await fixture.service.project(principal, projectId);
  if (resource === 'llm') {
    if (id === 'capabilities') return sendJson(response, 200, capabilities);
    return sendJson(response, 200, usage);
  }

  const runId = parse(runIdSchema, id);
  async function readRun() {
    return (await fixture.service.store.getRun(projectId, runId)) ?? notFound('RUN_NOT_FOUND', 'No run has this ID in the project.');
  }
  let run = await readRun();
  let state = fixture.streams.get(runId);
  if (!state) {
    state = { events: [], previewDisconnected: false, instructions: new Map() };
    fixture.streams.set(runId, state);
  }

  if (suffix === 'instructions') {
    if (principal.role !== 'author') block('ROLE_DENIED', 'Only authors can queue instructions.');
    const { key, text } = await readInstruction(request);
    run = await readRun();
    const digest = hashPayload({ text });
    const prior = state.instructions.get(key);
    if (prior && (prior.actor !== principal.id || prior.digest !== digest)) {
      hold('IDEMPOTENCY_CONFLICT', 'This instruction key was already used.');
    }
    if (!prior && !isPending(run)) hold('RUN_NOT_ACTIVE', 'This run is no longer accepting instructions.');
    const instruction = prior ?? { actor: principal.id, digest, instructionId: randomUUID(), sequence: state.instructions.size + 1 };
    state.instructions.set(key, instruction);
    return sendJson(response, 200, queuedInstructionResponse.parse({
      instructionId: instruction.instructionId, sequence: instruction.sequence,
      status: isPending(run) ? 'queued' : 'discarded', replayed: Boolean(prior),
    }));
  }

  let cursor = parse(lastEventId, request.headers['last-event-id'] ?? '0');
  const provisionalAfter = state.events.length;
  const reconnect = fixture.scenario === 'reconnect';
  response.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Content-Type-Options': 'nosniff',
  });
  response.flushHeaders();
  while (!response.destroyed) {
    const documents = run.status === 'succeeded' ? await fixture.service.store.listDocuments(projectId, run.stage) : [];
    const revision = documents.find((document) => document.runId === runId && document.validation.status === 'passed')?.revision;
    const contextCount = new Set((await fixture.service.store.listContext(projectId)).map(({ key }) => key)).size;
    if (response.destroyed) return;
    refreshEventLog(state, fixture.scenario, run, revision, contextCount);
    for (const event of state.events) {
      if (event.sequence <= cursor) continue;
      cursor = event.sequence;
      if (event.durability === 'durable') {
        writeFrame(response, event);
      } else if (event.sequence > provisionalAfter && (!reconnect || !state.previewDisconnected)) {
        writeFrame(response, event);
        if (reconnect) {
          state.previewDisconnected = true;
          response.end(); // No terminal event. The client must recover using its last durable ID.
          return;
        }
      }
    }
    if (!isPending(run)) {
      response.end();
      return;
    }
    await delay(60);
    if (!response.destroyed) run = await readRun();
  }
}

/** Seed dedicated synthetic projects and route only those projects to the fixture service. */
export async function createLlmFixtureListener(
  runner: WorkflowRunner, projects: Pick<WorkflowStore, 'findProject'>, fallback: RequestListener,
): Promise<RequestListener> {
  const fixtures = new Map<string, Fixture>();
  for (const scenario of scenarios) {
    const id = fixtureId(scenario);
    await runner.createProject(author, { id, name: 'Synthetic LLM fixture · ' + scenario, mode: 'fixture' });
    const service = new StageService({
      store: new MemoryStageStore(), projects, provider: fixtureProvider(scenario), random: () => 0,
    });
    fixtures.set(id, { scenario, service, workflow: createWorkflowServer(runner, llmFixturePrincipals, null, service), streams: new Map() });
  }

  return (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const prefix = apiPrefix + '/projects/';
    const parts = path.startsWith(prefix) ? path.slice(prefix.length).split('/') : [];
    const [projectId, resource, id, suffix] = parts;
    const fixture = fixtures.get(projectId);
    if (!fixture) return fallback(request, response);
    const llmRead = request.method === 'GET' && resource === 'llm' && parts.length === 3 && (id === 'capabilities' || id === 'usage');
    const runExtension = resource === 'runs' && parts.length === 4
      && ((request.method === 'GET' && suffix === 'events') || (request.method === 'POST' && suffix === 'instructions'));
    if (!llmRead && !runExtension) {
      fixture.workflow.emit('request', request, response);
      return;
    }
    void serveFixture(fixture, request, response, projectId, resource, id, suffix).catch((error: unknown) => {
      request.resume();
      if (response.headersSent) response.destroy();
      else if (error instanceof WorkflowError) sendJson(response, error.status, { code: error.code, message: error.message, missing: error.missing });
      else sendJson(response, 500, { code: 'INTERNAL_ERROR', message: 'The synthetic fixture could not handle this request.', missing: [] });
    });
  };
}
