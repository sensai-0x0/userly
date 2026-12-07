import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { tokenDigest, type Principal } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStore } from '../server/sqlite-store.ts';
import { StageService } from '../server/stage-service.ts';
import { MemoryStageStore } from '../server/stage-store.ts';

const development = { frontendFramework: 'Vite', backendFramework: null, frontendLanguage: 'TypeScript', backendLanguage: null };
const interview = { key: 'create-1', name: 'Checkout', researchGoal: 'Understand abandonment', description: null, development };
const token = (id: string) => 'synthetic-project-token-' + id;
const account = (id: string, projects: Principal['projects'] = '*'): Principal =>
  ({ id, projects, role: 'author', tokenSha256: tokenDigest(token(id)) });

test('owned projects preserve legacy rows and enforce account scope across catalog, runner and Studio', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'userly-catalog-'));
  const path = join(directory, 'workflow.sqlite');
  let store = new SqliteStore(path);
  const owner = account('owner');
  const fixture = await new WorkflowRunner(store).createProject(owner, { id: 'existing', name: 'Existing', mode: 'fixture' });
  assert.equal(fixture.project.revision, 0);
  const stages = new StageService({ store: new MemoryStageStore(), projects: store, provider: null });
  const server = createWorkflowServer(new WorkflowRunner(store), [owner, account('member'), account('outsider'), account('scoped', ['existing'])],
    null, stages, undefined, null, null, {}, null, store.catalog);
  t.after(async () => {
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
    await store.close();
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/v1';
  const request = (path: string, user = 'owner', method = 'GET', body?: unknown) => fetch(origin + path, {
    method, headers: { Authorization: 'Bearer ' + token(user), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  assert.equal((await request('/project-catalog', 'scoped', 'POST', interview)).status, 403);
  const started = await Promise.all([
    request('/project-catalog', 'owner', 'POST', interview), request('/project-catalog', 'owner', 'POST', interview),
  ]);
  assert.deepEqual(started.map((response) => response.status).sort(), [200, 201]);
  const [first, second] = await Promise.all(started.map((response) => response.json()));
  assert.deepEqual(first, second);
  assert.equal(first.ownerId, 'owner');
  assert.equal((await request('/project-catalog', 'owner', 'POST', { ...interview, name: 'Changed' })).status, 409);
  const catalogPath = '/project-catalog/' + first.id;
  const workflowPath = '/projects/' + first.id;
  assert.deepEqual(await (await request('/project-catalog', 'outsider')).json(), { items: [], nextAfter: null });
  for (const target of [catalogPath, workflowPath, workflowPath + '/workspace', workflowPath + '/journal']) {
    assert.equal((await request(target, 'outsider')).status, 403);
  }
  assert.equal((await request(catalogPath + '/members', 'owner', 'PUT', { userId: 'member', active: true })).status, 200);
  assert.equal((await request(workflowPath + '/workspace', 'member')).status, 200);
  assert.equal((await request(catalogPath + '/members', 'member', 'PUT', { userId: 'outsider', active: true })).status, 403);
  assert.equal((await request(catalogPath + '/members', 'owner', 'PUT', { userId: 'member', active: false })).status, 200);
  assert.equal((await request(workflowPath + '/workspace', 'member')).status, 403);

  const profile = await request('/profile', 'owner', 'PUT', { displayName: 'Alex', roleTitle: 'Researcher', development });
  assert.equal((await profile.json()).profile.userId, 'owner');
  assert.equal((await (await request('/profile', 'member')).json()).profile, null);
  const experiment = { key: 'test-1', name: 'Checkout prompts', hypothesis: null };
  const created = await request(catalogPath + '/experiments', 'owner', 'POST', experiment);
  assert.equal(created.status, 201);
  assert.equal((await created.json()).projectId, first.id);
  assert.equal((await request(catalogPath + '/experiments', 'owner', 'POST', experiment)).status, 200);
  assert.equal((await request('/projects/existing', 'scoped')).status, 200);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await store.close();
  store = new SqliteStore(path);
  assert.equal(store.catalog.project(first.id)?.name, 'Checkout');
  assert.equal(store.catalog.profile('owner')?.displayName, 'Alex');
  assert.equal(store.catalog.experiments(first.id).length, 1);
});
