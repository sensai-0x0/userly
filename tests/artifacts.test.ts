import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactLibrary, changedInputs, draftSections, searchArtifacts } from '../src/research/artifacts.ts';
import { draftKey } from '../src/research/workspace-keys.ts';
import type { Workspace } from '../src/research/workspace.ts';

const base: Workspace = {
  schema: 1, revision: '', brief: { decision: 'Simplify checkout', product: 'Storefront' }, journey: 'Checkout',
  snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};
const content = ['# Survey guide', '', '- Product: Storefront', '- Decision: Simplify checkout', '', '## Plan', '', '- Ask about alternatives', '',
  '## Evidence and open decisions', '', '- No approved participant evidence is registered in this workspace.', ''].join('\n');
const version = (state: Workspace, id: string, createdAt: string) =>
  ({ id, key: draftKey(state, 'survey'), kind: 'survey' as const, content, snapshotId: null, createdAt });

test('versions are kept newest first and the latest is current while inputs match', () => {
  const state = { ...base, drafts: [version(base, 'v1', '2026-12-01T00:00:00Z'), version(base, 'v2', '2026-12-02T00:00:00Z')] };
  const survey = artifactLibrary(state).find((artifact) => artifact.kind === 'survey')!;
  assert.deepEqual(survey.versions.map((item) => item.id), ['v2', 'v1']);
  assert.equal(survey.status, 'current');
  assert.deepEqual(survey.changed, []);
  assert.equal(artifactLibrary(state).find((artifact) => artifact.kind === 'pmf')!.status, 'none');
});

test('a stale artifact names exactly the inputs that changed', () => {
  const saved = { ...base, drafts: [version(base, 'v1', '2026-12-01T00:00:00Z')] };
  const edited = { ...saved, brief: { ...saved.brief, decision: 'Remove the cart step' }, linkedPath: 'app/checkout/page.tsx' };
  const survey = artifactLibrary(edited).find((artifact) => artifact.kind === 'survey')!;
  assert.equal(survey.status, 'stale');
  assert.deepEqual(survey.changed, ['Decision', 'Journey file']);
  assert.deepEqual(changedInputs('not json', '[]'), ['Inputs (unreadable record)']);
});

test('draft sections keep the plan apart from the evidence', () => {
  const sections = draftSections(content);
  assert.equal(sections.title, 'Survey guide');
  assert.deepEqual(sections.inputs, ['Product: Storefront', 'Decision: Simplify checkout']);
  assert.deepEqual(sections.plan, ['Ask about alternatives']);
  assert.deepEqual(sections.evidence, ['No approved participant evidence is registered in this workspace.']);
  assert.deepEqual(draftSections('free text\n- one').plan, ['one']);
});

test('search matches titles, purposes and saved content', () => {
  const state = { ...base, drafts: [version(base, 'v1', '2026-12-01T00:00:00Z')] };
  const library = artifactLibrary(state);
  assert.deepEqual(searchArtifacts(library, 'alternatives').map((item) => item.kind), ['survey']);
  assert.deepEqual(searchArtifacts(library, 'wrong').map((item) => item.kind), ['pmf']);
  assert.deepEqual(searchArtifacts(library, 'engineering').map((item) => item.kind), ['issue']);
  assert.equal(searchArtifacts(library, '').length, 6);
});
