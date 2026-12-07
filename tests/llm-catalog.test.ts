// The LLM catalogue is the only source of model options. These tests pin the file
// contract, cross-file invariants and the browser-safe projection.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import {
  findModel, loadLlmCatalog, LlmCatalogError, modelRefLabel, modelsFor, publicLlmCatalog,
} from '../src/llm/catalog.ts';
import { modelRef, modelSelection } from '../src/llm/ref.ts';

const catalog = readLlmCatalog();
const source = {
  providers: parse(readFileSync(new URL('../config/llm/providers.yaml', import.meta.url), 'utf8')),
  models: parse(readFileSync(new URL('../config/llm/models.yaml', import.meta.url), 'utf8')),
};

test('the checked-in catalogue covers both providers and every model resolves', () => {
  assert.equal(catalog.version, 1);
  assert.equal(catalog.retrievedAt, '2026-12-07');
  assert.deepEqual(catalog.providers.map(({ id }) => id), ['anthropic', 'openai']);
  assert.equal(catalog.models.length, 8);
  assert.equal(catalog.providerById.get('anthropic')?.defaultModel, 'claude-sonnet-5-5');
  assert.equal(catalog.providerById.get('openai')?.defaultModel, 'gpt-6.2-sol');
  for (const model of catalog.models) {
    assert.ok(catalog.providerById.has(model.provider), model.id + ' has a provider');
    assert.equal(findModel(catalog, { provider: model.provider, model: model.id })?.id, model.id);
    assert.ok(model.maxOutputTokens <= model.contextWindow);
  }
  assert.deepEqual(modelsFor(catalog, 'anthropic').map(({ id }) => id),
    ['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']);
  assert.equal(modelsFor(catalog, 'missing').length, 0);
  assert.equal(modelRefLabel(catalog, { provider: 'openai', model: 'gpt-6.2-sol' }), 'OpenAI · GPT-6.2 Sol');
});

test('provider choice filters models and model references reject malformed ids', () => {
  assert.equal(modelRef.safeParse({ provider: 'anthropic', model: 'claude-sonnet-5-5' }).success, true);
  assert.equal(modelRef.safeParse({ provider: 'Anthropic', model: 'claude-sonnet-5-5' }).success, false);
  assert.equal(modelRef.safeParse({ provider: 'anthropic', model: 'claude/sonnet' }).success, false);
  assert.equal(modelRef.safeParse({ provider: 'anthropic', model: 'claude-sonnet-5-5', extra: true }).success, false);
  assert.deepEqual(modelSelection.parse(null), null, 'null is the deterministic choice');
  assert.deepEqual(modelSelection.parse({ provider: 'openai', model: 'gpt-6-luna' }), { provider: 'openai', model: 'gpt-6-luna' });
});

test('the public projection never exposes adapters or credential variable names', () => {
  const view = publicLlmCatalog(catalog);
  assert.deepEqual(Object.keys(view).sort(), ['models', 'providers', 'retrievedAt', 'version']);
  for (const provider of view.providers) {
    assert.deepEqual(Object.keys(provider).sort(), ['defaultModel', 'documentation', 'id', 'label']);
  }
  assert.equal(JSON.stringify(view).includes('ANTHROPIC_API_KEY'), false);
  assert.equal(JSON.stringify(view).includes('OPENAI_API_KEY'), false);
});

test('cross-file invariants fail closed with a redacted message', () => {
  const duplicate = structuredClone(source.models) as { models: { id: string }[] };
  duplicate.models[1].id = duplicate.models[0].id;
  assert.throws(() => loadLlmCatalog(source.providers, duplicate), (error: unknown) =>
    error instanceof LlmCatalogError && /globally unique/.test(error.message));

  const orphan = structuredClone(source.models) as { models: { provider: string }[] };
  orphan.models[0].provider = 'mystery';
  assert.throws(() => loadLlmCatalog(source.providers, orphan), /unknown provider/);

  const defaultModel = structuredClone(source.providers) as { providers: { default_model: string }[] };
  defaultModel.providers[0].default_model = 'gpt-6.2-sol';
  assert.throws(() => loadLlmCatalog(defaultModel, source.models), /no default model/);

  const stale = structuredClone(source.models) as { retrieved_at: string };
  stale.retrieved_at = '2026-12-06';
  assert.throws(() => loadLlmCatalog(source.providers, stale), /different dates/);

  const output = structuredClone(source.models) as { models: { max_output_tokens: number; context_window: number }[] };
  output.models[0].max_output_tokens = output.models[0].context_window + 1;
  assert.throws(() => loadLlmCatalog(source.providers, output), /more output tokens/);
});
