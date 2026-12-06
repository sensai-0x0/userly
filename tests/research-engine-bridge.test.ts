import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { type Principal } from '../server/auth.ts';
import { hashPayload } from '../server/digest.ts';
import { assessGate } from '../server/gate.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { getContext, updateContext } from '../server/stage-documents.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';
import { MemoryStore } from '../server/store.ts';
import type { Command } from '../src/workflow/contracts.ts';
import { derivedFacts } from '../src/workflow/questions.ts';

const now = '2026-12-07T00:00:00.000Z';
const author: Principal = { id: 'author', role: 'author', projects: ['fixture', 'research'], tokenSha256: 'a'.repeat(64) };
const reviewer = { id: 'reviewer', role: 'reviewer', projects: ['fixture'], tokenSha256: 'b'.repeat(64) } satisfies Principal;
const intent = {
  problem: 'The synthetic checkout is hard to finish.',
  journey: 'Synthetic checkout',
  context: {
    project: 'fixture', product: 'Fixture storefront', decision: 'Choose a checkout flow.',
    research_questions: ['Where does the synthetic task fail?'], audience: ['Fixture cohort'],
    constraints: ['Fixture data only'], privacy_posture: 'No participant data',
    research_type: 'mixed-methods', components: ['usability', 'survey'],
    sample_sizes: { 'usability-test': 5 },
    survey_parameters: { population: 500, confidence: 0.95, margin: 0.05,
      sampling_frame: 'Synthetic roster', non_response_risks: ['Synthetic coverage'] },
  },
};
const draft: Command = {
  phase: 'ideation', key: 'draft-intent', action: 'draft_research_intent', expectedRevision: 0, data: intent, inputs: [],
};
const registration: Command = {
  phase: 'survey', key: 'register-source', action: 'register_evidence', expectedRevision: 1, inputs: [],
  data: { id: 'E1', source: 'survey:fixture:checkout', kind: 'survey', summary: 'Synthetic observations', confidence: 'low' },
};

test('canonical intake and scoped evidence survive restart with their provenance', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-engine-bridge-'));
  const filename = join(directory, 'workflow.sqlite');
  let store = new SqliteStore(filename);
  t.after(async () => {
    await store.close();
    await rm(directory, { recursive: true, force: true });
  });
  let runner = new WorkflowRunner(store, () => now);
  await runner.createProject(author, { id: 'fixture', name: 'Project label', mode: 'fixture' });
  await assert.rejects(runner.execute(author, 'fixture', {
    ...draft, data: { ...intent, context: { ...intent.context, project: 'research' } },
  }), { code: 'INTAKE_SCOPE_DENIED' });
  const { components: _components, ...incomplete } = intent.context;
  await assert.rejects(runner.execute(author, 'fixture', {
    ...draft, data: { ...intent, context: incomplete },
  }), { code: 'INVALID_CONTRACT' });
  const created = await runner.execute(author, 'fixture', draft);
  const artifact = created.project.artifacts[0];
  assert.deepEqual(artifact.data, intent);
  assert.deepEqual(derivedFacts(created.project), [
    { key: 'problem', value: intent.problem },
    { key: 'audience', value: 'Fixture cohort' },
    { key: 'journey', value: intent.journey },
    { key: 'research_questions', value: '- Where does the synthetic task fail?' },
    { key: 'constraints', value: '- Fixture data only' },
    { key: 'product_name', value: 'Fixture storefront' },
    { key: 'research_type', value: 'mixed-methods' },
    { key: 'privacy_posture', value: 'No participant data' },
    { key: 'research_decision', value: 'Choose a checkout flow.' },
  ].map((fact) => ({ ...fact, source: 'artifact:' + artifact.id })));

  await assert.rejects(runner.execute(reviewer, 'fixture', registration), { code: 'ROLE_DENIED' });
  await runner.createProject(author, { id: 'research', name: 'Empty research project', mode: 'research' });
  await assert.rejects(runner.execute(author, 'research', { ...registration, expectedRevision: 0 }), { code: 'EVIDENCE_SCOPE_DENIED' });
  await assert.rejects(runner.execute(author, 'fixture', { ...registration, phase: 'development' }), { code: 'EVIDENCE_SCOPE_DENIED' });
  await assert.rejects(runner.execute(author, 'fixture', {
    ...registration, data: { ...registration.data as object, source: 'survey:external-collection' },
  }), { code: 'INVALID_CONTRACT' });
  await runner.execute(author, 'fixture', registration);

  await store.close();
  store = new SqliteStore(filename);
  runner = new WorkflowRunner(store, () => now);
  const reloaded = (await runner.getProject(author, 'fixture')).project;
  assert.deepEqual(reloaded.artifacts[0], artifact);
  assert.deepEqual(reloaded.evidence, [{ item: registration.data, phase: 'survey', revision: 2, author: author.id, registeredAt: now }]);
  assert.equal((await runner.execute(author, 'fixture', registration)).replayed, true);
  await assert.rejects(runner.execute(author, 'fixture', {
    ...registration, key: 'replace-source', expectedRevision: 2,
  }), { code: 'EVIDENCE_ID_EXISTS' });
  await assert.rejects(runner.execute(author, 'fixture', {
    ...draft, key: 'legacy-replacement', expectedRevision: 2, action: 'revise_artifact',
    data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Use an old payload', replacement: {
      problem: intent.problem, journey: intent.journey, audience: ['Fixture cohort'], decision: 'Choose a flow',
      questions: ['Will it work?'], constraints: [],
    } },
  }), { code: 'RESEARCH_CONTEXT_REQUIRED' });
  assert.equal((await runner.getProject(author, 'fixture')).project.revision, 2);
});

