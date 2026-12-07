// RF-10: backup and restore rehearsal for the shared workflow database. Every component that
// writes to the file (workflow, documents, LLM invocations, domain outbox, graph checkpoints, outcomes) is
// populated, a consistent snapshot is taken while the stores are open, the snapshot is restored to
// a new path, and each component reopens with its records and schema versions intact.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createGraphOrchestrator } from '../server/graph/orchestrator.ts';
import { SqliteCheckpointSaver } from '../server/graph/sqlite-saver.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { SqliteOutcomeStore } from '../server/outcome-sqlite-store.ts';
import { SqliteEventOutbox } from '../server/ports/event-outbox.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import type { Activation } from '../src/workflow/capability-contracts.ts';

const now = '2026-12-08T00:00:00.000Z';
const author: Principal = { id: 'author', kind: 'human', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest('r-author') };
const intentData = {
  problem: 'Synthetic checkout task', decision: 'Choose a checkout flow', audience: ['Fixture audience'],
  journey: 'Fixture checkout', questions: ['Where is the synthetic task unclear?'], constraints: [],
};
const activation: Activation = {
  contractVersion: 'capability-1', activationId: 'act-restore', source: 'user', tenantId: 'local', actor: { id: 'author', kind: 'human' },
  projectId: 'fixture', purpose: 'Restore rehearsal', commandId: 'act-restore', eventId: null, causationId: 'act-restore',
  correlationId: 'restore', policyVersion: 'workflow-policy-1', requestedAt: now,
};

const components = (path: string) => {
  const reader = new DatabaseSync(path, { readOnly: true });
  try {
    return Object.fromEntries((reader.prepare('SELECT component, version FROM schema_version ORDER BY component').all() as Array<{ component: string; version: number }>)
      .map((row) => [row.component, row.version]));
  } finally {
    reader.close();
  }
};

test('a consistent snapshot of the live workflow database restores every component intact', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'userly-restore-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const live = join(dir, 'workflow.sqlite');
  const projects = new SqliteStore(live);
  const stages = new SqliteStageStore(live, 'local');
  const invocations = new SqliteInvocationStore(live);
  const outbox = new SqliteEventOutbox(live);
  const checkpointer = new SqliteCheckpointSaver(live);
  const outcomes = new SqliteOutcomeStore(live);
  const runner = new WorkflowRunner(projects, () => now);
  await runner.createProject(author, { id: 'fixture', name: 'Restore fixture', mode: 'fixture' });
  const measurement = await outcomes.append({
    projectId: 'fixture', key: 'restore-1', metric: 'Completion', value: 1,
    period: { from: '2026-12-01T00:00:00.000Z', to: '2026-12-07T00:00:00.000Z' }, source: 'fixture',
    attribution: 'association', comparisonRef: null, limitations: ['Restore rehearsal'], actor: 'author', recordedAt: now,
  });
  const orchestrator = createGraphOrchestrator({ runner, outbox, principalOf: () => author, checkpointer });
  const committed = await orchestrator.activate({ activation, capabilityId: 'workflow.command',
    input: { key: 'command-1', expectedRevision: 0, phase: 'ideation', action: 'draft_research_intent', data: intentData, inputs: [] } });
  assert.equal(committed.status, 'succeeded');
  const before = components(live);

  // Snapshot while every store is open: SQLite produces a transactionally consistent copy.
  const snapshot = join(dir, 'snapshot.sqlite');
  const writer = new DatabaseSync(live);
  writer.exec(`VACUUM INTO '${snapshot.replaceAll("'", "''")}'`);
  writer.close();
  for (const store of [checkpointer, outbox, invocations]) store.close();
  await Promise.all([projects.close(), stages.close(), outcomes.close()]);

  // Restore to a new location and reopen every component.
  const restored = join(dir, 'restored.sqlite');
  const copier = new DatabaseSync(snapshot);
  copier.exec(`VACUUM INTO '${restored.replaceAll("'", "''")}'`);
  copier.close();
  assert.deepEqual(components(restored), before, 'schema versions are identical after restore');
  // Every component that writes to the file, including the workflow store (v1.1 phase 2), outcomes (v1.1 phase 6)
  // and the New Project catalogue.
  // documents 2: agent interview turns and proposals (stage-sqlite-store migration 2).
  assert.deepEqual(before, { documents: 2, domain_outbox: 1, graph_checkpoints: 1, llm_invocations: 2, outcomes: 1, 'project-catalog': 1, workflow: 1 });

  const restoredProjects = new SqliteStore(restored);
  const restoredOutbox = new SqliteEventOutbox(restored);
  const restoredSaver = new SqliteCheckpointSaver(restored);
  const restoredOutcomes = new SqliteOutcomeStore(restored);
  t.after(async () => { restoredOutbox.close(); restoredSaver.close(); await Promise.all([restoredProjects.close(), restoredOutcomes.close()]); });
  assert.deepEqual(await restoredOutcomes.list('fixture'), [measurement], 'outcome measurements restored');
  const restoredRunner = new WorkflowRunner(restoredProjects, () => now);
  assert.equal((await restoredRunner.getProject(author, 'fixture')).project.revision, 1, 'workflow records restored');
  assert.deepEqual((await restoredOutbox.pending('local')).map((event) => event.type), ['workflow.committed'], 'undelivered events restored');
  const restoredGraph = createGraphOrchestrator({ runner: restoredRunner, outbox: restoredOutbox, principalOf: () => author, checkpointer: restoredSaver });
  assert.equal((await restoredGraph.state(activation, 'act-restore')).status, 'succeeded', 'graph checkpoints restored');
});
