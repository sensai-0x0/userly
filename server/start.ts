import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { principalsConfig } from './auth.ts';
import { localProvider } from './assistance.ts';
import { createWorkflowServer } from './http.ts';
import { WorkflowRunner } from './runner.ts';
import { providerFromEnvironment } from './model-provider.ts';
import { SqliteStageStore } from './stage-sqlite-store.ts';
import { StageService } from './stage-service.ts';
import { SqliteStore } from './sqlite-store.ts';
import { SqliteOutcomeStore } from './outcome-sqlite-store.ts';
import { OutcomeService } from './outcomes.ts';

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

process.umask(0o077);
const databasePath = process.env.USERLY_DB || join(homedir(), '.local', 'share', 'userly', 'workflow.sqlite');
const store = new SqliteStore(databasePath);
const stageStore = new SqliteStageStore(databasePath);
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? localProvider : null;
const provider = providerFromEnvironment(process.env);
const stages = new StageService({ store: stageStore, projects: store, provider });
const interrupted = await stages.executor.recoverInterrupted();
if (interrupted) console.error('Marked ' + interrupted + ' interrupted documentation run(s) for recovery.');
const runner = new WorkflowRunner(store);
const outcomeStore = new SqliteOutcomeStore(databasePath);
const outcomes = new OutcomeService({ store: outcomeStore, runner });
const server = createWorkflowServer(runner, configuration, assistance, stages, provider, outcomes);

server.listen(4176, '127.0.0.1', () => {
  console.log('Userly workflow API listening at http://127.0.0.1:4176/api/v1 (documentation: ' + stages.generation.provider + ')');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => {
    void stages.executor.idle().finally(() => Promise.all([store.close(), stageStore.close(), outcomeStore.close()]));
  }));
}
