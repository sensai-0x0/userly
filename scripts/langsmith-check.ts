// Validates the LangSmith trace configuration exactly as the server loads it, then sends one
// metadata-only test run through the approved exporter and reports LangSmith's HTTP status.
// Usage: node scripts/langsmith-check.ts --env-file /path/to/.env [--send] [--tracing-only]
// The key is never printed: only its documented type prefix is reported.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs, parseEnv } from 'node:util';
import { LlmConfigError, loadLlmConfiguration } from '../server/llm-config.ts';
import { createTraceExporter } from '../server/llm/tracing.ts';
import { tracingOnlyEnvironment } from './langsmith-env.ts';

const keyType = (key: string) => key.startsWith('lsv2_tr_') ? 'tracing key (lsv2_tr_)'
  : key.startsWith('lsv2_sk_') ? 'service key (lsv2_sk_)'
    : key.startsWith('lsv2_pt_') ? 'personal access token (lsv2_pt_): avoid in applications'
      : key.startsWith('ls__') ? 'legacy ls__ key: no longer accepted by LangSmith' : 'unrecognised prefix';

const { values } = parseArgs({ options: { 'env-file': { type: 'string' }, send: { type: 'boolean' }, 'tracing-only': { type: 'boolean' } } });
if (!values['env-file']) throw new Error('Pass --env-file.');
const fileEnv = parseEnv(readFileSync(values['env-file'], 'utf8'));
// --tracing-only checks just the LangSmith settings (for example in another app's env file).
const env = values['tracing-only'] ? tracingOnlyEnvironment(fileEnv) : fileEnv;

let configuration;
try {
  configuration = loadLlmConfiguration(env);
} catch (error) {
  console.log(JSON.stringify({ valid: false, fields: error instanceof LlmConfigError ? error.fields : ['unexpected'] }));
  process.exit(1);
}
const tracing = configuration.tracing;
console.log(JSON.stringify({
  valid: true, llmMode: configuration.mode, environment: configuration.environment, tracingEnabled: tracing.enabled,
  ...(tracing.enabled ? { keyType: keyType(tracing.apiKey), project: tracing.project, endpoint: tracing.endpoint, workspaceId: tracing.workspaceId ? 'set' : 'not set' } : {}),
}));
if (!tracing.enabled || !values.send) process.exit(0);

let status = 0;
let detail = '';
const recordingFetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const response = await fetch(url, init);
  status = response.status;
  detail = (await response.clone().text()).slice(0, 200).replace(/lsv2_[A-Za-z0-9_]+/g, '[redacted]');
  return response;
}) as typeof fetch;
const exporter = createTraceExporter(tracing, { fetch: recordingFetch })!;
const traceId = randomUUID();
await exporter({
  taskId: randomUUID(), attemptId: randomUUID(), traceId, status: 'succeeded', durationMs: 25, usageStatus: 'not_incurred', failure: null,
  runId: 'langsmith-config-check', taskKind: 'catalogue_call', route: { provider: 'mock', model: 'config-check', profileId: 'catalogue', transport: 'mock' },
});
// An organisation-scoped service key is refused (403) on workspace endpoints without x-tenant-id.
const hint = status === 403 && !tracing.workspaceId ? 'Set LANGSMITH_WORKSPACE_ID: organisation-scoped keys need the workspace header.' : undefined;
console.log(JSON.stringify({ sent: true, httpStatus: status, accepted: status >= 200 && status < 300, runId: traceId, response: status >= 300 ? detail : undefined, hint }));
