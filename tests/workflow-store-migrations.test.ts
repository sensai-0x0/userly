// v1.1 backend phase 2: versioned, forward-only workflow migrations and project isolation.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import type { Principal } from '../server/auth.ts';
import { createProject } from '../server/gate.ts';
import { buildScenarios, fixtureClock } from '../server/impact-fixtures.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { SqliteStageStore } from '../server/stage-sqlite-store.ts';
import { SqliteStore, workflowMigrations } from '../server/sqlite-store.ts';
import { deriveTrace } from '../src/workflow/impact-derive.ts';

/** The exact schema v1.0 created, before workflow tables were versioned. */
const v1Schema = `
  CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS journal (
    project_id TEXT NOT NULL REFERENCES projects(id), revision INTEGER NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (project_id, revision), UNIQUE (project_id, key));
  CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, actor TEXT NOT NULL, phase TEXT NOT NULL,
    action TEXT NOT NULL, status TEXT NOT NULL, code TEXT NOT NULL, at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS audit_project ON audit(project_id, id);
`;

function temporaryDatabase(t: test.TestContext): string {
  const directory = mkdtempSync(join(tmpdir(), 'userly-migrations-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'workflow.sqlite');
}

const versionOf = (path: string, component: string) => {
  const db = new DatabaseSync(path);
  try {
    return (db.prepare('SELECT version FROM schema_version WHERE component = ?').get(component) as { version: number } | undefined)?.version;
  } finally {
    db.close();
  }
};

test('a fresh workflow database records its schema version and reopens idempotently', async (t) => {
  const path = temporaryDatabase(t);
  await new SqliteStore(path).close();
  assert.equal(versionOf(path, 'workflow'), workflowMigrations.length);
  await new SqliteStore(path).close();
  assert.equal(versionOf(path, 'workflow'), workflowMigrations.length);
});

test('a v1.0 database without schema_version is adopted and its rows load unchanged', async (t) => {
  const path = temporaryDatabase(t);
  const project = createProject({ id: 'legacy-project', name: 'Legacy study', mode: 'fixture' });
  const body = JSON.stringify(project);
  const legacy = new DatabaseSync(path);
  legacy.exec(v1Schema);
  legacy.prepare('INSERT INTO projects (id, revision, body) VALUES (?, ?, ?)').run(project.id, project.revision, body);
  legacy.close();

  const store = new SqliteStore(path);
  t.after(() => store.close());
  assert.deepEqual(await store.findProject(project.id), project);
  assert.equal(versionOf(path, 'workflow'), workflowMigrations.length);
  const raw = new DatabaseSync(path);
  assert.equal((raw.prepare('SELECT body FROM projects WHERE id = ?').get(project.id) as { body: string }).body, body);
  raw.close();
});

test('a database written by a newer Userly version is refused', (t) => {
  const path = temporaryDatabase(t);
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
  db.prepare("INSERT INTO schema_version (component, version) VALUES ('workflow', 99)").run();
  db.close();
  assert.throws(() => new SqliteStore(path), /newer Userly version/);
});

test('workflow and documentation components are versioned independently in one file', async (t) => {
  const path = temporaryDatabase(t);
  const workflow = new SqliteStore(path);
  const documents = new SqliteStageStore(path);
  await workflow.close();
  await documents.close();
  assert.equal(versionOf(path, 'workflow'), workflowMigrations.length);
  assert.ok((versionOf(path, 'documents') ?? 0) >= 1);
});

test('a principal scoped to one project cannot read another project or its trace inputs', async () => {
  const store = new SqliteStore(':memory:');
  const runner = new WorkflowRunner(store, () => fixtureClock);
  const owner: Principal = { id: 'owner', role: 'author', projects: ['project-a'], tokenSha256: 'c'.repeat(64) };
  const other: Principal = { id: 'other', role: 'author', projects: ['project-b'], tokenSha256: 'd'.repeat(64) };
  await runner.createProject(owner, { id: 'project-a', name: 'A', mode: 'fixture' });
  await runner.createProject(other, { id: 'project-b', name: 'B', mode: 'fixture' });
  await assert.rejects(runner.getProject(other, 'project-a'), { code: 'SCOPE_DENIED' });
  await assert.rejects(runner.journal(other, 'project-a'), { code: 'SCOPE_DENIED' });
  await assert.rejects(runner.findings(other, 'project-a'), { code: 'SCOPE_DENIED' });
  await store.close();
});

test('an artifact input that exists only in another project never resolves', async () => {
  const scenarios = await buildScenarios();
  const project = scenarios.find(({ name }) => name === 'decision-reviewed')!.project;
  const foreign = 'artifact-from-another-project';
  const tampered = {
    ...project,
    artifacts: project.artifacts.map((item) => (item.kind === 'survey_readout' ? { ...item, inputs: [...item.inputs, foreign] } : item)),
  };
  const evidence = deriveTrace(tampered, { now: fixtureClock, role: 'author' }).nodes.find(({ step }) => step === 'evidence')!;
  assert.equal(evidence.artifacts.find(({ kind }) => kind === 'survey_readout')?.freshness, 'STALE');
  assert.notEqual(evidence.evidenceSupport, 'SUPPORTED');
});
