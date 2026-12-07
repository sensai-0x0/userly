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
import { MemoryOutcomeStore } from '../../../server/outcome-store.ts';
import { OutcomeService } from '../../../server/outcomes.ts';
import { createLlmFixtureListener, llmFixturePrincipals } from './llm-fixture-api.ts';

export const e2eToken = 'studio-e2e-credential-0001';

const store = new SqliteStore(':memory:');
const runner = new WorkflowRunner(store);
// Section enhancement previews use a deterministic fixture provider: no model is called in tests.
const stages = new StageService({
  store: new MemoryStageStore(), projects: store, provider: null,
  enhancementProvider: {
    name: 'Playwright fixture', source: 'model',
    async generate({ user }) {
      const sections: { id: string }[] = JSON.parse(user.slice(user.indexOf('>') + 1, -'</data>'.length));
      return { sections: sections.map(({ id }) => ({ id, body: 'Preview of fixture section ' + id + '.' })) };
    },
  },
});
export const e2eReviewerToken = 'studio-e2e-reviewer-0001';
// An independent human reviewer for impact journeys (v1.1 FE-05); the gate still enforces separation.
const principals = [
  { id: 'e2e-author', role: 'author' as const, projects: '*' as const, tokenSha256: tokenDigest(e2eToken) },
  { id: 'e2e-reviewer', kind: 'human' as const, role: 'reviewer' as const, projects: '*' as const, tokenSha256: tokenDigest(e2eReviewerToken) },
];
// Outcome measurements use the in-memory store, as the server wires the SQLite one (v1.1 FE-05).
const outcomes = new OutcomeService({ store: new MemoryOutcomeStore(), runner });
// The interview runs on the deterministic scripted interviewer: no model is ever called in tests.
const interview = new InterviewService({ stages, primary: null, turnsPerMinute: 600 });
const workflow = createWorkflowServer(runner, [...principals, ...llmFixturePrincipals], null, stages,
  undefined, null, null, { outcomes }, interview, store.catalog);
const listener = await createLlmFixtureListener(runner, store, (request, response) => {
  workflow.emit('request', request, response);
});
const server = createServer({ requestTimeout: 15_000 }, listener);
server.listen(Number(process.env.USERLY_API_PORT || 4176), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close(() => process.exit(0)));
