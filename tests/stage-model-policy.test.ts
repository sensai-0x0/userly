// Model-selection policy when the fixture model (LLM_MODE=mock) and the catalogue runtime are wired together,
// as server/start.ts does. Research projects have no external-transfer approval, so they stay deterministic.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { WorkflowError } from '../server/errors.ts';
import type { GenerationProvider } from '../server/generation.ts';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import { loadLlmConfiguration } from '../server/llm-config.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { createModelRuntime } from '../server/model-provider.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageModel } from '../server/stage-model.ts';
import { StageService } from '../server/stage-service.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { runResponse } from '../src/workflow/stage-http-contracts.ts';

const author: Principal = { id: 'author', kind: 'human', role: 'author', projects: ['research', 'fixture'], tokenSha256: tokenDigest('policy-author') };
const sonnet = { provider: 'anthropic', model: 'claude-sonnet-5-5' };

function countingProvider(): GenerationProvider & { calls: number } {
  const provider = { name: 'Counting model', source: 'model' as const, calls: 0,
    async generate() { provider.calls += 1; throw new Error('No external model call is expected in this test.'); } };
  return provider;
}

async function harness(t: TestContext, options: { fixtureModel: boolean }) {
  const dir = mkdtempSync(join(tmpdir(), 'userly-model-policy-'));
  const dbPath = join(dir, 'workflow.sqlite');
  const projects = new SqliteStore(dbPath);
  const invocations = new SqliteInvocationStore(dbPath);
  const configuration = loadLlmConfiguration({ APP_ENV: 'test' });
  if (configuration.mode !== 'mock') throw new Error('The test configuration must use the mock model.');
  const store = new SqliteStageStore(dbPath, configuration.tenantId);
  const external = countingProvider();
  const models = createModelRuntime(readLlmCatalog(), { USERLY_MODEL_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key' }, { anthropic: () => external });
  const model = options.fixtureModel ? new StageModel(configuration, invocations) : undefined;
  const service = new StageService({ store, projects, provider: null, model, models, sleep: async () => {}, random: () => 0 });
  const runner = new WorkflowRunner(projects);
  await runner.createProject(author, { id: 'research', name: 'Research study', mode: 'research' });
  await runner.createProject(author, { id: 'fixture', name: 'Fixture study', mode: 'fixture' });
  t.after(async () => {
    await service.executor.idle();
    invocations.close();
    await Promise.all([projects.close(), store.close()]);
    rmSync(dir, { recursive: true, force: true });
  });
  let keys = 0;
  const start = async (project: string, extra: Record<string, unknown> = {}) => {
    const current = await service.stage(author, project, 'ideation');
    const result = await service.start(author, project, 'ideation', { key: 'key-' + ++keys, expectedRevision: current.execution.revision, ...extra });
    return runResponse.parse(result);
  };
  return { service, external, start };
}

async function rejects(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error: unknown) => error instanceof WorkflowError && error.code === code && error.status === 409);
}

test('a research project uses deterministic templates when the command omits a model, even with a catalogue default', async (t) => {
  const h = await harness(t, { fixtureModel: false });
  const { run } = await h.start('research');
  assert.equal(run.source, 'deterministic');
  assert.equal(run.model, null);
  assert.equal(run.provider, 'Deterministic templates');
  await h.service.executor.idle();
  assert.equal(h.external.calls, 0, 'research free text never reaches an external model');
});

test('a research project holds an explicit external model until transfer is approved, and accepts deterministic', async (t) => {
  const h = await harness(t, { fixtureModel: false });
  await rejects(h.start('research', { model: sonnet }), 'EXTERNAL_TRANSFER_NOT_APPROVED');
  const { run } = await h.start('research', { model: null });
  assert.equal(run.source, 'deterministic');
  assert.equal(h.external.calls, 0);
});

test('with the fixture model wired, a fixture run records the local model and no catalogue model', async (t) => {
  const h = await harness(t, { fixtureModel: true });
  const { run } = await h.start('fixture');
  assert.equal(run.provider, h.service.model!.name);
  assert.equal(run.source, 'model');
  assert.equal(run.model, null);
  await h.service.executor.idle();
  assert.equal(h.external.calls, 0, 'the catalogue provider is not used for fixture-model runs');
});

test('with the fixture model wired, an explicit model selection is held instead of being ignored', async (t) => {
  const h = await harness(t, { fixtureModel: true });
  await rejects(h.start('fixture', { model: sonnet }), 'MODEL_SELECTION_UNSUPPORTED');
  await rejects(h.start('fixture', { model: null }), 'MODEL_SELECTION_UNSUPPORTED');
});

test('with the fixture model wired, research projects still stay deterministic', async (t) => {
  const h = await harness(t, { fixtureModel: true });
  const { run } = await h.start('research');
  assert.equal(run.source, 'deterministic');
  assert.equal(run.model, null);
});
