import assert from 'node:assert/strict';
import test from 'node:test';
import { areaTabs, primaryAreas, searchEntries, searchMatches, supportAreas } from '../src/navigation.ts';
import { projectProgress } from '../src/research/progress.ts';
import { resolveRoute } from '../src/routes.ts';
import type { Workspace } from '../src/research/workspace.ts';

const empty: Workspace = {
  schema: 1, revision: '', brief: {}, journey: '', snapshots: [], activeSnapshotId: null, linkedPath: '', drafts: [],
};

test('the shell offers four work areas and two support areas, all resolvable', () => {
  assert.deepEqual(primaryAreas.map((item) => item.label), ['Home', 'Studio', 'Knowledge', 'Product impact']);
  assert.deepEqual(supportAreas.map((item) => item.label), ['Library', 'Settings']);
  for (const item of [...primaryAreas, ...supportAreas]) assert.equal(resolveRoute(item.href).area, item.area);
  for (const href of ['#settings/plan', '#settings/evaluations']) assert.equal(resolveRoute(href).area, 'settings', 'developer reference sits under Settings');
});

test('area tabs reveal project tools progressively and name what is hidden', () => {
  const fresh = areaTabs('studio', ['intake', 'repository']);
  assert.deepEqual(fresh.visible.map((tab) => tab.view), ['workspace', 'interview', 'frame', 'codebase'], 'the conversation never needs a framed study');
  assert.deepEqual(fresh.hidden.map((tab) => tab.label), ['Research drafts']);
  const knowledge = areaTabs('knowledge', ['intake', 'repository']);
  assert.deepEqual(knowledge.visible.map((tab) => tab.view), ['map', 'checks', 'activities'], 'checks and activities never need a project');
  const framed = areaTabs('studio', ['intake', 'repository', 'graph', 'drafts', 'propagate']);
  assert.equal(framed.hidden.length, 0);
  assert.deepEqual(areaTabs('home', []).visible, []);
});

test('every tab destination resolves to its own area and view', () => {
  for (const area of ['studio', 'knowledge', 'impact'] as const) {
    for (const tab of areaTabs(area, ['intake', 'repository', 'graph', 'drafts', 'validate', 'propagate']).visible) {
      const route = resolveRoute(tab.href);
      assert.equal(route.area, area, tab.href);
      assert.equal(route.view, tab.view, tab.href);
    }
  }
});

test('unified search covers pages, steps, drafts, studio stages and guides without duplicates', () => {
  const state = { ...empty, brief: { decision: 'Simplify checkout' }, journey: 'Checkout' };
  const entries = searchEntries({
    progress: projectProgress(state),
    drafts: [{ kind: 'survey', title: 'Survey guide' }],
    studioStages: [{ id: 'ideation', label: 'Ideation documentation' }],
    phases: [{ id: 'G01', name: 'Current state & intent' }],
  });
  const kinds = new Set(entries.map((entry) => entry.kind));
  assert.deepEqual([...kinds].sort(), ['Draft', 'Page', 'Phase guide', 'Step', 'Studio stage']);
  const keys = entries.map((entry) => entry.href + '|' + entry.label);
  assert.equal(new Set(keys).size, keys.length);
  for (const entry of entries) assert.notEqual(resolveRoute(entry.href).area, 'not-found', entry.href);

  assert.deepEqual(searchMatches(entries, 'evidence checks').map((entry) => entry.href), ['#knowledge/checks']);
  assert.ok(searchMatches(entries, 'survey').some((entry) => entry.kind === 'Draft'));
  assert.ok(searchMatches(entries, '').every((entry) => entry.kind === 'Page'));
  assert.deepEqual(searchMatches(entries, 'zzz-nothing'), []);
});
