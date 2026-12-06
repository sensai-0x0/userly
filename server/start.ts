import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { principalsConfig } from './auth.ts';
import { localProvider } from './assistance.ts';
import { createWorkflowServer } from './http.ts';
import { WorkflowRunner } from './runner.ts';
import { LlmConfigError, loadLlmConfiguration, modelReadiness } from './llm-config.ts';
import { SqliteInvocationStore } from './llm-sqlite-store.ts';
import { StageModel } from './stage-model.ts';
import { SqliteStageStore } from './stage-sqlite-store.ts';
import { StageService } from './stage-service.ts';
import { SqliteStore } from './sqlite-store.ts';

const configPath = process.env.USERLY_PRINCIPALS;
if (!configPath) {
  console.error('Set USERLY_PRINCIPALS to the path of a local bearer-principal JSON file.');
  process.exit(1);
}

const configuration = (() => {
  try {
    return principalsConfig.parse(JSON.parse(readFileSync(configPath, 'utf8')));
  } catch {
    console.error('The principal file could not be read or failed validation.');
    process.exit(1);
  }
})();

const modelConfiguration = (() => {
  try {
    return loadLlmConfiguration();
  } catch (error) {
    console.error(error instanceof LlmConfigError ? error.message : 'The LLM configuration could not be loaded.');
    process.exit(1);
  }
})();

process.umask(0o077);
const databasePath = process.env.USERLY_DB || join(homedir(), '.local', 'share', 'userly', 'workflow.sqlite');
const store = new SqliteStore(databasePath);
// Free-text Studio input has no external-transfer approval. Only the local model handles it.
const invocationStore = modelConfiguration.mode === 'mock' ? new SqliteInvocationStore(databasePath) : undefined;
const model = modelConfiguration.mode === 'mock' && invocationStore ? new StageModel(modelConfiguration, invocationStore) : undefined;
invocationStore?.recoverExpired(new Date().toISOString());
const stageStore = new SqliteStageStore(databasePath, model?.configuration.tenantId);
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? model?.assistance() ?? localProvider : null;
const stages = new StageService({ store: stageStore, projects: store, provider: null, model });
const interrupted = await stages.executor.recoverInterrupted();
stageStore.reconcileInstructions();
if (interrupted) console.error('Marked ' + interrupted + ' interrupted documentation run(s) for recovery.');
const server = createWorkflowServer(
  new WorkflowRunner(store), configuration, assistance, stages, () => modelReadiness(modelConfiguration, model !== undefined),
);

server.listen(4176, '127.0.0.1', () => {
  console.log('Userly workflow API listening at http://127.0.0.1:4176/api/v1 (documentation: ' + stages.generation.provider + ')');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => {
    void stages.executor.idle().finally(() => {
      invocationStore?.close();
      return Promise.all([store.close(), stageStore.close()]);
    });
  }));
}
