// Contract conformance: compares the runtime-generated OpenAPI document with
// openapi/external_openapi.yaml. Checks every path/method, operationId, success status, required
// parameters, request body properties and required sets, and component schema shapes.
// Usage: bun scripts/check-contract.ts   (exit code 1 on drift)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

type Json = Record<string, any>;

const SPEC_PATH = fileURLToPath(new URL('../openapi/external_openapi.yaml', import.meta.url));
const MIRROR_PATH = new URL('../../external_openapi.yaml', import.meta.url);

/** Documented, intentional differences between the specification and runtime behaviour. */
export const ALLOWED_DEVIATIONS: Readonly<Record<string, string>> = {
  'POST /v1/webhooks/{provider} header idempotency-key':
    'Providers send their own delivery ids (webhook-id, eventId, Idempotency-Key on Attio); the header is honoured when present but cannot be required of upstream senders.',
};

const resolve = (doc: Json, schema: Json | undefined): Json | undefined =>
  schema?.$ref ? doc.components.schemas[schema.$ref.split('/').pop()] : schema;

const props = (doc: Json, schema: Json | undefined) => Object.keys(resolve(doc, schema)?.properties ?? {}).sort();
const required = (doc: Json, schema: Json | undefined) => [...(resolve(doc, schema)?.required ?? [])].sort();
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, i) => value === b[i]);

export function compareContracts(spec: Json, runtime: Json): string[] {
  const problems: string[] = [];
  for (const [path, methods] of Object.entries<Json>(spec.paths)) {
    for (const [method, operation] of Object.entries<Json>(methods)) {
      const label = `${method.toUpperCase()} ${path}`;
      const actual = runtime.paths?.[path]?.[method];
      if (!actual) {
        problems.push(`${label}: missing at runtime`);
        continue;
      }
      if (actual.operationId !== operation.operationId) {
        problems.push(`${label}: operationId ${actual.operationId} != ${operation.operationId}`);
      }
      const success = Object.keys(operation.responses).filter((code) => code.startsWith('2'));
      for (const code of success) if (!actual.responses?.[code]) problems.push(`${label}: missing ${code} response`);

      for (const param of operation.parameters ?? []) {
        const name = String(param.name).toLowerCase();
        const match = (actual.parameters ?? []).find((p: Json) => String(p.name).toLowerCase() === name && p.in === param.in);
        const key = `${label} ${param.in} ${name}`;
        if (!match && !ALLOWED_DEVIATIONS[key]) problems.push(`${key}: missing parameter`);
        if (match && param.required && !match.required) problems.push(`${key}: should be required`);
      }

      const expectedBody = operation.requestBody?.content?.['application/json']?.schema;
      const actualBody = actual.requestBody?.content?.['application/json']?.schema;
      if (expectedBody && expectedBody.additionalProperties !== true) {
        if (!actualBody) problems.push(`${label}: missing request body`);
        else {
          if (!same(props(spec, expectedBody), props(runtime, actualBody))) {
            problems.push(`${label}: body properties ${props(runtime, actualBody)} != ${props(spec, expectedBody)}`);
          }
          if (!same(required(spec, expectedBody), required(runtime, actualBody))) {
            problems.push(`${label}: body required ${required(runtime, actualBody)} != ${required(spec, expectedBody)}`);
          }
        }
      }
    }
  }
  for (const [name, schema] of Object.entries<Json>(spec.components.schemas)) {
    const actual = runtime.components?.schemas?.[name];
    if (!actual) {
      problems.push(`schema ${name}: missing`);
      continue;
    }
    if (schema.enum) {
      if (!same([...schema.enum].sort(), [...(actual.enum ?? [])].sort())) problems.push(`schema ${name}: enum differs`);
      continue;
    }
    if (!same(props(spec, schema), props(runtime, actual))) problems.push(`schema ${name}: properties differ`);
    if (!same(required(spec, schema), required(runtime, actual))) problems.push(`schema ${name}: required differs`);
  }
  return problems;
}

export function loadSpec(): Json {
  return parse(readFileSync(SPEC_PATH, 'utf8')) as Json;
}

if (import.meta.main) {
  if (process.argv.includes('--sync')) {
    writeFileSync(MIRROR_PATH, readFileSync(SPEC_PATH));
  }
  if (!readFileSync(MIRROR_PATH).equals(readFileSync(SPEC_PATH))) {
    process.stderr.write('Root OpenAPI mirror drift. Run bun run contract:check --sync in api/.\n');
    process.exit(1);
  }
  const { createHarness } = await import('../tests/helpers.ts');
  const harness = await createHarness();
  const runtime = (await (await harness.request('GET', '/openapi.json')).json()) as Json;
  await harness.close();
  const problems = compareContracts(loadSpec(), runtime);
  if (problems.length > 0) {
    process.stderr.write(`Contract drift (${problems.length}):\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  process.stdout.write(`Contract OK: ${Object.keys(runtime.paths).length} paths match external_openapi.yaml.\n`);
}
