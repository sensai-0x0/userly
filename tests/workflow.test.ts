import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { apiContract, gateResultSchema, projectSchema, workflowProblems } from '../src/workflow/contracts.ts';

test('describes a consistent versioned workflow and its snapshot artifact', () => {
  assert.deepEqual(workflowProblems(), []);
  const contract = apiContract();
  assert.equal(contract.version, 'workflow-3');
  assert.deepEqual(contract.lifecycle.phaseOrder, ['ideation', 'context', 'survey', 'pmf', 'design', 'development', 'usability', 'synthesis', 'deployment', 'live']);
  assert.equal(contract.lifecycle.completionPhase, 'deployment');
  assert.equal(contract.workflow.context.initial, 'unscoped');
  assert.ok(contract.artifacts.snapshot.required?.includes('commit'));
});

test('persists a fixture checkpoint through the scoped runner and reloads its history', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-workflow-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filename = join(directory, 'workflow.sqlite');
  const projectId = 'fixture';
  const author: Principal = {
    id: 'fixture-author', role: 'author', projects: [projectId], tokenSha256: tokenDigest('fixture-author-token'),
  };
  const reviewer: Principal = {
    id: 'fixture-reviewer', role: 'reviewer', projects: [projectId], tokenSha256: tokenDigest('fixture-reviewer-token'),
  };
  const store = new SqliteStore(filename);
  const runner = new WorkflowRunner(store, () => '2026-01-01T00:00:00.000Z');
  try {
    const initial = await runner.createProject(author, { id: projectId, name: 'Synthetic fixture', mode: 'fixture' });
    assert.equal(initial.project.revision, 0);
    assert.equal(initial.project.phases.context.state, 'unscoped');
    await assert.rejects(runner.getProject(author, 'other-project'), { code: 'SCOPE_DENIED' });

    const record = {
      key: 'record-fixture', expectedRevision: 0, phase: 'context', action: 'record_snapshot',
      data: {
        repository: 'example/research-fixture', commit: 'a'.repeat(40), journey: 'Synthetic journey',
        objective: null, scopeRef: 'fixture-scope', coverage: 'partial', gaps: ['Fixture input'],
      },
    };
    assert.equal(gateResultSchema.parse(await runner.assess(author, projectId, record)).status, 'PASS');
    assert.equal((await runner.getProject(author, projectId)).project.revision, 0);
    const recorded = await runner.execute(author, projectId, record);
    assert.equal(recorded.project.phases.context.state, 'snapshot_recorded');

    const artifact = recorded.project.artifacts[0];
    const review = {
      key: 'review-fixture', expectedRevision: 1, phase: 'context', action: 'review_snapshot',
      data: { artifactId: artifact.id, digest: artifact.digest, rationale: 'Synthetic checkpoint review' },
    };
    await assert.rejects(runner.execute(author, projectId, review), { code: 'ROLE_DENIED' });
    const approved = await runner.execute(reviewer, projectId, review);
    assert.equal(approved.project.phases.context.state, 'baselined');
    assert.equal(approved.project.artifacts[0].review?.actor, reviewer.id);
  } finally {
    await store.close();
  }

  const reopened = new SqliteStore(filename);
  try {
    const reloaded = new WorkflowRunner(reopened);
    assert.equal(projectSchema.parse((await reloaded.getProject(author, projectId)).project).revision, 2);
    assert.deepEqual((await reloaded.journal(author, projectId)).map(({ action }) => action), ['record_snapshot', 'review_snapshot']);
    assert.deepEqual((await reloaded.audit(reviewer, projectId)).map(({ code }) => code), ['ROLE_DENIED']);
  } finally {
    await reopened.close();
  }
});
