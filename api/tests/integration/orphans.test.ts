// Records whose project the workflow server does not know (for example rows kept by migration v2):
// work for them must not run, and an operator can still erase their participants.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHarness, type Harness } from '../helpers.ts';

const GHOST = 'ghost-project';
const PARTICIPANT = '11111111-1111-4111-8111-111111111111';
const T0 = '2026-12-06T09:00:00.000Z';
let h: Harness;

beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

describe('orphaned records', () => {
  test('the worker refuses jobs for projects the workflow server does not know', async () => {
    await h.container.store.jobs.create({
      id: '22222222-2222-4222-8222-222222222222', project_id: GHOST, kind: 'tally.create_form', provider: 'tally', state: 'INACTIVE',
      payload: { title: 'T', questions: [{ text: 'Q', kind: 'text' }] }, depends_on: [], attempts: 0, max_attempts: 3,
      run_after: T0, lease_until: null, error: null, result_id: null, actor_id: 'alice', created_at: T0, updated_at: T0,
    });
    await h.worker.drain();
    const job = await h.container.store.jobs.findById('22222222-2222-4222-8222-222222222222');
    expect(job).toMatchObject({ state: 'ERROR', error: { code: 'PROJECT_NOT_FOUND', retryable: false } });
    expect(h.calls['tally.createForm']).toBeUndefined();
  });

  test('an operator with full scope can erase a participant of an unknown project; authors cannot', async () => {
    const { store } = h.container;
    await store.consents.create({
      id: '33333333-3333-4333-8333-333333333333', project_id: GHOST, participant_id: PARTICIPANT, purposes: ['contact'],
      granted: true, recorded_at: T0, recorded_by: 'alice', created_at: T0,
    });
    await store.participants.upsert({
      id: PARTICIPANT, project_id: GHOST, email_hash: 'h', email_encrypted: h.container.cipher.encrypt('pat@example.com'),
      name_encrypted: null, consent_id: '33333333-3333-4333-8333-333333333333', deleted_at: null, created_at: T0, updated_at: T0,
    });
    const request = (token: string, key: string) =>
      h.request('POST', `/v1/projects/${GHOST}/privacy/deletion-jobs`, { token, headers: { 'Idempotency-Key': key }, body: { participant_id: PARTICIPANT } });

    expect((await request(h.token('alice'), 'a')).status).toBe(404);
    expect((await request(h.token('ops'), 'o')).status).toBe(202);
    await h.worker.drain();
    const participant = await store.participants.findById(GHOST, PARTICIPANT);
    expect(participant).toMatchObject({ email_encrypted: null });
    expect(participant?.deleted_at).not.toBeNull();
    expect((await store.consents.latestForParticipant(GHOST, PARTICIPANT))?.granted).toBe(false);
    expect(h.calls['brevo.deleteContact']?.[0]).toEqual(['pat@example.com']);
  });
});
