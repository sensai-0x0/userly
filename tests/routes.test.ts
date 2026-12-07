import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRoute, routeTitle } from '../src/routes.ts';

// Every row of the unified capability map in docs/design/userly-unified/README.md §2.
const legacy: [string, string][] = [
  ['', 'home'],
  ['#overview', 'home'],
  ['#project/intake', 'studio/frame'],
  ['#project/repository', 'studio/codebase'],
  ['#project/drafts', 'studio/artifacts'],
  ['#project/drafts/pmf', 'studio/artifacts/pmf'],
  ['#project/graph', 'knowledge/evidence'],
  ['#project/validate', 'knowledge/checks'],
  ['#project/propagate', 'impact/propagate'],
  ['#map', 'knowledge'],
  ['#G01', 'library/G01'],
  ['#g05', 'library/G05'],
  ['#methodology', 'library/methodology'],
  ['#methodology/decisions', 'settings/engine/decisions'],
  ['#methodology/methods', 'library/methodology'],
  ['#plan/contracts/C-01', 'settings/plan/contracts/C-01'],
  ['#plan/files/src%2Fapp.ts', 'settings/plan/files/src%2Fapp.ts'],
  ['#evaluations/G02', 'settings/evaluations/G02'],
  ['#runtime', 'settings/workflow'],
  ['#runtime/history', 'settings/workflow/history'],
  // Interim hashes from the first pass of the shell.
  ['#research', 'knowledge'],
  ['#research/intake', 'studio/frame'],
  ['#research/drafts/survey', 'studio/artifacts/survey'],
  ['#insights', 'knowledge/evidence'],
  ['#insights/checks', 'knowledge/checks'],
  ['#library/plan/gates', 'settings/plan/gates'],
  ['#library/evaluations', 'settings/evaluations'],
  ['#library/methodology/memory', 'settings/engine/memory'],
];

test('every legacy destination resolves to its new home and is flagged for replacement', () => {
  for (const [hash, expected] of legacy) {
    const route = resolveRoute(hash);
    assert.equal(route.hash, expected, hash);
    assert.notEqual(route.area, 'not-found', hash);
    assert.equal(route.legacy, hash !== '', hash);
  }
});

test('canonical hashes are stable: resolving a canonical hash returns itself', () => {
  for (const [, expected] of legacy.slice(0, 20)) {
    const route = resolveRoute('#' + expected);
    assert.equal(route.hash, expected);
    assert.equal(route.legacy, false, expected);
  }
});

test('areas resolve their default view and keep sections', () => {
  assert.deepEqual(resolveRoute('#knowledge'), { area: 'knowledge', view: 'map', hash: 'knowledge', legacy: false });
  assert.deepEqual(resolveRoute('#studio'), { area: 'studio', view: 'workspace', hash: 'studio', legacy: false });
  const stage = resolveRoute('#studio/discovery');
  assert.equal(stage.view, 'stage');
  assert.equal(stage.section, 'discovery');
  assert.equal(stage.hash, 'studio/discovery');
  assert.equal(stage.legacy, false);
  const interview = resolveRoute('#studio/interview/pmf');
  assert.deepEqual([interview.view, interview.section, interview.hash], ['interview', 'pmf', 'studio/interview/pmf']);
  assert.equal(routeTitle(resolveRoute('#studio/interview')), 'Conversation');
  assert.equal(resolveRoute('#library/G03').view, 'guide');
  assert.equal(resolveRoute('#settings').view, 'index');
  assert.equal(resolveRoute('#settings/integrations').view, 'integrations');
});

test('unknown destinations are reported instead of silently falling back', () => {
  for (const hash of ['#unknown', '#knowledge/nope', '#library/G09', '#library/guide', '#project/nope', '#studio/stage', '#studio/nope']) {
    assert.equal(resolveRoute(hash).area, 'not-found', hash);
  }
});

test('titles name the view, or the area when the view is the area', () => {
  assert.equal(routeTitle(resolveRoute('#home')), 'Home');
  assert.equal(routeTitle(resolveRoute('#project/validate')), 'Evidence checks');
  assert.equal(routeTitle(resolveRoute('#G02')), 'Research phase guide');
  assert.equal(routeTitle(resolveRoute('#nowhere')), 'Page not found');
  assert.equal(routeTitle(resolveRoute('#studio')), 'Studio');
  assert.equal(routeTitle(resolveRoute('#map')), 'Intelligence map');
});
