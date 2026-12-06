import { afterAll, beforeAll, expect, test } from 'bun:test';
import { compareContracts, loadSpec } from '../../scripts/check-contract.ts';
import { createHarness, type Harness } from '../helpers.ts';

let h: Harness;
let runtime: Record<string, any>;

beforeAll(async () => {
  h = await createHarness();
  runtime = (await (await h.request('GET', '/openapi.json')).json()) as Record<string, any>;
});
afterAll(() => h.close());

test('runtime OpenAPI document conforms to external_openapi.yaml', () => {
  expect(compareContracts(loadSpec(), runtime)).toEqual([]);
});

test('the checker detects drift', () => {
  const spec = structuredClone(loadSpec());
  spec.components.schemas.Job.required.push('finished_at');
  spec.paths['/v1/projects'].post.operationId = 'renamed';
  spec.paths['/v1/extra'] = { get: { operationId: 'extra', responses: { '200': {} } } };
  const problems = compareContracts(spec, runtime);
  expect(problems).toContain('schema Job: required differs');
  expect(problems).toContain('POST /v1/projects: operationId create_project != renamed');
  expect(problems).toContain('GET /v1/extra: missing at runtime');
});
