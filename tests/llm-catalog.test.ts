import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chmodSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { tokenDigest } from '../server/auth.ts';
import { createWorkflowServer } from '../server/http.ts';
import { createLlmCatalog } from '../server/llm-catalog.ts';
import { WorkflowRunner } from '../server/runner.ts';
import { MemoryStore } from '../server/store.ts';

test('the workflow catalog fetches only the selected provider for authenticated callers', async (t) => {
  const calls: string[] = [];
  const catalog = createLlmCatalog({ OPENAI_API_KEY: 'fixture-openai-key' }, async (input, options) => {
    calls.push(String(input));
    assert.equal(options?.redirect, 'error');
    const headers = new Headers(options?.headers);
    if (String(input).includes('127.0.0.1')) {
      assert.equal(headers.has('Authorization'), false);
      return Response.json({ models: [
        { name: 'fixture-local:1b' },
        { name: 'fixture-cloud:cloud', remote_host: 'https://ollama.com', remote_model: 'fixture-cloud' },
      ] });
    }
    assert.equal(headers.get('Authorization'), 'Bearer fixture-openai-key');
    return Response.json({ data: [{ id: 'fixture-openai-new' }, { id: 'fixture-openai-new' }] });
  });
  const token = 'fixture-catalog-credential';
  const server = createWorkflowServer(new WorkflowRunner(new MemoryStore()), [
    { id: 'fixture-author', role: 'author', projects: ['fixture'], tokenSha256: tokenDigest(token) },
  ], null, null, catalog);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const path = `http://127.0.0.1:${address.port}/api/v1/llm/providers`;
  const request = (suffix: string) => fetch(path + suffix, { headers: { Authorization: 'Bearer ' + token } });

  assert.equal((await fetch(path + '/openai/models')).status, 401);
  assert.equal((await request('/unknown/models')).status, 404);
  const providers = await request('');
  assert.equal(providers.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await providers.json(), [
    { id: 'ollama', label: 'Ollama (Local)' }, { id: 'anthropic', label: 'Anthropic' },
    { id: 'openai', label: 'OpenAI' }, { id: 'xai', label: 'xAI' },
  ]);
  assert.deepEqual(calls, []);

  const localModels = await request('/ollama/models');
  assert.deepEqual(await localModels.json(), {
    provider: 'ollama', source: 'live', models: [{ id: 'fixture-local:1b', label: 'fixture-local:1b' }],
  });
  const openAiModels = await request('/openai/models');
  assert.deepEqual(await openAiModels.json(), {
    provider: 'openai', source: 'live', models: [{ id: 'fixture-openai-new', label: 'fixture-openai-new' }],
  });
  assert.deepEqual(calls, ['http://127.0.0.1:11434/api/tags', 'https://api.openai.com/v1/models']);
});

test('Anthropic uses the last ID as a cursor and xAI reads the language models list', async () => {
  const urls: string[] = [];
  const catalog = createLlmCatalog({ ANTHROPIC_API_KEY: 'fixture-anthropic-key', XAI_API_KEY: 'fixture-xai-key' }, async (input, options) => {
    const url = new URL(String(input));
    urls.push(url.href);
    const headers = new Headers(options?.headers);
    if (url.hostname === 'api.x.ai') {
      assert.equal(headers.get('Authorization'), 'Bearer fixture-xai-key');
      return Response.json({ models: [{ id: 'fixture-xai-new' }] });
    }
    assert.equal(headers.get('Authorization'), 'Bearer fixture-anthropic-key');
    assert.equal(headers.get('anthropic-version'), '2026-10-21');
    if (url.searchParams.has('after_id')) {
      return Response.json({ data: [{ id: 'fixture-second', display_name: 'Second' }], has_more: false, last_id: 'fixture-second' });
    }
    return Response.json({ data: [{ id: 'fixture-first', display_name: 'First' }], has_more: true, last_id: 'fixture-first' });
  });
  assert.deepEqual(await catalog.models('anthropic'), {
    provider: 'anthropic', source: 'live', models: [
      { id: 'fixture-first', label: 'First' }, { id: 'fixture-second', label: 'Second' },
    ],
  });
  assert.deepEqual(await catalog.models('xai'), {
    provider: 'xai', source: 'live', models: [{ id: 'fixture-xai-new', label: 'fixture-xai-new' }],
  });
  assert.deepEqual(urls, [
    'https://api.anthropic.com/v1/models?limit=1000',
    'https://api.anthropic.com/v1/models?limit=1000&after_id=fixture-first',
    'https://api.x.ai/v1/language-models',
  ]);
});

