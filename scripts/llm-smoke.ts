// Runs one credential-gated, synthetic Anthropic request through the workflow gateway.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs, parseEnv } from 'node:util';
import { z } from 'zod';
import { WorkflowError } from '../server/errors.ts';
import { modelProfile, snapshotContext } from '../server/llm-domain.ts';
import { SqliteInvocationStore } from '../server/llm-sqlite-store.ts';
import { createModelGateway } from '../server/model-provider.ts';

const schema = z.strictObject({ status: z.literal('USERLY_OK') });
const micros = z.string().regex(/^[1-9][0-9]{0,8}$/).transform(Number);

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      'credential-file': { type: 'string' },
      'model': { type: 'string' },
      'spend-ceiling-micros': { type: 'string' },
      'input-price-micros': { type: 'string' },
      'output-price-micros': { type: 'string' },
    },
  });
  const options = z.strictObject({
    'credential-file': z.string().min(1).optional(),
    'model': modelProfile.shape.model,
    'spend-ceiling-micros': micros,
    'input-price-micros': micros,
    'output-price-micros': micros,
  }).parse(values);
  const credential = options['credential-file']
    ? parseEnv(readFileSync(options['credential-file'], 'utf8')).ANTHROPIC_API_KEY
    : process.env.ANTHROPIC_API_KEY;
  const apiKey = z.string().trim().min(1).max(512).parse(credential);
  const common = {
    revision: 1, provider: 'anthropic' as const, model: options.model,
    capabilities: ['structured_output', 'streaming'],
    // A cold structured-output grammar can take up to 180 seconds to compile.
    maxInputTokens: 2_048, maxOutputTokens: 512, timeoutMs: 185_000,
    dataPolicy: { id: 'synthetic_only', revision: 1 },
    pricing: { inputUsdMicrosPerMillion: options['input-price-micros'], outputUsdMicrosPerMillion: options['output-price-micros'] },
  };
  const store = new SqliteInvocationStore(':memory:');
  try {
    const gateway = createModelGateway({
      mode: 'anthropic', environment: 'development', apiKey, tenantId: 'local', maxRetries: 0, tracing: { enabled: false },
      limits: { maxConcurrentRequests: 1, dailyUsdMicros: options['spend-ceiling-micros'] },
      profiles: {
        fast: modelProfile.parse({ ...common, id: 'fast' }),
        balanced: modelProfile.parse({ ...common, id: 'balanced' }),
        reasoning: modelProfile.parse({ ...common, id: 'reasoning' }),
      },
    }, store)!;
    const scope = { tenantId: 'local', projectId: 'synthetic-smoke' };
    const snapshot = snapshotContext({ scope, projectRevision: 0, inputRevisions: {}, evidence: [] });
    const now = Date.now();
    let deltas = 0;
    const result = await gateway.invoke({
      task: {
        scope, actor: { id: 'smoke-operator', role: 'author' },
        owner: { kind: 'stage_run', id: 'run_synthetic-smoke', stage: 'ideation' },
        taskId: randomUUID(), kind: 'generate_document', idempotencyKey: 'synthetic-smoke', contextDigest: snapshot.digest,
        prompt: { id: 'provider_smoke', revision: 1 }, outputSchema: { id: 'provider_smoke', revision: 1 },
        createdAt: new Date(now).toISOString(), deadline: new Date(now + common.timeoutMs).toISOString(),
      },
      snapshot, dataClass: 'synthetic', maxOutputTokens: common.maxOutputTokens,
      system: 'Return the requested test marker in the structured output. This is a synthetic connectivity fixture.',
      input: 'Set status to USERLY_OK.',
      output: {
        kind: 'json',
        schema: {
          type: 'object', properties: { status: { type: 'string', enum: ['USERLY_OK'] } },
          required: ['status'], additionalProperties: false,
        },
      },
    }, new AbortController().signal, () => { deltas += 1; });
    const elapsedMs = Date.now() - now;
    if (result.status !== 'succeeded' || result.usage.status !== 'reported' || !deltas || !schema.safeParse(result.output).success) {
      const code = result.status === 'failed' ? result.code : 'SMOKE_ACCEPTANCE_FAILED';
      const diagnostics = result.status === 'failed'
        ? [result.upstreamStatus && 'HTTP ' + result.upstreamStatus, result.upstreamProblem].filter(Boolean)
        : [];
      console.error('Anthropic smoke failed after ' + elapsedMs + ' ms: ' + code + (diagnostics.length ? ' (' + diagnostics.join(', ') + ')' : '') + '.');
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify({ provider: result.provider, model: result.model, usage: result.usage, deltas, elapsedMs }));
  } finally {
    store.close();
  }
}

try {
  await main();
} catch (error) {
  if (error instanceof WorkflowError) console.error('Anthropic smoke was held: ' + error.code + '.');
  else console.error('Anthropic smoke could not run. Check the provider credential file, model, pricing and spend ceiling.');
  process.exitCode = 1;
}
