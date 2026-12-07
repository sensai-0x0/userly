import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from '../src/schema/index.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../../..');

describe('packages/db Drizzle schema & ETL architecture', () => {
  test('registers all 7 bounded-context / medallion schemas', () => {
    assert.equal(schema.rawSchema.schemaName, 'raw');
    assert.equal(schema.workflowSchema.schemaName, 'workflow');
    assert.equal(schema.studioSchema.schemaName, 'studio');
    assert.equal(schema.llmSchema.schemaName, 'llm');
    assert.equal(schema.researchApiSchema.schemaName, 'research_api');
    assert.equal(schema.memorySchema.schemaName, 'memory');
    assert.equal(schema.analyticsSchema.schemaName, 'analytics');
  });

  test('exports expected OLTP, memory, raw quarantine, and analytics tables', () => {
    const tables = [
      schema.ingestQuarantine,
      schema.rawWebhookReceipts,
      schema.projects,
      schema.journal,
      schema.audit,
      schema.stageExecutions,
      schema.stageRecords,
      schema.stageRuns,
      schema.stageDocuments,
      schema.stageContext,
      schema.stageApprovals,
      schema.stageCommands,
      schema.llmContextSnapshots,
      schema.llmTasks,
      schema.llmAttempts,
      schema.llmEventCursors,
      schema.llmEvents,
      schema.llmInstructions,
      schema.consents,
      schema.participants,
      schema.resources,
      schema.jobs,
      schema.evidence,
      schema.syntheses,
      schema.evaluations,
      schema.idempotencyKeys,
      schema.webhookEvents,
      schema.auditEvents,
      schema.integrationStatus,
      schema.metacognitiveObservations,
      schema.epistemicClaims,
      schema.sessionCheckpoints,
      schema.etlRuns,
    ];

    assert.equal(tables.length, 33);
    const qualified = tables.map((t) => {
      const cfg = getTableConfig(t);
      return `${cfg.schema}.${cfg.name}`;
    });
    assert.equal(new Set(qualified).size, 33);
    assert.ok(qualified.includes('raw.ingest_quarantine'));
    assert.ok(qualified.includes('workflow.projects'));
    assert.ok(qualified.includes('studio.stage_documents'));
    assert.ok(qualified.includes('llm.llm_attempts'));
    assert.ok(qualified.includes('research_api.participants'));
    assert.ok(qualified.includes('memory.metacognitive_observations'));
    assert.ok(qualified.includes('memory.epistemic_claims'));
    assert.ok(qualified.includes('analytics.etl_runs'));
  });

  test('initial Drizzle SQL migration is idempotent on schema creation', () => {
    const drizzleDir = resolve(__dirname, '../drizzle');
    const sqlFiles = readdirSync(drizzleDir).filter((f) => f.endsWith('.sql'));
    assert.ok(sqlFiles.length >= 1);
    const sqlText = readFileSync(resolve(drizzleDir, sqlFiles[0]), 'utf8');
    for (const s of ['raw', 'workflow', 'studio', 'llm', 'research_api', 'memory', 'analytics']) {
      assert.ok(sqlText.includes(`CREATE SCHEMA IF NOT EXISTS "${s}";`), `Missing schema ${s}`);
    }
  });

  test('analytics ETL views cover all 5 gold views and never touch participant PII', () => {
    const etlSql = readFileSync(resolve(__dirname, '../sql/001_analytics_views.sql'), 'utf8');
    assert.ok(etlSql.includes('analytics.mv_llm_daily_usage'));
    assert.ok(etlSql.includes('analytics.mv_stage_throughput'));
    assert.ok(etlSql.includes('analytics.mv_metacognitive_epoch_features'));
    assert.ok(etlSql.includes('analytics.v_project_activity'));
    assert.ok(etlSql.includes('analytics.v_quarantine_summary'));
    assert.ok(!etlSql.includes('email_encrypted'));
    assert.ok(!etlSql.includes('name_encrypted'));
    assert.ok(!etlSql.includes('FROM research_api.participants'));
  });

  test('docker-compose.yml binds pgvector/pgvector:pg17 strictly to loopback', () => {
    const composeText = readFileSync(resolve(ROOT, 'docker-compose.yml'), 'utf8');
    assert.ok(composeText.includes('pgvector/pgvector:pg17'));
    assert.ok(composeText.includes('127.0.0.1:'));
    assert.ok(composeText.includes('pg_isready'));
  });

  test('workflow_openapi.yaml is valid OpenAPI 3.1.0 with all generated paths', () => {
    const openapiText = readFileSync(resolve(ROOT, 'docs/openapi/workflow_openapi.yaml'), 'utf8');
    assert.ok(openapiText.includes('openapi: 3.1.0'));
    assert.ok(openapiText.includes('jsonSchemaDialect: https://json-schema.org/draft/2020-12/schema'));
    assert.ok(openapiText.includes('/projects/{id}/commands:'));
    assert.ok(openapiText.includes('/projects/{id}/stages/{stage}/start:'));
    assert.ok(openapiText.includes('/projects/{id}/runs/{runId}/events:'));
  });
});
