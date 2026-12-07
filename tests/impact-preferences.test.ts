// v1.1 FE-07: the saved view is a local display preference that fails safe.
import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultPreferences, readPreferences, writePreferences } from '../src/research/impact-preferences.ts';

const memory = () => {
  const values = new Map<string, string>();
  return { values, getItem: (name: string) => values.get(name) ?? null, setItem: (name: string, value: string) => { values.set(name, value); } };
};

test('a saved preference round-trips and stores nothing but the display choice', () => {
  const storage = memory();
  writePreferences({ openAllSteps: true }, storage);
  assert.deepEqual(readPreferences(storage), { openAllSteps: true });
  assert.deepEqual([...storage.values.values()], ['{"openAllSteps":true}']);
});

test('missing, malformed or unavailable storage falls back to the default view', () => {
  assert.deepEqual(readPreferences(undefined), defaultPreferences);
  const broken = memory();
  broken.values.set('userly.impact.view.v1', '{not json');
  assert.deepEqual(readPreferences(broken), defaultPreferences);
  broken.values.set('userly.impact.view.v1', '{"openAllSteps":"yes"}');
  assert.deepEqual(readPreferences(broken), defaultPreferences);
  const refusing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } };
  assert.deepEqual(readPreferences(refusing), defaultPreferences);
  assert.deepEqual(writePreferences({ openAllSteps: true }, refusing), { openAllSteps: true }, 'the view still changes for this visit');
});
