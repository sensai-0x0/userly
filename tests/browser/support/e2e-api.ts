// Test-only workflow API for Playwright: in-memory stores, deterministic templates, one synthetic
// author credential. Never used outside the browser test run.
import { tokenDigest } from '../../../server/auth.ts';
import { createWorkflowServer } from '../../../server/http.ts';
import { WorkflowRunner } from '../../../server/runner.ts';
import { SqliteStore } from '../../../server/sqlite-store.ts';
import { StageService } from '../../../server/stage-service.ts';
import { MemoryStageStore } from '../../../server/stage-store.ts';

export const e2eToken = 'studio-e2e-credential-0001';

const store = new SqliteStore(':memory:');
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
const principals = [{ id: 'e2e-author', role: 'author' as const, projects: '*' as const, tokenSha256: tokenDigest(e2eToken) }];
const server = createWorkflowServer(new WorkflowRunner(store), principals, null, stages);
server.listen(Number(process.env.USERLY_API_PORT || 4176), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close(() => process.exit(0)));