test('the approval gate revalidates the exact artifact and rejects agent reviewers', async () => {
  const runner = new WorkflowRunner(new MemoryStore(), () => now);
  await runner.createProject(author, { id: 'fixture', name: 'Project label', mode: 'fixture' });
  const { project } = await runner.execute(author, 'fixture', draft);
  const artifact = project.artifacts[0];
  const approve = (digest: string): Command => ({
    phase: 'ideation', key: 'approve-intent', action: 'agree_research_direction', expectedRevision: 1, inputs: [],
    data: { artifactId: artifact.id, digest, rationale: 'Reviewed the synthetic intent' },
  });
  for (const agent of [{ ...reviewer, kind: 'agent' as const }, { ...reviewer, id: 'independent-reviewer', kind: 'human' as const }]) {
    assert.deepEqual((await runner.assess(agent, 'fixture', approve(artifact.digest))).reasons, ['HUMAN_APPROVER_REQUIRED']);
    await assert.rejects(runner.execute(agent, 'fixture', approve(artifact.digest)), { code: 'HUMAN_APPROVER_REQUIRED' });
  }
  const malformed = { ...artifact, data: { ...intent, journey: '' } };
  malformed.digest = hashPayload({ project: project.id, phase: malformed.phase, kind: malformed.kind,
    revision: malformed.revision, inputs: malformed.inputs, data: malformed.data });
  const rehashedInvalid = assessGate({ ...project, artifacts: [malformed] }, approve(malformed.digest), reviewer, now);
  assert.equal(rehashedInvalid.status, 'BLOCK');
  assert.deepEqual(rehashedInvalid.reasons, ['APPROVAL_OF_INVALID']);
  const changed = { ...artifact, data: { ...intent, journey: 'Changed checkout' } };
  assert.deepEqual(assessGate({ ...project, artifacts: [changed] }, approve(artifact.digest), reviewer, now).reasons, ['APPROVAL_OF_INVALID']);
  assert.equal((await runner.getProject(author, 'fixture')).project.revision, 1);
  const result = await runner.execute(reviewer, 'fixture', approve(artifact.digest));
  assert.equal(result.project.artifacts[0].review?.actor, reviewer.id);
  await assert.rejects(runner.execute({ ...reviewer, kind: 'agent' }, 'fixture', approve(artifact.digest)), { code: 'HUMAN_APPROVER_REQUIRED' });
});

test('Studio projects revised intake facts from the active artifact and preserves user context', async () => {
  const projects = new MemoryStore();
  const store = new MemoryStageStore();
  const runner = new WorkflowRunner(projects, () => now);
  const stages = new StageService({ store, projects, provider: null, now: () => now });
  await runner.createProject(author, { id: 'fixture', name: 'Project label', mode: 'fixture' });
  const { project } = await runner.execute(author, 'fixture', draft);
  const artifact = project.artifacts[0];
  await updateContext(stages, author, 'fixture', { items: [{ key: 'objectives', value: 'Measure synthetic task completion' }] });
  await stages.start(author, 'fixture', 'ideation', { key: 'generate-first-vision', expectedRevision: 0 });
  await stages.executor.idle();
  const finished = await stages.stage(author, 'fixture', 'ideation');
  assert.equal(finished.execution.state, 'FINISHED');
  const firstFacts = await getContext(stages, author, 'fixture');
  assert.equal(firstFacts.items.find(({ key }) => key === 'audience')?.source, 'artifact:' + artifact.id);

  const revised = await runner.execute(author, 'fixture', {
    ...draft, key: 'revise-intake', action: 'revise_artifact', expectedRevision: 1,
    data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Narrow the fixture cohort',
      replacement: { ...intent, context: { ...intent.context, audience: ['Revised cohort'] } } },
  });
  assert.equal((await getContext(stages, author, 'fixture')).items.some(({ key }) => key === 'audience'), false);
  await stages.regenerate(author, 'fixture', 'ideation', 'problem_statement', {
    key: 'generate-revised-vision', expectedDocumentRevision: finished.document?.revision,
  });
  await stages.executor.idle();
  const { items } = await getContext(stages, author, 'fixture');
  const audience = items.find(({ key }) => key === 'audience');
  assert.equal(audience?.source, 'artifact:' + revised.entry.outcome.artifactId);
  assert.equal(audience?.value, 'Revised cohort');
  assert.equal(audience?.version, 2);
  assert.equal(items.find(({ key }) => key === 'objectives')?.source, 'user');
  assert.equal((await store.listContext('fixture')).find(({ key, version }) => key === 'audience' && version === 1)?.value, 'Fixture cohort');
});
