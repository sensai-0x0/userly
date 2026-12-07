// RF-05: the Studio client sends the user's model choice with start and regenerate commands, using
// the contract's semantics (omitted = deployment default, null = deterministic, pair = that model),
// and surfaces server holds with their own message and code.
import assert from 'node:assert/strict';
import test from 'node:test';
import { regenerateSection, StageApiError, startStage } from '../src/research/stage-client.ts';
import type { RuntimeSession } from '../src/research/runtime-client.ts';

const session: RuntimeSession = { token: 't', projectId: 'fixture', userId: 'author', role: 'author', mode: 'fixture' } as RuntimeSession;

function stubFetch(t: test.TestContext, reply: () => Response) {
  const bodies: unknown[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? 'null')));
    return reply();
  }) as typeof fetch;
  t.after(() => { globalThis.fetch = original; });
  return bodies;
}

const unparsable = () => Response.json({ unexpected: true });

test('start omits the model for the deployment default and sends null or a pair when chosen', async (t) => {
  const bodies = stubFetch(t, unparsable);
  const sonnet = { provider: 'anthropic', model: 'claude-sonnet-5-5' };
  for (const model of [undefined, null, sonnet]) {
    await assert.rejects(startStage(session, 'ideation', 3, 'key-1', model), /unexpected response/);
  }
  assert.deepEqual(bodies, [
    { key: 'key-1', expectedRevision: 3 },
    { key: 'key-1', expectedRevision: 3, model: null },
    { key: 'key-1', expectedRevision: 3, model: sonnet },
  ]);
});

test('regenerate carries the same model semantics', async (t) => {
  const bodies = stubFetch(t, unparsable);
  await assert.rejects(regenerateSection(session, 'ideation', 'summary', 2, null), /unexpected response/);
  const [body] = bodies as Array<Record<string, unknown>>;
  assert.equal(body.expectedDocumentRevision, 2);
  assert.equal(body.model, null);
});

test('a server hold reaches the UI with its code and its own user-facing message', async (t) => {
  stubFetch(t, () => Response.json({
    code: 'EXTERNAL_TRANSFER_NOT_APPROVED', message: 'Research projects use deterministic templates until external model transfer is approved.', missing: [],
  }, { status: 409 }));
  await assert.rejects(startStage(session, 'ideation', 0, 'key-2', { provider: 'anthropic', model: 'claude-sonnet-5-5' }), (error: unknown) =>
    error instanceof StageApiError && error.code === 'EXTERNAL_TRANSFER_NOT_APPROVED' && error.status === 409
    && /deterministic templates/.test(error.message));
});
