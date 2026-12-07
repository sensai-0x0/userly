import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema/index.ts';

export const DEFAULT_DATABASE_URL =
  'postgres://userly:userly_dev_local@127.0.0.1:5432/userly';

export type UserlyDatabase = PostgresJsDatabase<typeof schema>;

export interface DbConnection {
  readonly db: UserlyDatabase;
  readonly sql: Sql;
  close(): Promise<void>;
}

/**
 * Create a typed Drizzle + postgres.js connection pool.
 * Defaults to process.env.DATABASE_URL or the local Docker Compose endpoint.
 */
export function createDb(connectionString?: string): DbConnection {
  const url = connectionString ?? process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const sql = postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  const db = drizzle(sql, { schema });
  return {
    db,
    sql,
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}

/**
 * Driver-agnostic SqlQueryExecutor bridge compatible with
 * `@metacogna/metacognitive-memory`'s `createPostgresObservationAdapter`.
 */
export function asQueryExecutor(sql: Sql) {
  return {
    async query<T = Record<string, unknown>>(
      text: string,
      params: unknown[] = [],
    ): Promise<{ rows: T[] }> {
      const rows = await sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]);
      return { rows: rows as unknown as T[] };
    },
  };
}
