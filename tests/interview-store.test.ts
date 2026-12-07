// Agent interview A1: store conformance for interview turns and proposals (memory and SQLite).
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { MemoryStageStore, type StageStore } from '../server/stage-store.ts';
import type { InterviewProposal, InterviewTurn } from '../src/workflow/interview.ts';

const at = '2026-12-07T00:00:00.000Z';

const turn = (seq: number, projectId = 'alpha'): InterviewTurn => ({
  id: 'turn_' + String(seq).padStart(8, '0'), projectId, stage: 'ideation', seq, role: 'user', text: 'answer ' + seq,
  intent: 'answer', inputMode: 'typed', asks: null, suggestions: [], patches: [], provider: null, promptVersion: null, createdAt: at,
});

const proposal = (version: number, projectId = 'alpha'): InterviewProposal => ({
  id: 'prop_00000001', projectId, version, fromStage: 'pmf', toStage: 'ideation', key: 'market', before: 'A', after: 'B',
  classification: 'user_fact', reason: 'Said in PMF.', sourceTurnId: 'turn_00000001', status: version === 1 ? 'pending' : 'accepted',
  seen: version > 1, actor: 'author', createdAt: at, updatedAt: at,
});

async function conformance(store: StageStore) {
  await store.apply('alpha', { turns: [turn(1), turn(2)] });
  await store.apply('beta', { turns: [turn(1, 'beta')] });
  assert.deepEqual((await store.listTurns('alpha', 10)).map(({ seq }) => seq), [1, 2]);
  assert.deepEqual((await store.listTurns('alpha', 1)).map(({ seq }) => seq), [2], 'a limit keeps the newest turns');
  assert.equal((await store.listTurns('beta', 10)).length, 1, 'projects are isolated');
  await assert.rejects(store.apply('alpha', { turns: [turn(2)] }), /changed/i, 'a turn sequence is written once');

  await store.apply('alpha', { proposals: [proposal(1)] });
  await store.apply('alpha', { proposals: [proposal(2)] });
  await assert.rejects(store.apply('alpha', { proposals: [proposal(2)] }), /changed/i, 'proposal versions are append-only');
  assert.deepEqual((await store.listProposals('alpha')).map(({ version }) => version), [1, 2]);
  assert.deepEqual(await store.listProposals('beta'), []);

  // One batch is atomic: a conflicting proposal rolls back the turn written with it.
  await assert.rejects(store.apply('alpha', { turns: [turn(3)], proposals: [proposal(1)] }));
  assert.equal((await store.listTurns('alpha', 10)).length, 2);
}

test('memory store conforms for interview records', async () => {
  await conformance(new MemoryStageStore());
});

test('SQLite store conforms and keeps interview records across a restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-interview-'));
  try {
    const path = join(directory, 'workflow.sqlite');
    const store = new SqliteStageStore(path);
    await conformance(store);
    await store.close();
    const reopened = new SqliteStageStore(path);
    assert.equal((await reopened.listTurns('alpha', 10)).length, 2);
    assert.equal((await reopened.listProposals('alpha')).length, 2);
    await reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
