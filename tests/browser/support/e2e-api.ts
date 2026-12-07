// Test-only workflow API for Playwright. Ordinary projects use deterministic templates.
// Dedicated study IDs opt in to the synthetic LLM fixture service.
import { createServer } from 'node:http';
import { tokenDigest } from '../../../server/auth.ts';
import { createWorkflowServer } from '../../../server/http.ts';
import { InterviewService } from '../../../server/interview-service.ts';
import { WorkflowRunner } from '../../../server/runner.ts';
import { SqliteStore } from '../../../server/sqlite-store.ts';
import { StageService } from '../../../server/stage-service.ts';
import { MemoryStageStore } from '../../../server/stage-store.ts';
import { createLlmFixtureListener, llmFixturePrincipals } from './llm-fixture-api.ts';

export const e2eToken = 'studio-e2e-credential-0001';

const store = new SqliteStore(':memory:');
const runner = new WorkflowRunner(store);
const stages = new StageService({ store: new MemoryStageStore(), projects: store, provider: null });
const principals = [{ id: 'e2e-author', role: 'author' as const, projects: '*' as const, tokenSha256: tokenDigest(e2eToken) }];
// The interview runs on the deterministic scripted interviewer: no model is ever called in tests.
const interview = new InterviewService({ stages, primary: null, turnsPerMinute: 600 });
const workflow = createWorkflowServer(runner, [...principals, ...llmFixturePrincipals], null, stages,
  undefined, null, null, {}, interview);
const listener = await createLlmFixtureListener(runner, store, (request, response) => {
  workflow.emit('request', request, response);
});
const server = createServer({ requestTimeout: 15_000 }, listener);
server.listen(Number(process.env.USERLY_API_PORT || 4176), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close(() => process.exit(0)));
