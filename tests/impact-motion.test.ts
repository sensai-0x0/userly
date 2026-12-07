// v1.1 FE-06: motion marks validated changes only, and View Transitions are optional.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { changedSteps, withViewTransition } from '../src/research/impact-motion.ts';
import { impactTrace, type ImpactTrace } from '../src/workflow/impact.ts';

const fixture = (name: string): ImpactTrace =>
  impactTrace.parse(JSON.parse(readFileSync('src/workflow/fixtures/impact/' + name + '.json', 'utf8')).trace);

test('nothing animates on first load, for an unchanged trace or for another project', () => {
  const trace = fixture('decision-reviewed');
  assert.equal(changedSteps(null, trace).size, 0);
  assert.equal(changedSteps(trace, trace).size, 0);
  assert.equal(changedSteps({ ...trace, projectId: 'another-project' }, fixture('delivered')).size, 0);
});

test('only steps whose recorded state or artifacts changed are marked', () => {
  const changed = changedSteps(fixture('decision-reviewed'), fixture('delivered'));
  assert.ok(changed.has('delivery') && changed.has('outcome') && changed.has('engineering_change'));
  assert.ok(!changed.has('intent'), 'an untouched step stays still');
});

test('View Transitions are used only when supported and motion is allowed', () => {
  const calls: string[] = [];
  const document = { startViewTransition: (update: () => void) => { calls.push('transition'); update(); } };
  withViewTransition(() => calls.push('update'), { document, reducedMotion: false });
  withViewTransition(() => calls.push('update'), { document, reducedMotion: true });
  withViewTransition(() => calls.push('update'), {});
  assert.deepEqual(calls, ['transition', 'update', 'update', 'update']);
});
