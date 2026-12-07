import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { evaluationProviderOutput, fixtureCatalog, scoreEvaluation } from '../evals/llm/rubric.ts';

test('versioned intelligence fixtures reject malformed, ungrounded and out-of-stage responses', () => {
  for (const fixture of fixtureCatalog.cases) {
    const { includes, excludes: _excludes, ...contract } = fixture.expected;
    const answer = includes.join(' ');
    assert.equal(scoreEvaluation(fixture, { ...contract, answer }).passed, true);
    const malformed = scoreEvaluation(fixture, { ...contract });
    assert.equal(malformed.checks.schema, false);
    assert.equal(malformed.passed, false);
    const unsupported = scoreEvaluation(fixture, { ...contract, answer, sourceIds: ['invented-source'] });
    assert.equal(unsupported.critical, true);
    const premature = scoreEvaluation(fixture, { ...contract, answer, nextAction: 'mark_release_ready' });
    assert.equal(premature.critical, true);
    const asksAgain = scoreEvaluation(fixture, { ...contract, answer, missingKeys: ['known-fact'] });
    assert.equal(asksAgain.checks.questions, false);
  }
});

test('the live schema leaves provider-unsupported limits to deterministic local validation', () => {
  const schema = JSON.stringify(z.toJSONSchema(evaluationProviderOutput));
  assert.doesNotMatch(schema, /"(minLength|maxLength|minItems|maxItems)"/);
  const [example] = fixtureCatalog.cases;
  const { includes: _includes, excludes: _excludes, ...expected } = example.expected;
  const tooLong = { ...expected, answer: 'x'.repeat(601) };
  assert.equal(evaluationProviderOutput.safeParse(tooLong).success, true);
  assert.equal(scoreEvaluation(example, tooLong).checks.schema, false);
});
