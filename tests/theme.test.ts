import assert from 'node:assert/strict';
import test from 'node:test';
import { readThemePreference, resolveTheme, themePreferenceKey, writeThemePreference } from '../src/theme.ts';

function store(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

test('a missing or invalid preference falls back to system', () => {
  assert.equal(readThemePreference(store()), 'system');
  assert.equal(readThemePreference(store({ [themePreferenceKey]: 'sepia' })), 'system');
  assert.equal(readThemePreference(null), 'system');
  assert.equal(readThemePreference(undefined), 'system');
});

test('a stored light or dark choice is remembered exactly', () => {
  assert.equal(readThemePreference(store({ [themePreferenceKey]: 'light' })), 'light');
  assert.equal(readThemePreference(store({ [themePreferenceKey]: 'dark' })), 'dark');
  assert.equal(readThemePreference(store({ [themePreferenceKey]: 'system' })), 'system');
});

test('blocked storage never throws and keeps the safe default', () => {
  const blocked = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  assert.equal(readThemePreference(blocked), 'system');
  assert.doesNotThrow(() => writeThemePreference(blocked, 'dark'));
});

test('writing stores the choice under the versioned key', () => {
  const local = store();
  writeThemePreference(local, 'dark');
  assert.equal(local.values.get(themePreferenceKey), 'dark');
  assert.equal(readThemePreference(local), 'dark');
});

test('system follows the device and an explicit choice wins', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});
