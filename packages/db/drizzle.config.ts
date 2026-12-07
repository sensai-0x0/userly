import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './drizzle',
  schemaFilter: ['raw', 'workflow', 'studio', 'llm', 'research_api', 'memory', 'analytics'],
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://userly:userly_dev_local@127.0.0.1:5432/userly',
  },
  strict: true,
  verbose: true,
});
