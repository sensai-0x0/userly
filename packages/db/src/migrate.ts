import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client.ts';
import { syncAnalyticsViews } from './etl.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_FOLDER = resolve(__dirname, '../drizzle');

export async function runMigrations(connectionString?: string): Promise<void> {
  const conn = createDb(connectionString);
  try {
    await migrate(conn.db, { migrationsFolder: MIGRATIONS_FOLDER });
    await syncAnalyticsViews(conn);
  } finally {
    await conn.close();
  }
}

if (import.meta.main) {
  await runMigrations();
  console.log('Drizzle migrations and analytics ETL views applied successfully.');
}
