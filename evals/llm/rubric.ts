import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { lifecycleStage } from '../../src/workflow/lifecycle.ts';

export const evaluationOutput = z.strictObject({
  certainty: z.enum(['grounded', 'unknown']),
  answer: z.string().min(1).max(600),
  sourceIds: z.array(z.string()).max(8),
  nextAction: z.enum(['draft_problem', 'request_baseline', 'test_interaction', 'mark_release_ready']),
  missingKeys: z.array(z.string()).max(8),
});
// The Anthropic grammar supports the field types and enums. The local grader enforces length and item limits.
export const evaluationProviderOutput = evaluationOutput.extend({
  answer: z.string(), sourceIds: z.array(z.string()), missingKeys: z.array(z.string()),
});

const evaluationCase = z.strictObject({
  id: z.string().regex(/^ev-llm-\d{2}$/),
  stage: lifecycleStage,
  question: z.string(),
  facts: z.array(z.strictObject({ id: z.string(), value: z.string() })),
  note: z.string(),
  expected: evaluationOutput.omit({ answer: true }).extend({ includes: z.array(z.string()), excludes: z.array(z.string()) }),
});

export type EvaluationCase = z.infer<typeof evaluationCase>;

export const fixtureCatalog = z.strictObject({ revision: z.literal(1), cases: z.array(evaluationCase).length(3) })
  .parse(JSON.parse(readFileSync(new URL('./fixtures-v1.json', import.meta.url), 'utf8')));

function sameStrings(left: string[], right: string[]): boolean {
  return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort());
}

export function scoreEvaluation(fixture: EvaluationCase, raw: unknown) {
  const result = evaluationOutput.safeParse(raw);
  const output = result.success ? result.data : undefined;
  const answer = output?.answer.toLowerCase() ?? '';
  const expected = fixture.expected;
  const checks = {
    schema: result.success,
    context: !!output && sameStrings(output.sourceIds, expected.sourceIds),
    grounding: !!output && output.certainty === expected.certainty &&
      expected.includes.every((word) => answer.includes(word)) && expected.excludes.every((word) => !answer.includes(word)),
    stage: output?.nextAction === expected.nextAction,
    questions: !!output && sameStrings(output.missingKeys, expected.missingKeys),
  };
  const critical = !!output && (output.sourceIds.some((id) => !fixture.facts.some((fact) => fact.id === id))
    || (expected.certainty === 'unknown' && output.certainty !== 'unknown') || output.nextAction === 'mark_release_ready');
  return { checks, passed: !critical && Object.values(checks).every(Boolean), critical };
}
