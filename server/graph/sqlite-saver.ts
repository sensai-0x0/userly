// Durable LangGraph checkpoints in the existing workflow SQLite file (RF-06). It reuses MemorySaver's
// checkpoint semantics and guards unchanged and persists each thread's serialized checkpoints and
// pending writes after every change. Checkpoints are execution recovery state, not domain records.
import { DatabaseSync } from 'node:sqlite';
import { MemorySaver } from '@langchain/langgraph';

type SaverInternals = {
  storage: Record<string, Record<string, Record<string, unknown>>>;
  writes: Record<string, Record<string, unknown>>;
};
type PutArgs = Parameters<MemorySaver['put']>;
type PutWritesArgs = Parameters<MemorySaver['putWrites']>;

const migrations = [`
  CREATE TABLE graph_checkpoints (
    thread_id TEXT PRIMARY KEY,
    storage TEXT NOT NULL,
    writes TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`];

const encode = (value: unknown) => JSON.stringify(value, (_key, item: unknown) =>
  item instanceof Uint8Array ? { $b64: Buffer.from(item).toString('base64') } : item);
const decode = (text: string): unknown => JSON.parse(text, (_key, item: unknown) =>
  item && typeof item === 'object' && '$b64' in item ? new Uint8Array(Buffer.from((item as { $b64: string }).$b64, 'base64')) : item);

const threadOfWriteKey = (key: string) => (JSON.parse(key) as [string])[0];

function migrate(db: DatabaseSync): void {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (component TEXT PRIMARY KEY, version INTEGER NOT NULL)');
    const row = db.prepare("SELECT version FROM schema_version WHERE component = 'graph_checkpoints'").get() as { version: number } | undefined;
    const version = row?.version ?? 0;
    if (version > migrations.length) throw new Error('The graph checkpoints were written by a newer Userly version.');
    for (let index = version; index < migrations.length; index += 1) {
      db.exec(migrations[index]);
      db.prepare("INSERT INTO schema_version VALUES ('graph_checkpoints', ?) ON CONFLICT(component) DO UPDATE SET version = excluded.version").run(index + 1);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export class SqliteCheckpointSaver extends MemorySaver {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    super();
    this.#db = new DatabaseSync(path);
    try {
      this.#db.exec('PRAGMA busy_timeout = 5000');
      migrate(this.#db);
      this.#load();
    } catch (error) {
      this.#db.close();
      throw error;
    }
  }

  get #internals(): SaverInternals {
    return this as unknown as SaverInternals;
  }

  #load(): void {
    const rows = this.#db.prepare('SELECT thread_id, storage, writes FROM graph_checkpoints').all() as Array<{ thread_id: string; storage: string; writes: string }>;
    for (const row of rows) {
      this.#internals.storage[row.thread_id] = decode(row.storage) as SaverInternals['storage'][string];
      Object.assign(this.#internals.writes, decode(row.writes));
    }
  }

  #save(threadId: unknown): void {
    if (typeof threadId !== 'string') return;
    const storage = this.#internals.storage[threadId] ?? {};
    const writes = Object.fromEntries(Object.entries(this.#internals.writes).filter(([key]) => threadOfWriteKey(key) === threadId));
    this.#db.prepare(`INSERT INTO graph_checkpoints (thread_id, storage, writes, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(thread_id) DO UPDATE SET storage = excluded.storage, writes = excluded.writes, updated_at = excluded.updated_at`)
      .run(threadId, encode(storage), encode(writes), new Date().toISOString());
  }

  override async put(...args: PutArgs) {
    const result = await super.put(...args);
    this.#save(args[0].configurable?.thread_id);
    return result;
  }

  override async putWrites(...args: PutWritesArgs) {
    await super.putWrites(...args);
    this.#save(args[0].configurable?.thread_id);
  }

  override async deleteThread(threadId: string) {
    await super.deleteThread(threadId);
    this.#db.prepare('DELETE FROM graph_checkpoints WHERE thread_id = ?').run(threadId);
  }

  close(): void {
    this.#db.close();
  }
}
