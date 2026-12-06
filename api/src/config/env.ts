// Environment configuration. Parsed once at boot; the process fails fast with a list of the
// offending variable names (never their values) when the configuration is invalid.
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => value === 'true' || value === '1');

const jsonMap = z
  .string()
  .optional()
  .transform((raw, context) => {
    if (!raw) return {} as Record<string, string>;
    try {
      const parsed = z.record(z.string().min(1), z.string().min(1)).parse(JSON.parse(raw));
      return Object.freeze(parsed);
    } catch {
      context.addIssue({ code: 'custom', message: 'Expected a JSON object of string keys to string values.' });
      return z.NEVER;
    }
  });

const optionalSecret = z.string().min(1).optional();

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_PATH: z.string().default('./data/research-api.sqlite'),
  CORS_ORIGINS: z
    .string()
    .optional()
    .transform((raw) => (raw ? raw.split(',').map((origin) => origin.trim()).filter(Boolean) : [])),
  TRUST_PROXY: bool.default(false),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  MAX_BODY_BYTES: z.coerce.number().int().positive().default(512 * 1024),

  // The workflow server owns projects, phases, findings and principals (ADR 0004).
  WORKFLOW_API_URL: z.url().default('http://127.0.0.1:4176/api/v1'),
  WORKFLOW_SERVICE_TOKEN: z
    .string()
    .regex(/^[A-Za-z0-9._~+/=-]{16,512}$/, 'WORKFLOW_SERVICE_TOKEN must be a workflow operator bearer token.'),
  WORKFLOW_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
  SESSION_CACHE_MS: z.coerce.number().int().min(0).max(300_000).default(30_000),
  PII_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'PII_ENCRYPTION_KEY must be 32 bytes, base64-encoded.'),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  /** Failed authentications allowed per client address per rate-limit window. */
  AUTH_FAILURE_LIMIT: z.coerce.number().int().positive().default(20),
  IDEMPOTENCY_TTL_HOURS: z.coerce.number().int().positive().default(24),

  WORKER_ENABLED: bool.default(true),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(4),
  WORKER_POLL_MS: z.coerce.number().int().min(50).default(500),
  JOB_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  JOB_LEASE_MS: z.coerce.number().int().min(1_000).default(120_000),
  PROVIDER_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),

  TALLY_API_KEY: optionalSecret,
  TALLY_WORKSPACE_ID: optionalSecret,
  TALLY_WEBHOOK_SECRET: optionalSecret,

  ATTIO_API_KEY: optionalSecret,
  ATTIO_PARTICIPANT_LIST: optionalSecret,
  ATTIO_WEBHOOK_SECRET: optionalSecret,

  BREVO_API_KEY: optionalSecret,
  BREVO_TEMPLATES: jsonMap,
  BREVO_WEBHOOK_TOKEN: optionalSecret,

  MAKE_API_TOKEN: optionalSecret,
  MAKE_ZONE: z.string().regex(/^[a-z0-9]+\.make\.com$/).default('eu1.make.com'),
  MAKE_SCENARIOS: jsonMap,
  MAKE_WEBHOOK_SECRET: optionalSecret,

  CAL_API_KEY: optionalSecret,
  CAL_EVENT_TYPES: jsonMap,
  CAL_WEBHOOK_SECRET: optionalSecret,

  KOJI_API_KEY: optionalSecret,
  KOJI_BASE_URL: z.url().default('https://www.koji.so/api/v1'),
  KOJI_WEBHOOK_SECRET: optionalSecret,

  TLDV_API_KEY: optionalSecret,
  FEATURE_TLDV_ALPHA: bool.default(false),
  TLDV_WEBHOOK_TOKEN: optionalSecret,

  GOOGLE_SERVICE_ACCOUNT_FILE: optionalSecret,
  GOOGLE_IMPERSONATE_SUBJECT: z.email().optional(),

  NOTION_TOKEN: optionalSecret,
  NOTION_DESTINATIONS: jsonMap,
  NOTION_WEBHOOK_SECRET: optionalSecret,

  ANTHROPIC_API_KEY: optionalSecret,
  CLAUDE_MODEL: z.string().min(1).default('claude-opus-5-5'),
  CLAUDE_EFFORT: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).default('high'),

  POSTHOG_PERSONAL_API_KEY: optionalSecret,
  POSTHOG_PROJECT_ID: optionalSecret,
  POSTHOG_HOST: z.url().default('https://us.posthog.com'),
  POSTHOG_WEBHOOK_SECRET: optionalSecret,
});

export type Env = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  readonly variables: readonly string[];
  constructor(variables: readonly string[]) {
    super('Invalid configuration: ' + variables.join(', '));
    this.name = 'ConfigError';
    this.variables = variables;
  }
}

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const outcome = envSchema.safeParse(source);
  if (!outcome.success) {
    throw new ConfigError([...new Set(outcome.error.issues.map((issue) => String(issue.path[0] ?? 'env')))]);
  }
  return Object.freeze(outcome.data);
}
