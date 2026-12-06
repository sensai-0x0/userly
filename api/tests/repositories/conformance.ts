// Store conformance suite (ADR 0004). Every storage adapter must pass it unchanged, so a future
// adapter for another database is a drop-in replacement. Call it from an adapter's test file.
import { describe, expect, test } from 'bun:test';
import type {
  ConsentRecord, EvidenceRecord, IdempotencyRecord, JobRecord, ParticipantRecord, Store, WebhookEventRecord,
} from '../../src/repositories/ports.ts';

const PROJECT = 'search-ux';
const OTHER = 'other-project';
const T0 = '2026-12-06T10:00:00.000Z';
const T1 = '2026-12-06T10:00:01.000Z';
const T2 = '2026-12-06T10:00:02.000Z';
const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const consent = (n: number, overrides: Partial<ConsentRecord> = {}): ConsentRecord => ({
  id: uuid(n), project_id: PROJECT, participant_id: uuid(900), purposes: ['contact'], granted: true,
  recorded_at: T0, recorded_by: 'alice', created_at: T0, ...overrides,
});
const participant = (overrides: Partial<ParticipantRecord> = {}): ParticipantRecord => ({
  id: uuid(900), project_id: PROJECT, email_hash: 'hash', email_encrypted: 'enc', name_encrypted: null,
  consent_id: uuid(1), deleted_at: null, created_at: T0, updated_at: T0, ...overrides,
});
const evidence = (n: number, overrides: Partial<EvidenceRecord> = {}): EvidenceRecord => ({
  id: uuid(100 + n), project_id: PROJECT, source_id: `iv_1:m${n}`, provider: 'koji', participant_id: uuid(900),
  content: `segment ${n}`, consent_id: uuid(1), captured_at: T0, job_id: null, redacted_at: null, created_at: T0, ...overrides,
});
const job = (n: number, overrides: Partial<JobRecord> = {}): JobRecord => ({
  id: uuid(200 + n), project_id: PROJECT, kind: 'tally.create_form', provider: 'tally', state: 'INACTIVE',
  payload: { n }, depends_on: [], attempts: 0, max_attempts: 3, run_after: T0, lease_until: null, error: null,
  result_id: null, actor_id: 'alice', created_at: T0, updated_at: T0, ...overrides,
});
const key = (overrides: Partial<IdempotencyRecord> = {}): IdempotencyRecord => ({
  scope: 'alice:POST:/v1/x', key: 'k-1', request_hash: 'h1', status: null, response_body: null, response_headers: null,
  created_at: T0, expires_at: T1, ...overrides,
});
const webhook = (overrides: Partial<WebhookEventRecord> = {}): WebhookEventRecord => ({
  id: uuid(300), provider: 'tally', dedupe_key: 'delivery-1', event_type: 'FORM_RESPONSE', external_id: 'form_1',
  project_id: null, payload: '{}', status: 'unmatched', received_at: T0, processed_at: null, ...overrides,
});

