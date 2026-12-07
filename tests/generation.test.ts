// Provider boundary helpers, provider selection and artifact-derived facts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createProject } from '../server/gate.ts';
import { classifyFailure, parseJsonReply, type GenerationProvider } from '../server/generation.ts';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import type { AdapterFactory } from '../server/llm/adapters.ts';
import { createModelRuntime } from '../server/model-provider.ts';
import type { Artifact } from '../src/workflow/contracts.ts';
import { ResearchException } from '../src/workflow/exceptions.ts';
import { derivedFacts } from '../src/workflow/questions.ts';

test('provider failures map onto the exception catalogue without leaking payloads', () => {
  const aborted = new AbortController();
  aborted.abort();
  assert.equal(classifyFailure(new Error('x'), aborted.signal), 'CANCELLED');
  assert.equal(classifyFailure(new ResearchException('RATE_LIMITED')), 'RATE_LIMITED');
  assert.equal(classifyFailure(new DOMException('slow', 'TimeoutError')), 'MODEL_TIMEOUT');
  assert.equal(classifyFailure(Object.assign(new Error('stop'), { name: 'AbortError' })), 'CANCELLED');
  assert.equal(classifyFailure(new Error('secret provider detail')), 'UNEXPECTED_ERROR');
  assert.deepEqual(parseJsonReply('Here you go: {"sections":[]} thanks'), { sections: [] });
  assert.throws(() => parseJsonReply('no json'), { code: 'INVALID_MODEL_OUTPUT' });
  assert.throws(() => parseJsonReply('{not: json}'), { code: 'INVALID_MODEL_OUTPUT' });
});

test('the model runtime is opt-in, validates explicit pairs and never substitutes', () => {
  const catalog = readLlmCatalog();
  const fake: GenerationProvider = { name: 'Fake', source: 'model', generate: async () => ({}) };
  const adapter: AdapterFactory = () => fake;
  const sonnet = { provider: 'anthropic', model: 'claude-sonnet-5-5' };
  const sol = { provider: 'openai', model: 'gpt-6.2-sol' };

  const runtime = createModelRuntime(catalog, { ANTHROPIC_API_KEY: 'test-key' }, { anthropic: adapter });
  assert.equal(runtime.default, null);
  assert.deepEqual(runtime.status, [
    { id: 'anthropic', available: true },
    { id: 'openai', available: false },
  ]);
  assert.equal(runtime.isAvailable(sonnet), true);
  assert.equal(runtime.isAvailable(sol), false);
  assert.equal(runtime.create(sonnet), fake);
  assert.equal(runtime.create(sonnet), fake, 'clients are reused per pair');
  assert.throws(() => runtime.create(sol), { code: 'MODEL_UNAVAILABLE' });
  assert.throws(() => runtime.create({ provider: 'anthropic', model: 'gpt-6.2-sol' }), { code: 'MODEL_UNAVAILABLE' });
  assert.throws(() => runtime.create({ provider: 'mystery', model: 'claude-sonnet-5-5' }), { code: 'MODEL_UNAVAILABLE' });

  const configured = createModelRuntime(catalog, {
    USERLY_MODEL_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key',
  }, { anthropic: adapter });
  assert.deepEqual(configured.default, sonnet);
  assert.equal(configured.label(sonnet), 'Anthropic · Claude Sonnet 5.5');

  const explicit = createModelRuntime(catalog, {
    USERLY_MODEL_PROVIDER: 'openai', USERLY_MODEL_ID: 'gpt-6-luna', OPENAI_API_KEY: 'test-key',
  }, { openai: adapter });
  assert.deepEqual(explicit.default, { provider: 'openai', model: 'gpt-6-luna' });

  assert.equal(createModelRuntime(catalog, { USERLY_MODEL_PROVIDER: 'none' }).default, null);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_PROVIDER: 'mystery' }), /not in the catalogue/);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_PROVIDER: 'anthropic' }), /needs ANTHROPIC_API_KEY/);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_PROVIDER: 'anthropic', USERLY_MODEL_ID: 'gpt-6-luna' }), /not one of the Anthropic models/);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_ID: 'gpt-6.2-sol' }), /requires USERLY_MODEL_PROVIDER/);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_TIMEOUT_MS: 'soon' }), /whole milliseconds/);
  assert.throws(() => createModelRuntime(catalog, { USERLY_MODEL_TIMEOUT_MS: '10' }), /between 5000 and 600000/);
});

test('an existing research intent supplies facts so they are never asked again', () => {
  const project = createProject({ id: 'fixture', name: 'Acme', mode: 'fixture' });
  const intent = {
    id: 'intent-1', kind: 'research_intent', phase: 'ideation', revision: 1, author: 'author', digest: 'a'.repeat(64), inputs: [],
    createdAt: '2026-12-06T00:00:00.000Z',
    data: { problem: 'Lost context', decision: 'Build or not', audience: ['Researchers', 'Designers'], journey: 'Plan a study',
      questions: ['Where is context lost?'], constraints: ['No live capture'] },
  } as Artifact;
  const facts = derivedFacts({ ...project, artifacts: [intent] });
  assert.deepEqual(facts.map(({ key }) => key), ['product_name', 'problem', 'audience', 'journey', 'research_questions', 'constraints']);
  assert.equal(facts.find(({ key }) => key === 'audience')?.value, 'Researchers; Designers');
  assert.equal(facts[1].source, 'artifact:intent-1');
  assert.deepEqual(derivedFacts(null), []);
});
