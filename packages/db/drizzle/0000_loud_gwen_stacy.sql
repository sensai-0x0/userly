CREATE SCHEMA IF NOT EXISTS "raw";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "workflow";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "studio";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "llm";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "research_api";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "memory";
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "analytics";
--> statement-breakpoint
CREATE TABLE "raw"."ingest_quarantine" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"project_id" text,
	"source_system" text NOT NULL,
	"source_schema_version" text NOT NULL,
	"source_ref" text NOT NULL,
	"disposition" text NOT NULL,
	"reason_code" text NOT NULL,
	"payload_digest" text NOT NULL,
	"unmapped_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"raw_payload" jsonb NOT NULL,
	"acquired_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raw"."raw_webhook_receipts" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"event_type" text,
	"headers_redacted" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow"."audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"actor" text NOT NULL,
	"phase" text NOT NULL,
	"action" text NOT NULL,
	"status" text NOT NULL,
	"code" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow"."journal" (
	"project_id" text NOT NULL,
	"revision" integer NOT NULL,
	"key" text NOT NULL,
	"body" jsonb NOT NULL,
	"committed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_project_id_revision_pk" PRIMARY KEY("project_id","revision")
);
--> statement-breakpoint
CREATE TABLE "workflow"."projects" (
	"id" text PRIMARY KEY NOT NULL,
	"revision" integer NOT NULL,
	"mode" text DEFAULT 'fixture' NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_approvals" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"stage" text NOT NULL,
	"revision" integer NOT NULL,
	"actor" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_commands" (
	"project_id" text NOT NULL,
	"key" text NOT NULL,
	"actor" text NOT NULL,
	"digest" text NOT NULL,
	"response" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stage_commands_project_id_key_pk" PRIMARY KEY("project_id","key")
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_context" (
	"project_id" text NOT NULL,
	"key" text NOT NULL,
	"version" integer NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stage_context_project_id_key_version_pk" PRIMARY KEY("project_id","key","version")
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_documents" (
	"project_id" text NOT NULL,
	"stage" text NOT NULL,
	"revision" integer NOT NULL,
	"reason" text DEFAULT 'generated' NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stage_documents_project_id_stage_revision_pk" PRIMARY KEY("project_id","stage","revision")
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_executions" (
	"project_id" text NOT NULL,
	"stage" text NOT NULL,
	"revision" integer NOT NULL,
	"state" text NOT NULL,
	"body" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stage_executions_project_id_stage_pk" PRIMARY KEY("project_id","stage")
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_records" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"body" jsonb NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "studio"."stage_runs" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"project_id" text NOT NULL,
	"stage" text NOT NULL,
	"status" text NOT NULL,
	"body" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_attempts" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"attempt_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"status" text NOT NULL,
	"day" text NOT NULL,
	"billed" bigint DEFAULT 0 NOT NULL,
	"held" bigint DEFAULT 0 NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_attempts_tenant_id_project_id_task_id_sequence_pk" PRIMARY KEY("tenant_id","project_id","task_id","sequence")
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_context_snapshots" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"digest" text NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_context_snapshots_tenant_id_project_id_digest_pk" PRIMARY KEY("tenant_id","project_id","digest")
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_event_cursors" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"run_id" text NOT NULL,
	"sequence" integer NOT NULL,
	CONSTRAINT "llm_event_cursors_tenant_id_project_id_run_id_pk" PRIMARY KEY("tenant_id","project_id","run_id")
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_events" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"run_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"event_key" text NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_events_tenant_id_project_id_run_id_sequence_pk" PRIMARY KEY("tenant_id","project_id","run_id","sequence")
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_instructions" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"run_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"instruction_id" text NOT NULL,
	"request_key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"queued_at_ms" bigint NOT NULL,
	"status" text NOT NULL,
	"task_id" text,
	"body" jsonb,
	CONSTRAINT "llm_instructions_tenant_id_project_id_run_id_sequence_pk" PRIMARY KEY("tenant_id","project_id","run_id","sequence")
);
--> statement-breakpoint
CREATE TABLE "llm"."llm_tasks" (
	"tenant_id" text NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"owner_kind" text NOT NULL,
	"owner_id" text NOT NULL,
	"request_key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"body" jsonb NOT NULL,
	"context_digest" text NOT NULL,
	"deadline_ms" bigint NOT NULL,
	"artifact_ref" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_tasks_tenant_id_project_id_task_id_pk" PRIMARY KEY("tenant_id","project_id","task_id")
);
--> statement-breakpoint
CREATE TABLE "research_api"."audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"actor_id" text NOT NULL,
	"project_id" text,
	"target_id" text,
	"timestamp" timestamp with time zone NOT NULL,
	"trace_id" text
);
--> statement-breakpoint
CREATE TABLE "research_api"."consents" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"participant_id" text NOT NULL,
	"purposes" jsonb NOT NULL,
	"granted" boolean NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"recorded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."evaluations" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"synthesis_id" text NOT NULL,
	"job_id" text NOT NULL,
	"verdicts" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."evidence" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"source_id" text NOT NULL,
	"provider" text NOT NULL,
	"participant_id" text,
	"content" text NOT NULL,
	"consent_id" text NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"job_id" text,
	"redacted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."idempotency_keys" (
	"scope" text NOT NULL,
	"key" text NOT NULL,
	"request_hash" text NOT NULL,
	"status" integer,
	"response_body" text,
	"response_headers" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_scope_key_pk" PRIMARY KEY("scope","key")
);
--> statement-breakpoint
CREATE TABLE "research_api"."integration_status" (
	"provider" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"kind" text NOT NULL,
	"provider" text,
	"state" text NOT NULL,
	"payload" jsonb NOT NULL,
	"depends_on" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer NOT NULL,
	"run_after" timestamp with time zone NOT NULL,
	"lease_until" timestamp with time zone,
	"error" jsonb,
	"result_id" text,
	"actor_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."participants" (
	"id" text NOT NULL,
	"project_id" text NOT NULL,
	"email_hash" text,
	"email_encrypted" text,
	"name_encrypted" text,
	"consent_id" text NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "participants_project_id_id_pk" PRIMARY KEY("project_id","id")
);
--> statement-breakpoint
CREATE TABLE "research_api"."resources" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"provider" text NOT NULL,
	"kind" text NOT NULL,
	"external_id" text,
	"participant_id" text,
	"job_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."syntheses" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"job_id" text NOT NULL,
	"research_question" text NOT NULL,
	"findings" jsonb NOT NULL,
	"actor_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_api"."webhook_events" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"event_type" text,
	"external_id" text,
	"project_id" text,
	"payload" jsonb NOT NULL,
	"status" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "memory"."epistemic_claims" (
	"claim_id" text NOT NULL,
	"version" integer NOT NULL,
	"scope" text NOT NULL,
	"subject" text NOT NULL,
	"claim" text NOT NULL,
	"claim_type" text NOT NULL,
	"status" text NOT NULL,
	"supporting_evidence_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"counterevidence_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source_versions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"confidence" jsonb NOT NULL,
	"sample_size" integer,
	"applicability" text NOT NULL,
	"limitations" text NOT NULL,
	"supersedes_id" text,
	"owner" text NOT NULL,
	"embedding" vector(1536),
	"review_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "epistemic_claims_claim_id_version_pk" PRIMARY KEY("claim_id","version"),
	CONSTRAINT "chk_claim_version_pos" CHECK ("memory"."epistemic_claims"."version" > 0),
	CONSTRAINT "chk_claim_type" CHECK ("memory"."epistemic_claims"."claim_type" IN ('observation', 'inference', 'hypothesis', 'rule', 'verified_result')),
	CONSTRAINT "chk_claim_status" CHECK ("memory"."epistemic_claims"."status" IN ('provisional', 'supported', 'challenged', 'unknown', 'validated', 'superseded'))
);
--> statement-breakpoint
CREATE TABLE "memory"."metacognitive_observations" (
	"id" text PRIMARY KEY NOT NULL,
	"schema_version" text NOT NULL,
	"scope" text NOT NULL,
	"session_id" text NOT NULL,
	"epoch_id" text NOT NULL,
	"layer" text NOT NULL,
	"version" integer NOT NULL,
	"classification" text,
	"severity" text,
	"pathway_action" text,
	"sunk_cost_risk" double precision,
	"epistemic_status" text NOT NULL,
	"evidence_digest" text NOT NULL,
	"numeric_features" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"observed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "chk_mc_layer" CHECK ("memory"."metacognitive_observations"."layer" IN ('inner', 'middle', 'outer')),
	CONSTRAINT "chk_mc_version_pos" CHECK ("memory"."metacognitive_observations"."version" > 0),
	CONSTRAINT "chk_mc_classification" CHECK ("memory"."metacognitive_observations"."classification" IS NULL OR "memory"."metacognitive_observations"."classification" IN ('interesting', 'concerning', 'neutral')),
	CONSTRAINT "chk_mc_severity" CHECK ("memory"."metacognitive_observations"."severity" IS NULL OR "memory"."metacognitive_observations"."severity" IN ('low', 'medium', 'high', 'critical')),
	CONSTRAINT "chk_mc_pathway_action" CHECK ("memory"."metacognitive_observations"."pathway_action" IS NULL OR "memory"."metacognitive_observations"."pathway_action" IN ('continue', 'pivot', 'hedge', 'escalate', 'abstain', 'rollback')),
	CONSTRAINT "chk_mc_sunk_cost_range" CHECK ("memory"."metacognitive_observations"."sunk_cost_risk" IS NULL OR ("memory"."metacognitive_observations"."sunk_cost_risk" >= 0 AND "memory"."metacognitive_observations"."sunk_cost_risk" <= 1)),
	CONSTRAINT "chk_mc_epistemic_status" CHECK ("memory"."metacognitive_observations"."epistemic_status" IN ('provisional', 'challenged', 'validated', 'superseded', 'unknown'))
);
--> statement-breakpoint
CREATE TABLE "memory"."session_checkpoints" (
	"id" text PRIMARY KEY NOT NULL,
	"schema_version" text NOT NULL,
	"scope" text NOT NULL,
	"session_id" text NOT NULL,
	"epoch_id" text NOT NULL,
	"revision" integer NOT NULL,
	"phase" text NOT NULL,
	"active_pathway" text NOT NULL,
	"event_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checkpoint_summary" text NOT NULL,
	"state_snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "analytics"."etl_runs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"pipeline" text NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_ms" integer,
	"rows_processed" integer,
	"watermark" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "workflow"."journal" ADD CONSTRAINT "journal_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "workflow"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm"."llm_attempts" ADD CONSTRAINT "fk_llm_attempts_task" FOREIGN KEY ("tenant_id","project_id","task_id") REFERENCES "llm"."llm_tasks"("tenant_id","project_id","task_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm"."llm_tasks" ADD CONSTRAINT "fk_llm_tasks_context_snapshot" FOREIGN KEY ("tenant_id","project_id","context_digest") REFERENCES "llm"."llm_context_snapshots"("tenant_id","project_id","digest") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_api"."evaluations" ADD CONSTRAINT "evaluations_synthesis_id_syntheses_id_fk" FOREIGN KEY ("synthesis_id") REFERENCES "research_api"."syntheses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_api"."evidence" ADD CONSTRAINT "evidence_consent_id_consents_id_fk" FOREIGN KEY ("consent_id") REFERENCES "research_api"."consents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_api"."participants" ADD CONSTRAINT "participants_consent_id_consents_id_fk" FOREIGN KEY ("consent_id") REFERENCES "research_api"."consents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_raw_quarantine_scope" ON "raw"."ingest_quarantine" USING btree ("tenant_id","project_id","disposition","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_raw_quarantine_source_digest" ON "raw"."ingest_quarantine" USING btree ("tenant_id","source_system","payload_digest");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_raw_webhook_provider_dedupe" ON "raw"."raw_webhook_receipts" USING btree ("provider","dedupe_key");--> statement-breakpoint
CREATE INDEX "idx_workflow_audit_project" ON "workflow"."audit" USING btree ("project_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_workflow_journal_project_key" ON "workflow"."journal" USING btree ("project_id","key");--> statement-breakpoint
CREATE INDEX "idx_studio_stage_approvals_lookup" ON "studio"."stage_approvals" USING btree ("project_id","stage","id");--> statement-breakpoint
CREATE INDEX "idx_studio_stage_records_project" ON "studio"."stage_records" USING btree ("project_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_studio_stage_runs_run_id" ON "studio"."stage_runs" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "idx_studio_stage_runs_project" ON "studio"."stage_runs" USING btree ("project_id","seq");--> statement-breakpoint
CREATE INDEX "idx_studio_stage_runs_status" ON "studio"."stage_runs" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_llm_attempts_attempt_id" ON "llm"."llm_attempts" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "idx_llm_attempts_budget" ON "llm"."llm_attempts" USING btree ("tenant_id","day");--> statement-breakpoint
CREATE INDEX "idx_llm_attempts_active" ON "llm"."llm_attempts" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_llm_task_active_attempt" ON "llm"."llm_attempts" USING btree ("tenant_id","project_id","task_id") WHERE "llm"."llm_attempts"."status" = 'reserved';--> statement-breakpoint
CREATE UNIQUE INDEX "uq_llm_events_key" ON "llm"."llm_events" USING btree ("tenant_id","project_id","run_id","event_key");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_llm_instructions_request" ON "llm"."llm_instructions" USING btree ("tenant_id","project_id","run_id","request_key");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_llm_tasks_owner_request" ON "llm"."llm_tasks" USING btree ("tenant_id","project_id","owner_kind","owner_id","request_key");--> statement-breakpoint
CREATE INDEX "idx_rapi_audit_page" ON "research_api"."audit_events" USING btree ("timestamp","id");--> statement-breakpoint
CREATE INDEX "idx_rapi_consents_participant" ON "research_api"."consents" USING btree ("project_id","participant_id","recorded_at","created_at");--> statement-breakpoint
CREATE INDEX "idx_rapi_evaluations_project" ON "research_api"."evaluations" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_rapi_evidence_source" ON "research_api"."evidence" USING btree ("project_id","provider","source_id");--> statement-breakpoint
CREATE INDEX "idx_rapi_evidence_page" ON "research_api"."evidence" USING btree ("project_id","created_at","id");--> statement-breakpoint
CREATE INDEX "idx_rapi_evidence_participant" ON "research_api"."evidence" USING btree ("project_id","participant_id");--> statement-breakpoint
CREATE INDEX "idx_rapi_idempotency_expiry" ON "research_api"."idempotency_keys" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_rapi_jobs_project" ON "research_api"."jobs" USING btree ("project_id","created_at","id");--> statement-breakpoint
CREATE INDEX "idx_rapi_jobs_runnable" ON "research_api"."jobs" USING btree ("state","run_after");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_rapi_participants_email" ON "research_api"."participants" USING btree ("project_id","email_hash") WHERE "research_api"."participants"."email_hash" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_rapi_resources_external" ON "research_api"."resources" USING btree ("provider","external_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_rapi_resources_participant" ON "research_api"."resources" USING btree ("project_id","participant_id");--> statement-breakpoint
CREATE INDEX "idx_rapi_syntheses_project" ON "research_api"."syntheses" USING btree ("project_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_rapi_webhook_dedupe" ON "research_api"."webhook_events" USING btree ("provider","dedupe_key");--> statement-breakpoint
CREATE INDEX "idx_memory_claims_scope_subject" ON "memory"."epistemic_claims" USING btree ("scope","subject","status");--> statement-breakpoint
CREATE INDEX "idx_memory_mc_obs_scope_epoch" ON "memory"."metacognitive_observations" USING btree ("scope","epoch_id","observed_at");--> statement-breakpoint
CREATE INDEX "idx_memory_mc_obs_scope_session_layer" ON "memory"."metacognitive_observations" USING btree ("scope","session_id","layer","observed_at");--> statement-breakpoint
CREATE INDEX "idx_memory_checkpoints_scope_session" ON "memory"."session_checkpoints" USING btree ("scope","session_id","revision");--> statement-breakpoint
CREATE INDEX "idx_memory_checkpoints_expiry" ON "memory"."session_checkpoints" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_analytics_etl_runs_pipeline" ON "analytics"."etl_runs" USING btree ("pipeline","started_at");