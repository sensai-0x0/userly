// v1.1 FE-05: outcome presentation states uncertainty, never claims cause, and feeds research.
import assert from 'node:assert/strict';
import test from 'node:test';
import { measurementFrom, nextIteration, outcomeHeadline, targetText, uncertainty } from '../src/research/impact-outcome-view.ts';
import type { OutcomesView } from '../src/workflow/outcomes.ts';

const target = { metric: 'Completion', measure: 'Fixture count', baseline: null, threshold: 1, direction: 'at_least' as const, sourceArtifactId: 'artifact-4' };
const measurement = {
  id: 'm-1', projectId: 'p', key: 'k1', metric: 'Completion', value: 1, period: { from: '2026-01-01T00:00:00.000Z', to: '2026-01-02T00:00:00.000Z' },
  source: 'manual' as const, attribution: 'association' as const, comparisonRef: null, limitations: ['Small sample'], actor: 'a', recordedAt: '2026-01-03T00:00:00.000Z',
};
const view = (status: OutcomesView['status'], measurements = [measurement]): OutcomesView => ({
  contractVersion: 'outcome-1', projectId: 'p', target, measurements, status, claim: 'Measured values show association with the change, not cause.', integration: 'DISCONNECTED',
});

test('the target and headline are stated as recorded, including a missing baseline', () => {
  assert.equal(targetText(target), 'Completion: at least 1 (Fixture count). Baseline: not recorded.');
  assert.equal(outcomeHeadline(view('NOT_MET')), 'The latest value misses the target.');
  assert.equal(outcomeHeadline(view('NO_TARGET', [])), 'No reviewed experiment sets a target yet.');
});

test('uncertainty names manual entry, a single point and each recorded limitation', () => {
  const limits = uncertainty(view('MET'));
  assert.ok(limits.some((line) => /No analytics source/.test(line)));
  assert.ok(limits.includes('One measurement is not a trend.'));
  assert.ok(limits.includes('Small sample'));
  assert.deepEqual(uncertainty(view('NO_MEASUREMENTS', [])), []);
});

test('a missed target leads back into research; a met one does not claim cause', () => {
  assert.equal(nextIteration(view('NOT_MET'))?.href, '#impact/propagate');
  assert.match(nextIteration(view('MET'))!.text, /association is not cause/);
  assert.equal(nextIteration(view('NO_MEASUREMENTS', [])), null);
});

test('the measurement form validates against outcome-1 before anything is sent', () => {
  const good = measurementFrom({ metric: 'Completion', value: '0.8', from: '2026-01-01', to: '2026-01-08', limitations: 'Fixture only' }, 'key-1');
  assert.ok('input' in good && good.input.period.to === '2026-01-08T00:00:00.000Z' && good.input.source === 'manual');
  const bad = measurementFrom({ metric: ' ', value: '', from: '2026-01-08', to: '2026-01-01', limitations: '' }, 'key-2');
  assert.ok('problems' in bad);
  assert.deepEqual([...bad.problems].sort(), [
    'Enter the measured value as a number.', 'Give a period that ends after it starts.', 'Name the metric.', 'Say at least one limitation of this measurement.',
  ]);
});
