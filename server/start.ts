import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { principalsConfig } from './auth.ts';
import { localProvider } from './assistance.ts';
import { createWorkflowServer } from './http.ts';
import { readLlmCatalog } from './llm-catalog.ts';
import { createModelRuntime, type ModelRuntime } from './model-provider.ts';
import { WorkflowRunner } from './runner.ts';
<<<<<<< HEAD
=======
import { LlmConfigError, loadLlmConfiguration, modelReadiness } from './llm-config.ts';
import { SqliteInvocationStore } from './llm-sqlite-store.ts';
import { RunStreams } from './llm-stream.ts';
import { StageModel } from './stage-model.ts';
>>>>>>> develop
import { SqliteStageStore } from './stage-sqlite-store.ts';
import { StageService } from './stage-service.ts';
import { SqliteStore } from './sqlite-store.ts';

const configPath = process.env.USERLY_PRINCIPALS;
if (!configPath) {
  console.error('Set USERLY_PRINCIPALS to the path of a local bearer-principal JSON file.');
  process.exit(1);
}

const port = Number(process.env.USERLY_API_PORT || '4176');
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  console.error('Set USERLY_API_PORT to a valid loopback port.');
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
<<<<<<< HEAD
const stageStore = new SqliteStageStore(databasePath);
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? localProvider : null;
let models: ModelRuntime;
try {
  models = createModelRuntime(readLlmCatalog(), process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'The model catalogue could not be loaded.');
  process.exit(1);
}
const stages = new StageService({ store: stageStore, projects: store, provider: null, models });
=======
// Free-text Studio input has no external-transfer approval. Only the local model handles it.
const invocationStore = new SqliteInvocationStore(databasePath);
const streams = new RunStreams(invocationStore);
const model = modelConfiguration.mode === 'mock' ? new StageModel(modelConfiguration, invocationStore, undefined, streams) : undefined;
invocationStore.recoverExpired(new Date().toISOString());
const stageStore = new SqliteStageStore(databasePath, modelConfiguration.tenantId);
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? model?.assistance() ?? localProvider : null;
const stages = new StageService({ store: stageStore, projects: store, provider: null, model });
>>>>>>> develop
const interrupted = await stages.executor.recoverInterrupted();
stageStore.reconcileInstructions();
invocationStore.redactExpiredInstructions(new Date().toISOString());
const retentionCheck = setInterval(() => {
  try {
    invocationStore.redactExpiredInstructions(new Date().toISOString());
  } catch {
    console.error('The local model instruction retention check could not complete.');
  }
}, 60 * 60 * 1_000).unref();
if (interrupted) console.error('Marked ' + interrupted + ' interrupted documentation run(s) for recovery.');
<<<<<<< HEAD
const server = createWorkflowServer(new WorkflowRunner(store), configuration, assistance, stages, {
  retrievedAt: models.catalog.retrievedAt,
  default: models.default,
  providers: models.status.map((provider) => ({ ...provider })),
});

server.listen(4176, '127.0.0.1', () => {
  const generation = models.default ? models.label(models.default) : 'deterministic templates';
  console.log('Userly workflow API listening at http://127.0.0.1:4176/api/v1 (documentation: ' + generation + ')');
=======
const server = createWorkflowServer(
  new WorkflowRunner(store), configuration, assistance, stages, () => modelReadiness(modelConfiguration, model !== undefined),
  { tenantId: modelConfiguration.tenantId, store: invocationStore, streams },
);

server.listen(port, '127.0.0.1', () => {
  console.log('Userly workflow API listening at http://127.0.0.1:' + port + '/api/v1 (documentation: ' + stages.generation.provider + ')');
>>>>>>> develop
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => {
    void stages.executor.idle().finally(() => {
      clearInterval(retentionCheck);
      invocationStore.close();
      return Promise.all([store.close(), stageStore.close()]);
    });
  }));
}
