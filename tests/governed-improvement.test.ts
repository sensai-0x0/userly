// RF-09: governed continuous improvement. A proposal is evaluated deterministically against a
// versioned dataset and the current baseline, must be bounded and regression-free, is reviewed by an
// independent human, and is applied as a new reversible version. No self-promotion. Findings are
// recorded as provisional metacognitive observations (option B). Traces are metadata-only and
// access-controlled.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createInMemoryAdapter } from '../packages/metacognitive-memory/src/adapters/memory-adapter.ts';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createImprovementService, type EvaluationDataset } from '../server/improvement/governance.ts';
import { readTraces } from '../server/improvement/trace-access.ts';
import type { MappingSpec } from '../server/processing/pipeline.ts';

const now = () => '2026-12-08T00:00:00.000Z';
const people: Record<string, Principal> = {
  improver: { id: 'improver', kind: 'agent', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('i-agent') },
  author: { id: 'author', kind: 'human', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('i-author') },
  reviewer: { id: 'reviewer', kind: 'human', role: 'reviewer', projects: ['fixture'], tokenSha256: tokenDigest('i-reviewer') },
  operator: { id: 'operator', kind: 'human', role: 'operator', projects: ['fixture'], tokenSha256: tokenDigest('i-operator') },
};

const baseline: MappingSpec = {
  version: 'mapping-1', owner: 'src/workflow', target: { entity: 'evidence', id: 'interview-1', expectedVersion: 0 },
  fields: { note: { target: 'note', transform: 'trim', required: true }, priority: { target: 'priority', transform: 'none' } },
  prohibited: ['email'],
};
const improved: MappingSpec = { ...baseline, version: 'mapping-2', fields: { ...baseline.fields, priority: { target: 'priority', transform: 'enum', values: ['low', 'high'] } } };

// Versioned, synthetic dataset: the expected normalised fields per case.
const dataset: EvaluationDataset = {
  datasetId: 'ev-processing', version: 3,
  cases: [
    { id: 'c1', data: { note: ' A ', priority: 'High' }, expected: { note: 'A', priority: 'high' } },
    { id: 'c2', data: { note: 'B', priority: 'low', email: 'p@example.com' }, expected: { note: 'B', priority: 'low' } },
  ],
};

function service() {
  const memory = createInMemoryAdapter();
  const improvement = createImprovementService({ now, observations: memory.observations, initial: { 'processing.mapping': baseline }, dataset });
  return { memory, improvement };
}

test('a bounded, regression-free proposal is evaluated against the baseline and recorded as provisional', async () => {
  const { memory, improvement } = service();
  const proposal = await improvement.propose(people.improver, 'processing.mapping', improved, 'Normalise priority values');
  assert.equal(proposal.status, 'awaiting_review');
  assert.deepEqual([proposal.baseline.datasetVersion, proposal.baseline.quality, proposal.candidate.quality], [3, 0.5, 1]);
  assert.deepEqual(proposal.regressions, []);
  const observations = await memory.observations.queryObservations({ scope: 'improvement:processing.mapping' });
  assert.equal(observations.length, 1);
  assert.equal(observations[0].epistemicStatus, 'provisional', 'option B: findings are provisional and advisory');
});

test('a change that regresses quality or safety is rejected by evaluation, before any review', async () => {
  const { improvement } = service();
  const unsafe = { ...improved, version: 'mapping-3', prohibited: [] };
  const rejected = await improvement.propose(people.improver, 'processing.mapping', unsafe, 'Keep everything');
  assert.equal(rejected.status, 'rejected');
  assert.ok(rejected.regressions.includes('safety'), JSON.stringify(rejected.regressions));
});

test('a change outside the bounded keys is refused', async () => {
  const { improvement } = service();
  const unbounded = { ...improved, version: 'mapping-4', target: { entity: 'evidence', id: 'something-else', expectedVersion: 0 } };
  await assert.rejects(improvement.propose(people.improver, 'processing.mapping', unbounded, 'Retarget'), /UNBOUNDED_CHANGE/);
});

test('no self-promotion: the proposer cannot review, an agent cannot apply, and only approved proposals apply', async () => {
  const { improvement } = service();
  const proposal = await improvement.propose(people.improver, 'processing.mapping', improved, 'Normalise priority values');
  await assert.rejects(improvement.review(proposal.id, people.improver, true), /INDEPENDENT_REVIEWER_REQUIRED/);
  await assert.rejects(improvement.review(proposal.id, people.author, true), /INDEPENDENT_REVIEWER_REQUIRED/, 'authors cannot approve');
  await assert.rejects(improvement.apply(proposal.id, people.reviewer), /NOT_APPROVED/);
  await improvement.review(proposal.id, people.reviewer, true);
  await assert.rejects(improvement.apply(proposal.id, people.improver), /HUMAN_REQUIRED/);
  const applied = await improvement.apply(proposal.id, people.reviewer);
  assert.deepEqual([applied.version, improvement.current('processing.mapping').version], [2, 'mapping-2']);
});

test('an applied change is reversible: rollback restores the previous behaviour as a new version', async () => {
  const { improvement } = service();
  const proposal = await improvement.propose(people.improver, 'processing.mapping', improved, 'Normalise priority values');
  await improvement.review(proposal.id, people.reviewer, true);
  await improvement.apply(proposal.id, people.reviewer);
  const rolledBack = improvement.rollback('processing.mapping', people.reviewer);
  assert.equal(rolledBack.version, 3);
  assert.equal(improvement.current('processing.mapping').version, 'mapping-1');
  assert.deepEqual(improvement.history('processing.mapping').map((entry) => entry.spec.version), ['mapping-1', 'mapping-2', 'mapping-1']);
  assert.throws(() => improvement.rollback('processing.mapping', people.improver), /HUMAN_REQUIRED/);
});

test('trace records are metadata only and readable by operators and reviewers alone', () => {
  const attempts = [{
    taskId: '11111111-1111-4111-8111-111111111111', attemptId: '22222222-2222-4222-8222-222222222222', traceId: null,
    status: 'succeeded' as const, durationMs: 10, usageStatus: 'not_incurred' as const, failure: null, runId: 'run_fixture01',
    taskKind: 'repair_document_sections' as const,
    route: { provider: 'mock' as const, model: 'scripted-v1', profileId: 'fast' as const, transport: 'mock' as const },
    prompt: 'secret prompt text',
  }];
  assert.throws(() => readTraces(people.author, attempts), /TRACE_ACCESS_DENIED/);
  assert.throws(() => readTraces(people.improver, attempts), /TRACE_ACCESS_DENIED/);
  const visible = readTraces(people.operator, attempts);
  assert.equal(JSON.stringify(visible).includes('secret prompt'), false);
  assert.equal(readTraces(people.reviewer, attempts).length, 1);
});
