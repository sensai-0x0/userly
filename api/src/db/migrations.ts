// Forward-only schema migrations. Never edit an applied migration; append a new version.
export interface Migration {
  readonly version: number;
  readonly sql: string;
}

export const migrations: readonly Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phase TEXT NOT NULL,
        state TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE consents (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        participant_id TEXT NOT NULL,
        purposes TEXT NOT NULL,
        granted INTEGER NOT NULL,
        recorded_at TEXT NOT NULL,
        recorded_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX consents_participant ON consents(project_id, participant_id, created_at);

      CREATE TABLE participants (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        email_hash TEXT,
        email_encrypted TEXT,
        name_encrypted TEXT,
        consent_id TEXT NOT NULL REFERENCES consents(id),
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX participants_email ON participants(project_id, email_hash) WHERE email_hash IS NOT NULL;

      CREATE TABLE resources (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        provider TEXT NOT NULL,
        kind TEXT NOT NULL,
        external_id TEXT,
        participant_id TEXT,
        job_id TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX resources_external ON resources(provider, external_id);
      CREATE INDEX resources_participant ON resources(project_id, participant_id);

      CREATE TABLE jobs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        kind TEXT NOT NULL,
        provider TEXT,
        state TEXT NOT NULL,
        payload TEXT NOT NULL,
        depends_on TEXT NOT NULL DEFAULT '[]',
        attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL,
        run_after TEXT NOT NULL,
        lease_until TEXT,
        error TEXT,
        result_id TEXT,
        actor_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX jobs_project ON jobs(project_id, created_at, id);
      CREATE INDEX jobs_runnable ON jobs(state, run_after);

      CREATE TABLE evidence (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        source_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        participant_id TEXT,
        content TEXT NOT NULL,
        consent_id TEXT NOT NULL REFERENCES consents(id),
        captured_at TEXT NOT NULL,
        job_id TEXT,
        redacted_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX evidence_source ON evidence(project_id, provider, source_id);
      CREATE INDEX evidence_page ON evidence(project_id, created_at, id);

      CREATE TABLE findings (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        claim TEXT NOT NULL,
        evidence_ids TEXT NOT NULL,
        status TEXT NOT NULL,
        author_id TEXT NOT NULL,
        job_id TEXT,
        reviewed_by TEXT,
        review_reason TEXT,
        reviewed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX findings_page ON findings(project_id, created_at, id);

      CREATE TABLE idempotency_keys (
        scope TEXT NOT NULL,
        key TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        status INTEGER,
        response_body TEXT,
        response_headers TEXT,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        PRIMARY KEY (scope, key)
      );
      CREATE INDEX idempotency_expiry ON idempotency_keys(expires_at);

      CREATE TABLE webhook_events (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        dedupe_key TEXT NOT NULL,
        event_type TEXT,
        external_id TEXT,
        project_id TEXT,
        payload TEXT NOT NULL,
        status TEXT NOT NULL,
        received_at TEXT NOT NULL,
        processed_at TEXT,
        UNIQUE (provider, dedupe_key)
      );

      CREATE TABLE audit_events (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        project_id TEXT,
        target_id TEXT,
        timestamp TEXT NOT NULL,
        trace_id TEXT
      );
      CREATE INDEX audit_page ON audit_events(timestamp, id);

      CREATE TABLE evaluations (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        job_id TEXT NOT NULL,
        verdicts TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE integration_status (
        provider TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        checked_at TEXT NOT NULL
      );
    `,
  },
];
