import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  computeLoopStats,
  createPathwayInvoker,
  createPostgresAdapterBundle,
  detectCrossLoopPatterns,
  evaluatePathwayMatrix,
  extractEpochFeatures,
  SCHEMA_VERSION,
  type MetacognitiveObservation,
  type SessionMemoryRecord,
  type SqlQueryExecutor,
  type ThreatModel,
} from '../src/index.ts';

const NOW = '2026-12-08T00:00:00.000Z';
const THREAT_MODEL: ThreatModel = {
  id: 'tm-1',
  version: 1,
  criticalTags: ['data_leak'],
  concerningTags: ['stall'],
  interestingTags: ['novel'],
  sunkCostStepThreshold: 3,
  sunkCostFailureThreshold: 2,
};

describe('PathwayInvoker PASS / HOLD / BLOCK gating', () => {
  test('returns HOLD without human approval, PASS with valid approval, and BLOCK for unregistered action', async () => {
    const evaluation = evaluatePathwayMatrix(
      {
        id: 'evt-crit',
        scope: 'userly',
        sessionId: 's-1',
        epochId: 'ep-1',
        occurredAt: NOW,
        tags: ['data_leak'],
        summary: 'Critical leak tag',
        evidenceDigest: 'sha256:crit',
        sunkCost: { stepsInvested: 1, consecutiveFailures: 1, marginalGainRatio: 0.5, priorPivotsInSession: 0 },
      },
      THREAT_MODEL,
    );

    const invoker = createPathwayInvoker<{ note: string }, string>({
      escalate: ({ context }) => `escalated:${context.note}`,
      rollback: ({ context }) => `rolled-back:${context.note}`,
    });

    // Missing human approval -> HOLD
    const held = await invoker.invoke({ evaluation, context: { note: 't1' } });
    expect(held.verdict).toBe('HOLD');

    // Valid independent human approval -> PASS
    const passed = await invoker.invoke({
      evaluation,
      context: { note: 't1' },
      humanApproval: {
        approverId: 'human-rev-1',
        approverKind: 'human',
        approvedAction: 'escalate',
        eventId: 'evt-crit',
        approvedAt: NOW,
      },
    });
    expect(passed.verdict).toBe('PASS');
    if (passed.verdict === 'PASS') expect(passed.result).toBe('escalated:t1');

    // Alternative pathway invocation (rollback) -> PASS
    const alt = await invoker.invoke({ evaluation, action: 'rollback', context: { note: 't2' } });
    expect(alt.verdict).toBe('PASS');

    // Action not in evaluated alternatives -> BLOCK
    const blocked = await invoker.invoke({ evaluation, action: 'continue', context: { note: 't3' } });
    expect(blocked.verdict).toBe('BLOCK');
  });
});

describe('Edge cases: pivot_thrashing, sunkCostTrapFlag, Postgres bundle, eval catalog', () => {
  test('detects pivot_thrashing pattern when session oscillates', () => {
    const checkpoints: SessionMemoryRecord[] = [1, 2, 3, 4].map((i) => ({
      schemaVersion: SCHEMA_VERSION,
      id: `chk-${i}`,
      scope: 'userly',
      sessionId: 's-1',
      epochId: 'ep-1',
      layer: 'middle',
      version: i,
      activePathway: i <= 3 ? 'pivot' : 'continue',
      phase: 'pivoting',
      eventIds: [],
      checkpointSummary: `chk ${i}`,
      createdAt: NOW,
      expiresAt: null,
    }));
    const stats = computeLoopStats({
      scope: 'userly',
      epochId: 'ep-1',
      innerEvents: [],
      checkpoints,
      outerThemes: [],
    });
    const patterns = detectCrossLoopPatterns({
      innerEvents: [],
      checkpoints,
      outerThemes: [],
      stats,
    });
    expect(patterns.map((p) => p.code)).toContain('pivot_thrashing');
  });

  test('sets sunkCostTrapFlag = 1 when meanSunkCostRisk >= 0.6 and no pivots occur', () => {
    const obs: MetacognitiveObservation[] = [1, 2].map((i) => ({
      id: `obs-${i}`,
      schemaVersion: SCHEMA_VERSION,
      scope: 'userly',
      sessionId: 's-1',
      epochId: 'ep-trap',
      layer: 'inner',
      version: 1,
      classification: 'concerning',
      severity: 'high',
      pathwayAction: 'continue',
      sunkCostRisk: 0.8,
      epistemicStatus: 'provisional',
      evidenceDigest: `sha256:o${i}`,
      numericFeatures: {},
      metadata: {},
      observedAt: NOW,
    }));
    const rows = extractEpochFeatures(obs);
    expect(rows.length).toBe(1);
    expect(rows[0]!.sunkCostTrapFlag).toBe(1);
  });

  test('createPostgresAdapterBundle parameterizes all 4 ports and enforces epistemic boundary', async () => {
    const sqls: string[] = [];
    const executor: SqlQueryExecutor = {
      async query(sql) {
        sqls.push(sql);
        return { rows: [] };
      },
    };
    const pg = createPostgresAdapterBundle({ executor });
    await pg.inner.listEvents({ scope: 'userly', epochId: 'ep-1' });
    await pg.middle.listCheckpoints({ scope: 'userly', sessionId: 's-1' });
    await pg.outer.listThemes('userly');
    await pg.observations.queryObservations({ scope: 'userly' });
    expect(sqls.some((s) => s.includes('metacognitive_inner_events'))).toBe(true);
    expect(sqls.some((s) => s.includes('metacognitive_session_checkpoints'))).toBe(true);
    expect(sqls.some((s) => s.includes('metacognitive_outer_themes'))).toBe(true);
    expect(sqls.some((s) => s.includes('"Metacognitive_observations"'))).toBe(true);

    await expect(
      pg.outer.appendTheme({
        schemaVersion: SCHEMA_VERSION,
        id: 'th-bad',
        scope: 'userly',
        layer: 'outer',
        version: 1,
        themeKey: 'k',
        interpretation: 'No self validation',
        status: 'validated',
        supportingRefs: [],
        counterevidenceRefs: [],
        supersedesId: null,
        epochIds: ['ep-1'],
        createdAt: NOW,
      }),
    ).rejects.toThrow('Epistemic boundary violation');
  });

  test('eval catalog entries resolve to existing test files', () => {
    const pkgRoot = join(import.meta.dir, '..');
    const catalog = JSON.parse(readFileSync(join(pkgRoot, 'evals/catalog.json'), 'utf8')) as {
      evals: Array<{ id: string; testFile: string }>;
    };
    expect(catalog.evals.length).toBe(10);
    for (const ev of catalog.evals) {
      expect(existsSync(join(pkgRoot, ev.testFile))).toBe(true);
    }
  });
});
