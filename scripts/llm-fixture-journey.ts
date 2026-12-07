import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { llmEvent } from '../src/workflow/llm-http-contracts.ts';
import { lifecycleStages } from '../src/workflow/lifecycle.ts';
import { documentResponse, runResponse, stageView } from '../src/workflow/stage-http-contracts.ts';

export function decodeEvents(body: string) {
  return body.split('\n\n').flatMap((frame) => {
    const data = frame.split('\n').find((line) => line.startsWith('data: '));
    return data ? [llmEvent.parse(JSON.parse(data.slice(6)))] : [];
  });
}

/** Walk a fixture through the published HTTP contracts without involving the workbench. */
export async function runFixtureJourney(api: string, id: string, token: string) {
  const origin = new URL(api);
  if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || origin.username || origin.password) {
    throw new Error('Use a loopback workflow URL for the fixture journey.');
  }
  const fixture = new URL('../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/studio-context.json', import.meta.url);
  const context = JSON.parse(await readFile(fixture, 'utf8')) as Record<string, string>;
  const base = origin.origin + '/api/v1/projects';
  const project = '/' + encodeURIComponent(id);
  const call = async (path: string, data?: unknown) => {
    const response = await fetch(base + path, {
      method: data === undefined ? 'GET' : 'POST', signal: AbortSignal.timeout(30_000), redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(path + ' returned HTTP ' + response.status);
    }
    return response;
  };

  await call('', { id, name: 'Synthetic research fixture', mode: 'fixture' }).then((response) => response.body?.cancel());
  const results = [];
  for (const stage of lifecycleStages) {
    const route = project + '/stages/' + stage;
    const initial = stageView.parse(await (await call(route)).json());
    const started = runResponse.parse(await (await call(route + '/start', {
      key: randomUUID(), expectedRevision: initial.execution.revision,
    })).json());
    const run = project + '/runs/' + started.run.runId;
    const stream = await call(run + '/events');
    let stageStatus = started.stage;
    for (let retry = 0; retry < 100 && stageStatus.execution.state === 'ACTIVE'; retry += 1) {
      if (stageStatus.execution.reason === 'AWAITING_INPUT') {
        const answers = stageStatus.questions.map(({ key }) => {
          if (!Object.hasOwn(context, key)) throw new Error('Missing synthetic answer for ' + key);
          return { key, value: context[key] };
        });
        await (await call(route + '/input', { key: randomUUID(), expectedRevision: stageStatus.execution.revision, answers })).json();
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
      stageStatus = stageView.parse(await (await call(route)).json());
    }
    if (stageStatus.execution.state !== 'FINISHED' || stageStatus.readiness.publicationEligibility !== 'ineligible') {
      await stream.body?.cancel();
      throw new Error(stage + ' did not finish as fixture documentation.');
    }
    const events = decodeEvents(await stream.text());
    const terminal = events.at(-1);
    if (terminal?.type !== 'run.completed') throw new Error(stage + ' did not deliver a terminal event.');
    const { document } = documentResponse.parse(await (await call(route + '/document/' + terminal.data.revision)).json());
    if (document.validation.status !== 'passed') throw new Error(stage + ' did not save a validated document.');
    results.push({ stage, revision: document.revision, finalSequence: terminal.sequence });
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [origin, project] = process.argv.slice(2);
  const token = process.env.USERLY_FIXTURE_TOKEN;
  if (!origin || !project || !token) throw new Error('Pass a loopback origin and a new fixture project ID, and set USERLY_FIXTURE_TOKEN.');
  const results = await runFixtureJourney(origin, project, token.trim());
  console.log(JSON.stringify(results, null, 2));
}
