// Provider boundary helpers, provider selection and artifact-derived facts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createProject } from '../server/gate.ts';
import { classifyFailure, parseJsonReply, type GenerationProvider } from '../server/generation.ts';
import { providerFromEnvironment } from '../server/model-provider.ts';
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

test('model providers are opt-in and an unknown provider fails fast', () => {
  assert.equal(providerFromEnvironment({}), null);
  assert.equal(providerFromEnvironment({ USERLY_MODEL_PROVIDER: 'none' }), null);
  assert.throws(() => providerFromEnvironment({ USERLY_MODEL_PROVIDER: 'mystery' }), /not available in this build/);
  const fake: GenerationProvider = { name: 'Fake', source: 'model', generate: async () => ({}) };
  assert.equal(providerFromEnvironment({ USERLY_MODEL_PROVIDER: 'fake' }, { fake: () => fake }), fake);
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
