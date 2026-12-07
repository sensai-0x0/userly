import assert from 'node:assert/strict';
import test from 'node:test';
import { readSidebarOpen, sidebarPreferenceKey, writeSidebarOpen } from '../src/research/sidebar.ts';

function memory(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    values,
  };
}

test('the sidebar opens on a wide screen and stays closed on a narrow one', () => {
  assert.equal(readSidebarOpen(memory(), false), true);
  assert.equal(readSidebarOpen(memory(), true), false);
});

test('a remembered choice governs wide screens; a phone never starts with the drawer open', () => {
  assert.equal(readSidebarOpen(memory({ [sidebarPreferenceKey]: 'collapsed' }), false), false);
  assert.equal(readSidebarOpen(memory({ [sidebarPreferenceKey]: 'open' }), false), true);
  assert.equal(readSidebarOpen(memory({ [sidebarPreferenceKey]: 'open' }), true), false);
  assert.equal(readSidebarOpen(memory({ [sidebarPreferenceKey]: 'collapsed' }), true), false);
  assert.equal(readSidebarOpen(memory({ [sidebarPreferenceKey]: 'nonsense' }), false), true);
});

test('the choice is stored and blocked storage is tolerated', () => {
  const store = memory();
  writeSidebarOpen(store, false);
  assert.equal(store.values.get(sidebarPreferenceKey), 'collapsed');
  writeSidebarOpen(store, true);
  assert.equal(store.values.get(sidebarPreferenceKey), 'open');

  const blocked = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(readSidebarOpen(blocked, false), true);
  assert.doesNotThrow(() => writeSidebarOpen(blocked, false));
  assert.doesNotThrow(() => writeSidebarOpen(null, false));
  assert.equal(readSidebarOpen(null, true), false);
});
