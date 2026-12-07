// Load local configuration from `.env` before anything reads the environment. Imported first by
// server/start.ts. Variables already set in the process win (no override), nothing is logged, and a
// missing file is fine. Point USERLY_ENV_FILE at another file, for example the main checkout's `.env`
// when running from a git worktree.
import { config } from 'dotenv';

export const envFile = process.env.USERLY_ENV_FILE?.trim() || '.env';
config({ path: envFile, quiet: true });