export function describeStoreConformance(name: string, open: () => Promise<Store>): void {
  describe(`${name} store conformance`, () => {
    test('consents are append-only and the latest decision wins, scoped to the project', async () => {
      const store = await open();
      await store.consents.create(consent(1));
      await store.consents.create(consent(2, { granted: false, recorded_at: T1, purposes: ['contact', 'interview'] }));
      expect((await store.consents.latestForParticipant(PROJECT, uuid(900)))?.id).toBe(uuid(2));
      expect((await store.consents.findById(PROJECT, uuid(2)))?.purposes).toEqual(['contact', 'interview']);
      expect((await store.consents.findById(PROJECT, uuid(2)))?.granted).toBe(false);
      expect(await store.consents.findById(OTHER, uuid(2))).toBeNull();
      expect(await store.consents.latestForParticipant(OTHER, uuid(900))).toBeNull();
      await store.close();
    });

    test('participants upsert contact details and erasure clears them', async () => {
      const store = await open();
      await store.consents.create(consent(1));
      await store.participants.upsert(participant());
      await store.participants.upsert(participant({ email_encrypted: 'enc-2', updated_at: T1 }));
      expect((await store.participants.findById(PROJECT, uuid(900)))?.email_encrypted).toBe('enc-2');
      await store.participants.erase(PROJECT, uuid(900), T2);
      const erased = await store.participants.findById(PROJECT, uuid(900));
      expect(erased).toMatchObject({ email_hash: null, email_encrypted: null, name_encrypted: null, deleted_at: T2 });
      expect(await store.participants.findById(OTHER, uuid(900))).toBeNull();
      await store.close();
    });

    test('evidence deduplicates on source, pages by keyset and redacts per participant', async () => {
      const store = await open();
      await store.consents.create(consent(1));
      const first = await store.evidence.insertIfAbsent(evidence(1));
      const again = await store.evidence.insertIfAbsent(evidence(1, { id: uuid(199), content: 'changed' }));
      expect(again.id).toBe(first.id);
      expect(again.content).toBe('segment 1');
      await store.evidence.insertIfAbsent(evidence(2, { created_at: T1 }));
      await store.evidence.insertIfAbsent(evidence(3, { created_at: T2, participant_id: null }));

      const page1 = await store.evidence.list(PROJECT, undefined, 2);
      expect(page1.items.map((item) => item.id)).toEqual([uuid(101), uuid(102)]);
      expect(page1.nextCursor).toBeTruthy();
      const page2 = await store.evidence.list(PROJECT, page1.nextCursor ?? undefined, 2);
      expect(page2.items.map((item) => item.id)).toEqual([uuid(103)]);
      expect(page2.nextCursor).toBeNull();
      expect((await store.evidence.findMany(PROJECT, [uuid(101), uuid(103), uuid(999)])).map((item) => item.id).sort())
        .toEqual([uuid(101), uuid(103)]);
      expect(await store.evidence.findMany(OTHER, [uuid(101)])).toEqual([]);
      expect(await store.evidence.findMany(PROJECT, [])).toEqual([]);

      expect(await store.evidence.redactForParticipant(PROJECT, uuid(900), T2)).toBe(2);
      expect(await store.evidence.redactForParticipant(PROJECT, uuid(900), T2)).toBe(0);
      const [redacted] = await store.evidence.findMany(PROJECT, [uuid(101)]);
      expect(redacted?.redacted_at).toBe(T2);
      expect(redacted?.content.startsWith('[redacted')).toBe(true);
      await store.close();
    });

    test('syntheses and evaluations round-trip their structured content', async () => {
      const store = await open();
      const findings = [{ claim: 'Filters reset.', evidence_ids: [uuid(101)] }];
      await store.syntheses.create({ id: uuid(400), project_id: PROJECT, job_id: uuid(201), research_question: 'Why?', findings, actor_id: 'alice', created_at: T0 });
      expect((await store.syntheses.findById(PROJECT, uuid(400)))?.findings).toEqual(findings);
      expect(await store.syntheses.findById(OTHER, uuid(400))).toBeNull();
      const verdicts = [{ findingId: `${uuid(400)}:0`, supported: true, rationale: 'Quoted.' }];
      await store.evaluations.create({ id: uuid(401), project_id: PROJECT, synthesis_id: uuid(400), job_id: uuid(202), verdicts, created_at: T0 });
      expect((await store.evaluations.findById(PROJECT, uuid(401)))?.verdicts).toEqual(verdicts);
      await store.close();
    });

    test('jobs lease atomically, back off, finish and change state only from the expected state', async () => {
      const store = await open();
      await store.jobs.create(job(1, { depends_on: [uuid(299)] }));
      await store.jobs.create(job(2, { run_after: T2 }));
      expect((await store.jobs.findById(uuid(201)))?.depends_on).toEqual([uuid(299)]);

      const claimed = await store.jobs.claimNext(T0, T1);
      expect(claimed).toMatchObject({ id: uuid(201), state: 'ACTIVE', attempts: 1, lease_until: T1 });
      expect(await store.jobs.claimNext(T0, T1)).toBeNull();
      const reclaimed = await store.jobs.claimNext(T2, '2026-12-06T10:00:09.000Z');
      expect(reclaimed?.id).toBe(uuid(201));
      expect(reclaimed?.attempts).toBe(2);

      const error = { code: 'UPSTREAM', message: 'Retry later.', retryable: true };
      await store.jobs.reschedule(uuid(201), T2, error, T1);
      expect(await store.jobs.findById(uuid(201))).toMatchObject({ state: 'INACTIVE', run_after: T2, error });
      await store.jobs.fail(uuid(202), { ...error, retryable: false }, T1);
      expect((await store.jobs.findById(uuid(202)))?.state).toBe('ERROR');
      expect(await store.jobs.transition(uuid(202), 'INACTIVE', 'ERROR', T1)).toBeNull();
      const retried = await store.jobs.transition(uuid(202), 'ERROR', 'INACTIVE', T2, null);
      expect(retried).toMatchObject({ state: 'INACTIVE', attempts: 0, run_after: T2, error: null });
      await store.jobs.complete(uuid(201), uuid(500), T2);
      expect(await store.jobs.findById(uuid(201))).toMatchObject({ state: 'FINISHED', result_id: uuid(500), lease_until: null });

      const page = await store.jobs.listByProject(PROJECT, undefined, 1);
      expect(page.items).toHaveLength(1);
      expect((await store.jobs.listByProject(PROJECT, page.nextCursor ?? undefined, 1)).items).toHaveLength(1);
      expect((await store.jobs.listAllByProject(PROJECT)).map((item) => item.id)).toEqual([uuid(201), uuid(202)]);
      expect(await store.jobs.listAllByProject(OTHER)).toEqual([]);
      await store.close();
    });

    test('resources map provider ids to projects and participants', async () => {
      const store = await open();
      const base = { project_id: PROJECT, provider: 'attio' as const, kind: 'person', participant_id: uuid(900), job_id: null };
      await store.resources.create({ ...base, id: uuid(600), external_id: 'rec_1', created_at: T0 });
      await store.resources.create({ ...base, id: uuid(601), external_id: 'rec_1', created_at: T1 });
      expect((await store.resources.findByExternal('attio', 'rec_1'))?.id).toBe(uuid(601));
      expect(await store.resources.find(OTHER, uuid(600))).toBeNull();
      expect((await store.resources.listForParticipant(PROJECT, uuid(900))).length).toBe(2);
      await store.close();
    });

    test('idempotency keys reserve once, are found again, complete and expire', async () => {
      const store = await open();
      expect(await store.idempotency.find('alice:POST:/v1/x', 'k-1')).toBeNull();
      expect(await store.idempotency.reserve(key())).toEqual({ reserved: true, existing: null });
      const taken = await store.idempotency.reserve(key({ request_hash: 'h2' }));
      expect(taken.reserved).toBe(false);
      expect(taken.existing?.request_hash).toBe('h1');
      await store.idempotency.complete('alice:POST:/v1/x', 'k-1', 202, '{"id":1}', '{}');
      expect(await store.idempotency.find('alice:POST:/v1/x', 'k-1')).toMatchObject({ status: 202, response_body: '{"id":1}' });
      expect(await store.idempotency.find('bob:POST:/v1/x', 'k-1')).toBeNull();
      await store.idempotency.reserve(key({ key: 'k-2' }));
      expect(await store.idempotency.purgeExpired(T2)).toBe(2);
      expect(await store.idempotency.find('alice:POST:/v1/x', 'k-1')).toBeNull();
      await store.close();
    });

    test('an idempotency reservation rolls back with its transaction', async () => {
      const store = await open();
      await expect(store.transaction(async (tx) => {
        await tx.idempotency.reserve(key());
        throw new Error('crash before commit');
      })).rejects.toThrow('crash before commit');
      expect(await store.idempotency.find('alice:POST:/v1/x', 'k-1')).toBeNull();
      await store.close();
    });

    test('webhook events deduplicate per provider and record processing', async () => {
      const store = await open();
      expect((await store.webhooks.insert(webhook())).inserted).toBe(true);
      const duplicate = await store.webhooks.insert(webhook({ id: uuid(301) }));
      expect(duplicate).toMatchObject({ inserted: false, event: { id: uuid(300) } });
      await store.webhooks.mark(uuid(300), 'processed', PROJECT, T1);
      expect(await store.webhooks.findById(uuid(300))).toMatchObject({ status: 'processed', project_id: PROJECT, processed_at: T1 });
      await store.webhooks.mark(uuid(300), 'processed', null, T2);
      expect((await store.webhooks.findById(uuid(300)))?.project_id).toBe(PROJECT);
      await store.close();
    });

    test('audit lists newest first with a keyset cursor', async () => {
      const store = await open();
      for (const [n, at] of [[1, T0], [2, T1], [3, T2]] as const) {
        await store.audit.append({ id: uuid(700 + n), action: 'job.retried', actor_id: 'ops', project_id: PROJECT, target_id: null, timestamp: at, trace_id: null });
      }
      const first = await store.audit.list(null, 2);
      expect(first.map((row) => row.id)).toEqual([uuid(703), uuid(702), uuid(701)]);
      const next = await store.audit.list({ t: T1, i: uuid(702) }, 2);
      expect(next.map((row) => row.id)).toEqual([uuid(701)]);
      await store.close();
    });

    test('integration health is cached per provider', async () => {
      const store = await open();
      await store.integrations.setStatus('notion', 'degraded', T0);
      await store.integrations.setStatus('notion', 'connected', T1);
      expect((await store.integrations.statuses()).get('notion')).toBe('connected');
      await store.close();
    });

    test('transactions commit together, roll back together and refuse the outer store inside', async () => {
      const store = await open();
      await store.transaction(async (tx) => {
        await tx.consents.create(consent(1));
        await tx.jobs.create(job(1));
      });
      expect(await store.jobs.findById(uuid(201))).not.toBeNull();

      await expect(store.transaction(async (tx) => {
        await tx.jobs.create(job(2));
        throw new Error('abort');
      })).rejects.toThrow('abort');
      expect(await store.jobs.findById(uuid(202))).toBeNull();

      await expect(store.transaction(async () => {
        await store.jobs.findById(uuid(201));
      })).rejects.toThrow(/transaction/i);

      const order: string[] = [];
      await Promise.all([
        store.transaction(async (tx) => {
          order.push('a:start');
          await tx.jobs.create(job(3));
          await new Promise((resolve) => setTimeout(resolve, 5));
          order.push('a:end');
        }),
        store.transaction(async (tx) => {
          order.push('b:start');
          await tx.jobs.create(job(4));
          order.push('b:end');
        }),
      ]);
      expect(order).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
      expect(await store.ping()).toBe(true);
      await store.close();
    });
  });
}
