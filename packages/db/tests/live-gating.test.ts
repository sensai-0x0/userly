// The live PostgreSQL suite migrates and writes. It must stay opt-in under the package's own runner
// (`bun test`), so a developer's local database is never touched by a default test run.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const packageRoot = new URL('..', import.meta.url).pathname;
// An unroutable endpoint: if the suite were to run, it could not reach any real database.
const unreachableUrl = 'postgres://gate:gate@127.0.0.1:1/gate';

test('the live PostgreSQL suite is skipped unless RUN_PG_TESTS=1', () => {
  const { RUN_PG_TESTS: _optIn, ...inherited } = process.env;
  const env = { ...inherited, DATABASE_URL: unreachableUrl };
  const run = spawnSync('bun', ['test', 'tests/postgres-integration.test.ts'], {
    cwd: packageRoot, env, encoding: 'utf8', timeout: 60_000,
  });
  const output = `${run.stdout}${run.stderr}`;
  assert.equal(run.status, 0, `live suite ran without opt-in:\n${output}`);
  assert.match(output, /\b0 fail\b/);
  assert.doesNotMatch(output, /\b[1-9]\d* pass\b/, 'no live test may pass or run without opt-in');
});
