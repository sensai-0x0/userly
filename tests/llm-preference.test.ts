// The browser stores only the model choice, scoped to the authenticated principal.
// Server defaults stay server-side, and stale catalogue entries fall back safely.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readLlmCatalog } from '../server/llm-catalog.ts';
import { publicLlmCatalog } from '../src/llm/catalog.ts';
import {
  choiceLabel, principalKey, readModelChoice, requestModel, storageKey, writeModelChoice,
} from '../src/llm/preference.ts';

const catalog = publicLlmCatalog(readLlmCatalog());
const sonnet = { provider: 'anthropic', model: 'claude-sonnet-5-5' };

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

test('absent and malformed preferences mean the server default', () => {
  const storage = memoryStorage();
  assert.equal(readModelChoice(storage, catalog, 'alice'), 'default');
  storage.setItem(storageKey('alice'), '{not json');
  assert.equal(readModelChoice(storage, catalog, 'alice'), 'default');
  storage.setItem(storageKey('alice'), JSON.stringify({ v: 99, provider: null, model: null }));
  assert.equal(readModelChoice(storage, catalog, 'alice'), 'default');
  storage.setItem(storageKey('alice'), JSON.stringify({ v: 1, provider: 'anthropic', model: 'removed-model' }));
  assert.equal(readModelChoice(storage, catalog, 'alice'), 'default');
  storage.setItem(storageKey('alice'), JSON.stringify({ v: 1, provider: 'openai', model: 'claude-sonnet-5-5' }));
  assert.equal(readModelChoice(storage, catalog, 'alice'), 'default', 'a provider/model mismatch is stale');
});

test('the three choice states round-trip and stay separate per principal', () => {
  const storage = memoryStorage();
  writeModelChoice(storage, catalog, 'alice', sonnet);
  writeModelChoice(storage, catalog, 'bob', 'deterministic');
  assert.equal(storage.values.size, 2);
  assert.deepEqual(readModelChoice(storage, catalog, 'alice'), sonnet);
  assert.equal(readModelChoice(storage, catalog, 'bob'), 'deterministic');
  assert.equal(readModelChoice(storage, catalog, 'carol'), 'default');
  assert.equal(storageKey('alice'), 'userly:model-choice:v1:alice');
  assert.equal(storageKey(null), 'userly:model-choice:v1:local');
  assert.equal(principalKey('  '), 'local');

  writeModelChoice(storage, catalog, 'alice', 'deterministic');
  assert.deepEqual(JSON.parse(storage.getItem(storageKey('alice'))!), { v: 1, provider: null, model: null });
  writeModelChoice(storage, catalog, 'alice', 'default');
  assert.equal(storage.getItem(storageKey('alice')), null);
});

test('command payloads distinguish omitted, deterministic and exact choices', () => {
  assert.equal(requestModel('default'), undefined);
  assert.equal(requestModel('deterministic'), null);
  assert.deepEqual(requestModel(sonnet), sonnet);
  assert.equal(choiceLabel(catalog, 'default'), 'Server default');
  assert.equal(choiceLabel(catalog, 'deterministic'), 'Deterministic templates');
  assert.equal(choiceLabel(catalog, sonnet), 'Anthropic · Claude Sonnet 5.5');
  assert.throws(() => writeModelChoice(memoryStorage(), catalog, 'alice', { provider: 'anthropic', model: 'missing' }), /not in the catalogue/);
});
