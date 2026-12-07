#!/usr/bin/env bun
import {
  epochFeaturesToCsv,
  evaluatePathwayMatrix,
  extractEpochFeatures,
  InnerEventInputSchema,
  MetacognitiveObservationSchema,
  ThreatModelSchema,
} from './index.ts';

async function readStdinJson(): Promise<unknown> {
  const text = await Bun.stdin.text();
  return JSON.parse(text);
}

async function main() {
  const cmd = process.argv[2];

  if (cmd === 'triage') {
    const payload = (await readStdinJson()) as { event: unknown; threatModel: unknown };
    const event = InnerEventInputSchema.parse(payload.event);
    const threatModel = ThreatModelSchema.parse(payload.threatModel);
    const evaluation = evaluatePathwayMatrix(event, threatModel);
    process.stdout.write(`${JSON.stringify(evaluation, null, 2)}\n`);
    return;
  }

  if (cmd === 'export-features') {
    const format = process.argv[3] === '--csv' ? 'csv' : 'json';
    const raw = (await readStdinJson()) as unknown[];
    const observations = raw.map((item) => MetacognitiveObservationSchema.parse(item));
    const features = extractEpochFeatures(observations);
    if (format === 'csv') {
      process.stdout.write(`${epochFeaturesToCsv(features)}\n`);
    } else {
      process.stdout.write(`${JSON.stringify(features, null, 2)}\n`);
    }
    return;
  }

  process.stderr.write(
    'Usage:\n  bun run src/cli.ts triage < input.json\n  bun run src/cli.ts export-features [--csv] < observations.json\n',
  );
  process.exit(1);
}

if (import.meta.main) {
  await main();
}
