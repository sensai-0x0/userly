import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createWorkflowServer } from '../server/http.ts';
import { LlmConfigError, loadLlmConfiguration, modelReadiness } from '../server/llm-config.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';
import { readinessResponse } from '../src/workflow/http-contracts.ts';

const setting = {
  revision: 2,
  model: 'explicit-fixture-model',
  capabilities: ['structured_output', 'streaming'],
  maxInputTokens: 10_000,
  maxOutputTokens: 3_000,
  pricing: { inputUsdMicrosPerMillion: 1_000_000, outputUsdMicrosPerMillion: 5_000_000 },
};

test('disabled defaults need no secrets, test defaults are mock and production rejects mock', () => {
  const defaults = loadLlmConfiguration({});
  assert.equal(defaults.mode, 'disabled');
  assert.deepEqual(modelReadiness(defaults, false), { status: 'ready', model: 'disabled' });
  const mock = loadLlmConfiguration({ APP_ENV: 'test' });
  assert.equal(mock.mode, 'mock');
  if (mock.mode !== 'mock') throw new Error('Expected the test provider.');
  assert.deepEqual(mock.profiles.fast.pricing, { inputUsdMicrosPerMillion: 0, outputUsdMicrosPerMillion: 0 });
  assert.throws(() => loadLlmConfiguration({ NODE_ENV: 'production', APP_ENV: 'test' }), /LLM_MODE/);
  assert.equal(loadLlmConfiguration({ LLM_MODE: 'anthropic', LLM_ENABLED: 'false' }).mode, 'disabled');
  assert.equal(loadLlmConfiguration({ USERLY_MODEL_PROVIDER: ' none ' }).mode, 'disabled');
});

test('load precedence is defaults, shared file, environment, explicit overrides', async (t) => {
  const tmp = await mkdtemp(join(tmpdir(), 'userly-llm-config-'));
  t.after(() => rm(tmp, { recursive: true, force: true }));
  const path = join(tmp, 'settings.json');
  await writeFile(path, JSON.stringify({
    shared: { maxRetries: 1, timeoutMs: 7_000, profiles: { fast: setting, balanced: setting, reasoning: setting } },
    environments: { staging: { mode: 'anthropic', maxRetries: 2, profiles: { balanced: { ...setting, revision: 3 } } } },
  }));
  const config = loadLlmConfiguration({
    APP_ENV: 'staging', LLM_CONFIG_PATH: relative(fileURLToPath(new URL('../config/llm/', import.meta.url)), path),
    LLM_MAX_RETRIES: '3', LLM_DAILY_BUDGET_USD: '2.000009', ANTHROPIC_DEFAULT_MODEL: 'release-selected-model',
    ANTHROPIC_API_KEY: 'synthetic-test-secret',
  });
  assert.equal(config.mode, 'anthropic');
  if (config.mode !== 'anthropic') throw new Error('Expected the configured adapter.');
  assert.equal(config.maxRetries, 3);
  assert.equal(config.limits.dailyUsdMicros, 2_000_009);
  assert.equal(config.limits.maxConcurrentRequests, 2);
  assert.equal(config.profiles.balanced.revision, 3);
  assert.equal(config.profiles.balanced.model, 'release-selected-model');
  assert.equal(config.profiles.fast.timeoutMs, 7_000);
  assert.equal(config.profiles.reasoning.model, setting.model);
});

test('invalid variables expose names and never values or credentials', () => {
  const secret = 'SYNTHETIC_SECRET_SENTINEL';
  function rejects(environment: Record<string, string>, field: string) {
    assert.throws(() => loadLlmConfiguration(environment), (error) => {
      assert(error instanceof LlmConfigError);
      assert(error.fields.includes(field));
      assert.equal(error.message.includes(secret), false);
      return true;
    });
  }
  rejects({ VITE_ANTHROPIC_API_KEY: secret }, 'VITE_ANTHROPIC_API_KEY');
  rejects({ LLM_MODE: secret }, 'LLM_MODE');
  rejects({ LLM_CONFIG_PATH: secret }, 'LLM_CONFIG_PATH');
  rejects({ LLM_MAX_RETRIES: '6' }, 'LLM_MAX_RETRIES');
  rejects({ LLM_DAILY_BUDGET_USD: '1e-3' }, 'LLM_DAILY_BUDGET_USD');
  rejects({ LLM_MODE: 'anthropic', LLM_DAILY_BUDGET_USD: '1' }, 'ANTHROPIC_API_KEY');
  rejects({ LLM_MODE: 'mock', LANGSMITH_TRACING: 'true' }, 'LANGSMITH_API_KEY');
});

test('readiness distinguishes disabled, configured but unavailable, and installed models', async (t) => {
  let config = loadLlmConfiguration({});
  let available = false;
  const server = createWorkflowServer(new WorkflowRunner(new MemoryStore()), [], null, null, () => modelReadiness(config, available));
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve) => { server.close(() => resolve()); }));
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:' + address.port + '/api/v1/health/ready';
  async function read(expectedStatus: number) {
    const response = await fetch(url);
    assert.equal(response.status, expectedStatus);
    return readinessResponse.parse(await response.json());
  }
  assert.deepEqual(await read(200), { status: 'ready', model: 'disabled' });
  config = loadLlmConfiguration({ APP_ENV: 'test' });
  assert.deepEqual(await read(503), { status: 'unavailable', model: 'adapter_unavailable' });
  available = true;
  assert.deepEqual(await read(200), { status: 'ready', model: 'available' });
});
