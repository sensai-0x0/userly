// Composition root. Everything the routes and worker need is created here and passed down
// explicitly, so tests can swap the database, clock, ids, and provider adapters.
import type { Env } from './config/env.ts';
import { openDatabase, type Db } from './db/database.ts';
import { randomId, systemClock, type Clock, type IdGenerator } from './lib/clock.ts';
import { createFieldCipher, type FieldCipher } from './lib/crypto.ts';
import { createLogger, type Logger } from './lib/logger.ts';
import { createMetrics, type Metrics } from './lib/metrics.ts';
import { createProviderRegistry } from './providers/registry.ts';
import type { ProviderRegistry } from './providers/types.ts';
import { createConsentRepository, type ConsentRepository } from './repositories/consents.ts';
import { createJobRepository, type JobRepository } from './repositories/jobs.ts';
import { createOperationsRepository, type OperationsRepository } from './repositories/operations.ts';
import { createParticipantRepository, type ParticipantRepository } from './repositories/participants.ts';
import { createProjectRepository, type ProjectRepository } from './repositories/projects.ts';
import {
  createEvidenceRepository,
  createFindingRepository,
  type EvidenceRepository,
  type FindingRepository,
} from './repositories/research.ts';

export interface Repositories {
  readonly projects: ProjectRepository;
  readonly jobs: JobRepository;
  readonly consents: ConsentRepository;
  readonly participants: ParticipantRepository;
  readonly evidence: EvidenceRepository;
  readonly findings: FindingRepository;
  readonly ops: OperationsRepository;
}

export interface Container {
  readonly env: Env;
  readonly db: Db;
  readonly logger: Logger;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly cipher: FieldCipher;
  readonly metrics: Metrics;
  readonly repos: Repositories;
  readonly providers: ProviderRegistry;
}

export interface ContainerOverrides {
  readonly db?: Db;
  readonly logger?: Logger;
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly providers?: ProviderRegistry;
}

export function createRepositories(db: Db): Repositories {
  return Object.freeze({
    projects: createProjectRepository(db),
    jobs: createJobRepository(db),
    consents: createConsentRepository(db),
    participants: createParticipantRepository(db),
    evidence: createEvidenceRepository(db),
    findings: createFindingRepository(db),
    ops: createOperationsRepository(db),
  });
}

export function createContainer(env: Env, overrides: ContainerOverrides = {}): Container {
  const db = overrides.db ?? openDatabase(env.DATABASE_PATH);
  return Object.freeze({
    env,
    db,
    logger: overrides.logger ?? createLogger(env.LOG_LEVEL),
    clock: overrides.clock ?? systemClock,
    ids: overrides.ids ?? randomId,
    cipher: createFieldCipher(env.PII_ENCRYPTION_KEY),
    metrics: createMetrics(),
    repos: createRepositories(db),
    providers: overrides.providers ?? createProviderRegistry({ env, timeoutMs: env.PROVIDER_TIMEOUT_MS }),
  });
}
