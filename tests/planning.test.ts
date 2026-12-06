import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '../.archive/active-plan/spec/manifest.json' with { type: 'json' };
import { getSpecifications, phaseFromHash, phases } from '../src/planning.ts';

test('phase links select the right gate and unknown links fall back to G01', () => {
  assert.equal(phaseFromHash('').id, 'G01');
  assert.equal(phaseFromHash('#unknown').id, 'G01');
  assert.equal(phaseFromHash('#g03').name, 'PMF exploration');
  assert.equal(phaseFromHash('#G05').scope, 'Post-POC');
  assert.equal(phases.filter((phase) => phase.scope === 'POC').length, 4);
});

test('each phase shows its own workflow specification and excludes other phases', () => {
  for (const [index, phase] of phases.entries()) {
    const ids = getSpecifications(manifest.entries, phase).map((specification) => specification.id);
    assert.ok(ids.includes(`PHASE${index + 1}`));
    const otherPhases = phases.filter((item) => item !== phase);
    for (const otherPhase of otherPhases) {
      const otherIds = getSpecifications(manifest.entries, otherPhase).map((specification) => specification.id);
      assert.ok(otherIds.every((id) => !ids.includes(id)));
    }
  }
});

test('specification search combines case-insensitive terms across fields', () => {
  const phase = phaseFromHash('#G01');
  assert.deepEqual(getSpecifications(manifest.entries, phase, '  graph_view   cytoscape ').map(({ id }) => id), ['GRAPH_VIEW']);
  assert.ok(getSpecifications(manifest.entries, phase, 'UI_PACKAGES').some(({ id }) => id === 'GRAPH_VIEW'));
  assert.deepEqual(getSpecifications(manifest.entries, phase, 'GRAPH_VIEW no-such-contract'), []);
});
