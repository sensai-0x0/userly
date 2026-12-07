// RF-03: durable committed-event outbox. Committed domain changes are recorded once (deduplicated),
// delivered at least once, isolated by tenant, and survive restart. Both adapters share one suite.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test, { type TestContext } from 'node:test';
import { MemoryEventOutbox, SqliteEventOutbox, type EventOutbox } from '../server/ports/event-outbox.ts';
import type { DomainEvent } from '../src/workflow/capability-contracts.ts';

const event = (id: string, tenantId = 'tenant-a', revision = 1): DomainEvent => ({
  contractVersion: 'capability-1', eventId: id, scope: { tenantId, projectId: 'fixture', actorId: 'author' },
  type: 'artifact.committed', typeVersion: 1, changeRef: { entity: 'artifact', id: 'intent-1', revision },
  causationId: 'cmd-1', correlationId: 'corr-1', committedAt: '2026-12-08T00:00:00.000Z', delivery: 'at_least_once',
  dedupeKey: `artifact.committed:intent-1:${revision}:${tenantId}`,
});

function tempDb(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'userly-outbox-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'workflow.sqlite');
}

const adapters: Array<[string, (t: TestContext) => EventOutbox]> = [
  ['memory', () => new MemoryEventOutbox()],
  ['sqlite', (t) => { const outbox = new SqliteEventOutbox(tempDb(t)); t.after(() => outbox.close()); return outbox; }],
];

for (const [name, create] of adapters) {
  test(`${name}: an event is recorded once per dedupe key`, async (t) => {
    const outbox = create(t);
    assert.deepEqual(await outbox.append(event('evt-1')), { eventId: 'evt-1', duplicate: false });
    assert.deepEqual(await outbox.append(event('evt-retry')), { eventId: 'evt-1', duplicate: true });
    assert.deepEqual((await outbox.pending('tenant-a')).map((item) => item.eventId), ['evt-1']);
  });

  test(`${name}: invalid events are rejected and nothing is stored`, async (t) => {
    const outbox = create(t);
    await assert.rejects(outbox.append({ ...event('evt-1'), type: 'Not A Type' } as DomainEvent), /EVENT_INVALID/);
    assert.deepEqual(await outbox.pending('tenant-a'), []);
  });

  test(`${name}: pending is ordered by commit, isolated by tenant, and delivery is scoped`, async (t) => {
    const outbox = create(t);
    await outbox.append(event('evt-1', 'tenant-a', 1));
    await outbox.append(event('evt-2', 'tenant-b', 1));
    await outbox.append(event('evt-3', 'tenant-a', 2));
    assert.deepEqual((await outbox.pending('tenant-a')).map((item) => item.eventId), ['evt-1', 'evt-3']);
    assert.equal(await outbox.markDelivered('tenant-b', 'evt-1'), false, 'another tenant cannot acknowledge');
    assert.equal(await outbox.markDelivered('tenant-a', 'evt-1'), true);
    assert.equal(await outbox.markDelivered('tenant-a', 'evt-1'), false, 'acknowledgement is idempotent');
    assert.deepEqual((await outbox.pending('tenant-a')).map((item) => item.eventId), ['evt-3']);
    assert.deepEqual((await outbox.pending('tenant-b')).map((item) => item.eventId), ['evt-2']);
  });
}

test('sqlite: undelivered events survive a restart and the schema is versioned', async (t) => {
  const path = tempDb(t);
  const first = new SqliteEventOutbox(path);
  await first.append(event('evt-1'));
  await first.append(event('evt-2', 'tenant-a', 2));
  await first.markDelivered('tenant-a', 'evt-1');
  first.close();
  const reopened = new SqliteEventOutbox(path);
  t.after(() => reopened.close());
  assert.deepEqual(await reopened.pending('tenant-a'), [event('evt-2', 'tenant-a', 2)]);
  const reader = new DatabaseSync(path, { readOnly: true });
  t.after(() => reader.close());
  assert.deepEqual({ ...reader.prepare("SELECT version FROM schema_version WHERE component = 'domain_outbox'").get() }, { version: 1 });
});

test('sqlite: a database written by a newer version is refused rather than downgraded', (t) => {
  const path = tempDb(t);
  new SqliteEventOutbox(path).close();
  const writer = new DatabaseSync(path);
  writer.prepare("UPDATE schema_version SET version = 99 WHERE component = 'domain_outbox'").run();
  writer.close();
  assert.throws(() => new SqliteEventOutbox(path), /newer Userly version/);
});