test('reference catalogs cover missing keys and failures, and successful empty results stay empty', async () => {
  let calls = 0;
  const catalog = createLlmCatalog({ XAI_API_KEY: 'fixture-secret' }, async (input) => {
    calls++;
    if (String(input).includes('127.0.0.1')) return Response.json({ models: [] });
    return new Response('fixture-secret', { status: 403 });
  });
  const openai = await catalog.models('openai');
  assert.equal(openai.source, 'reference');
  assert.match(openai.notice ?? '', /OPENAI_API_KEY/);
  assert.ok(openai.models.length > 0);
  assert.equal(calls, 0);
  assert.deepEqual(await catalog.models('ollama'), { provider: 'ollama', source: 'live', models: [] });
  const xai = await catalog.models('xai');
  assert.equal(xai.source, 'reference');
  assert.ok(xai.models.length > 0);
  assert.doesNotMatch(JSON.stringify(xai), /fixture-secret/);
  assert.equal(calls, 2);
});

test('the catalog reads and rotates private key files without falling back to an injected key', {
  skip: process.getuid === undefined,
}, async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'userly-catalog-keys-'));
  const inside = mkdtempSync(fileURLToPath(new URL('../node_modules/.catalog-keys-', import.meta.url)));
  t.after(() => {
    rmSync(directory, { recursive: true, force: true });
    rmSync(inside, { recursive: true, force: true });
  });
  const file = join(directory, 'provider-key');
  const keys: (string | null)[] = [];
  const env = { OPENAI_API_KEY_FILE: file, OPENAI_API_KEY: 'fixture-injected-key' };
  const catalog = createLlmCatalog(env, async (_input, options) => {
    keys.push(new Headers(options?.headers).get('Authorization'));
    return Response.json({ data: [{ id: 'fixture-model' }] });
  });

  writeFileSync(file, 'fixture-file-key\n', { mode: 0o600 });
  assert.equal((await catalog.models('openai')).source, 'live');
  const replacement = join(directory, 'replacement');
  writeFileSync(replacement, 'fixture-rotated-key', { mode: 0o600 });
  renameSync(replacement, file);
  assert.equal((await catalog.models('openai')).source, 'live');

  chmodSync(file, 0o644);
  const rejected = await catalog.models('openai');
  assert.equal(rejected.source, 'reference');
  assert.match(rejected.notice ?? '', /OPENAI_API_KEY_FILE/);
  assert.doesNotMatch(JSON.stringify(rejected), /fixture-rotated-key|provider-key/);

  chmodSync(file, 0o600);
  const symlink = join(directory, 'provider-key-link');
  symlinkSync(file, symlink);
  env.OPENAI_API_KEY_FILE = symlink;
  assert.equal((await catalog.models('openai')).source, 'reference');

  env.OPENAI_API_KEY_FILE = join(inside, 'provider-key');
  writeFileSync(env.OPENAI_API_KEY_FILE, 'fixture-worktree-key', { mode: 0o600 });
  assert.equal((await catalog.models('openai')).source, 'reference');
  assert.deepEqual(keys, ['Bearer fixture-file-key', 'Bearer fixture-rotated-key']);
});

test('a model list cannot echo a provider key into a browser response', async () => {
  const key = 'fixture-reflected-key';
  const catalog = createLlmCatalog({ XAI_API_KEY: key }, async () => Response.json({ models: [{ id: key }] }));
  const result = await catalog.models('xai');
  assert.equal(result.source, 'reference');
  assert.doesNotMatch(JSON.stringify(result), new RegExp(key));
});
