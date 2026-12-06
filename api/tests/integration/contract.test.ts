import { expect, test } from 'bun:test';
import { compareContracts, loadSpec } from '../../scripts/check-contract.ts';
import { createHarness } from '../helpers.ts';

test('runtime OpenAPI document conforms to external_openapi.yaml', async () => {
  const runtime = await (await createHarness().request('GET', '/openapi.json')).json();
  expect(compareContracts(loadSpec(), runtime as Record<string, unknown>)).toEqual([]);
});

test('the checker detects drift', async () => {
  const runtime = (await (await createHarness().request('GET', '/openapi.json')).json()) as Record<string, any>;
  const spec = structuredClone(loadSpec());
  spec.components.schemas.Job.required.push('finished_at');
  spec.paths['/v1/projects'].post.operationId = 'renamed';
  spec.paths['/v1/extra'] = { get: { operationId: 'extra', responses: { '200': {} } } };
  const problems = compareContracts(spec, runtime);
  expect(problems).toContain('schema Job: required differs');
  expect(problems).toContain('POST /v1/projects: operationId create_project != renamed');
  expect(problems).toContain('GET /v1/extra: missing at runtime');
});
