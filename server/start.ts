// Must stay first: loads .env before any module reads configuration.
import './env.ts';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { principalsConfig } from './auth.ts';
import { localProvider } from './assistance.ts';
import { createWorkflowServer } from './http.ts';
import { interviewerFromGateway } from './interview-gateway.ts';
import { InterviewService } from './interview-service.ts';
import { transcriberFromEnvironment } from './transcription.ts';
import { readLlmCatalog } from './llm-catalog.ts';
import { createModelGateway, type ModelRuntime } from './model-provider.ts';
import { createCatalogRuntime } from './llm/catalog-runtime.ts';
import { createTraceExporter } from './llm/tracing.ts';
import { WorkflowRunner } from './runner.ts';
import { LlmConfigError, loadLlmConfiguration, modelReadiness } from './llm-config.ts';
import { SqliteInvocationStore } from './llm-sqlite-store.ts';
import { RunStreams } from './llm-stream.ts';
import { StageModel } from './stage-model.ts';
import { localEnhancementProvider } from './local-enhancement-provider.ts';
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

// The catalogue (config/llm/*.yaml) is the only selectable model list for Studio runs.
let models: ModelRuntime;
try {
  // Live Studio calls travel through Bifrost when configured (ADR 0009); every call is reported to
  // the approved, metadata-only trace export when it is enabled (ADR 0010).
  models = createCatalogRuntime({
    catalog: readLlmCatalog(), environment: process.env,
    transport: modelConfiguration.mode === 'anthropic' ? modelConfiguration.transport : undefined,
    observe: createTraceExporter(modelConfiguration.tracing) ?? undefined,
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : 'The model catalogue could not be loaded.');
  process.exit(1);
}

process.umask(0o077);
const databasePath = process.env.USERLY_DB || join(homedir(), '.local', 'share', 'userly', 'workflow.sqlite');
const store = new SqliteStore(databasePath);
// Free-text Studio input has no external-transfer approval. Only the local model handles it.
const invocationStore = new SqliteInvocationStore(databasePath);
const streams = new RunStreams(invocationStore);
const model = modelConfiguration.mode === 'mock' ? new StageModel(modelConfiguration, invocationStore, undefined, streams) : undefined;
invocationStore.recoverExpired(new Date().toISOString());
const stageStore = new SqliteStageStore(databasePath, modelConfiguration.tenantId);
const assistance = process.env.USERLY_ASSISTANCE === 'local' ? model?.assistance() ?? localProvider : null;
// Optional section enhancement previews run only on a local Ollama model (USERLY_ENHANCEMENT_MODEL).
const enhancementProvider = localEnhancementProvider(process.env.USERLY_ENHANCEMENT_MODEL);
const stages = new StageService({ store: stageStore, projects: store, provider: null, model, models, enhancementProvider });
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
const runner = new WorkflowRunner(store);
const outcomeStore = new SqliteOutcomeStore(databasePath);
const outcomes = new OutcomeService({ store: outcomeStore, runner });
// The interview reaches Claude only through the single model gateway (ADR 0006), whose metadata-only
// trace export covers it (ADR 0010). Voice is on-device first; Deepgram is an explicit opt-in fallback.
const interviewGateway = modelConfiguration.mode === 'anthropic' ? createModelGateway(modelConfiguration, invocationStore) : null;
const interviewer = interviewerFromGateway(modelConfiguration, interviewGateway, process.env);
const interview = new InterviewService({ stages, primary: interviewer.interviewer, transcriber: transcriberFromEnvironment(process.env) });
// Product Impact intelligence stays deterministic here: model calls go through the single gateway
// (ADR 0006), and wiring impact tasks into it is a recorded follow-up.
const server = createWorkflowServer(
  runner, configuration, assistance, stages, () => modelReadiness(modelConfiguration, model !== undefined),
  { tenantId: modelConfiguration.tenantId, store: invocationStore, streams },
  { retrievedAt: models.catalog.retrievedAt, default: models.default, providers: models.status.map((provider) => ({ ...provider })) },
  { provider: null, outcomes },
  interview,
  store.catalog,
);

server.listen(port, '127.0.0.1', () => {
  console.log('Userly workflow API listening at http://127.0.0.1:' + port + '/api/v1 (documentation: ' + stages.generation.provider + '; interview: ' + interviewer.reason + ')');
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => {
    void stages.executor.idle().finally(() => {
      clearInterval(retentionCheck);
      invocationStore.close();
      return Promise.all([store.close(), stageStore.close(), outcomeStore.close()]);
    });
  }));
}
