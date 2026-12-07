import { describe, expect, test } from 'bun:test';
import {
  createInMemoryAdapter,
  createInitialState,
  createPostgresObservationAdapter,
  evaluatePathwayMatrix,
  reduceMetacognitiveState,
  SCHEMA_VERSION,
  type InnerEventInput,
  type SqlQueryExecutor,
  type ThreatModel,
} from '../src/index.ts';

const THREAT_MODEL: ThreatModel = {
  id: 'tm-default',
  version: 1,
  criticalTags: ['data_leak', 'auth_bypass'],
  concerningTags: ['loop_stall', 'schema_drift'],
  interestingTags: ['novel_pattern'],
  sunkCostStepThreshold: 4,
  sunkCostFailureThreshold: 2,
};

const NOW = '2026-12-07T12:00:00.000Z';

function makeEvent(overrides: Partial<InnerEventInput> = {}): InnerEventInput {
  return {
    id: 'evt-1',
    scope: 'proj-alpha',
    sessionId: 'sess-1',
    epochId: 'epoch-1',
    occurredAt: NOW,
    tags: [],
    summary: 'Synthetic test event',
    evidenceDigest: 'sha256:abc123',
    sunkCost: {
      stepsInvested: 1,
      consecutiveFailures: 0,
      marginalGainRatio: 0.8,
      priorPivotsInSession: 0,
    },
    ...overrides,
  };
}

describe('Pathway matrix', () => {
  test('escalates on critical threat tag and surfaces rollback alternative', () => {
    const res = evaluatePathwayMatrix(makeEvent({ tags: ['data_leak'] }), THREAT_MODEL);
    expect(res.classification).toBe('concerning');
    expect(res.severity).toBe('critical');
    expect(res.recommended).toBe('escalate');
    expect(res.alternatives.map((a) => a.action)).toContain('rollback');
    expect(res.alternatives[0]!.requiresHumanApproval).toBe(true);
  });

  test('pivots when concerning signal coincides with high sunk-cost risk', () => {
    const res = evaluatePathwayMatrix(
      makeEvent({
        tags: ['loop_stall'],
        sunkCost: {
          stepsInvested: 4,
          consecutiveFailures: 2,
          marginalGainRatio: 0.1,
          priorPivotsInSession: 0,
        },
      }),
      THREAT_MODEL,
    );
    expect(res.sunkCostRisk).toBeGreaterThanOrEqual(0.9);
    expect(res.recommended).toBe('pivot');
  });

  test('hedges on interesting signal with low sunk cost and continues on neutral', () => {
    const interesting = evaluatePathwayMatrix(makeEvent({ tags: ['novel_pattern'] }), THREAT_MODEL);
    expect(interesting.recommended).toBe('hedge');

    const neutral = evaluatePathwayMatrix(makeEvent({ tags: [] }), THREAT_MODEL);
    expect(neutral.recommended).toBe('continue');
  });
});

describe('Deterministic state machine', () => {
  test('enforces legal transitions, revision CAS, idempotency, and sunk-cost reset on pivot', () => {
    const s0 = createInitialState({ scope: 'proj-alpha', sessionId: 'sess-1', epochId: 'epoch-1' });

    const illegal = reduceMetacognitiveState(s0, {
      idempotencyKey: 'k-bad',
      expectedRevision: 0,
      targetPhase: 'pivoting',
      action: 'pivot',
      eventId: null,
      failureObserved: false,
      reason: 'Skip monitoring',
      at: NOW,
    });
    expect(illegal.ok).toBe(false);
    if (!illegal.ok) expect(illegal.code).toBe('ILLEGAL_TRANSITION');

    const r1 = reduceMetacognitiveState(s0, {
      idempotencyKey: 'k-1',
      expectedRevision: 0,
      targetPhase: 'monitoring',
      action: 'continue',
      eventId: 'evt-1',
      failureObserved: true,
      reason: 'Start monitoring',
      at: NOW,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) throw new Error('expected ok');
    expect(r1.state.revision).toBe(1);
    expect(r1.state.consecutiveFailures).toBe(1);

    // Idempotent replay
    const replay = reduceMetacognitiveState(r1.state, {
      idempotencyKey: 'k-1',
      expectedRevision: 0,
      targetPhase: 'monitoring',
      action: 'continue',
      eventId: 'evt-1',
      failureObserved: true,
      reason: 'Start monitoring',
      at: NOW,
    });
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(replay.replayed).toBe(true);

    // Stale revision rejected
    const stale = reduceMetacognitiveState(r1.state, {
      idempotencyKey: 'k-2',
      expectedRevision: 0,
      targetPhase: 'evaluating',
      action: 'hedge',
      eventId: 'evt-2',
      failureObserved: false,
      reason: 'Stale write',
      at: NOW,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.code).toBe('REVISION_CONFLICT');

    // Evaluating -> pivoting resets sunk cost counters
    const r2 = reduceMetacognitiveState(r1.state, {
      idempotencyKey: 'k-2',
      expectedRevision: 1,
      targetPhase: 'evaluating',
      action: 'hedge',
      eventId: 'evt-2',
      failureObserved: true,
      reason: 'Evaluate signal',
      at: NOW,
    });
    if (!r2.ok) throw new Error('expected ok');
    const r3 = reduceMetacognitiveState(r2.state, {
      idempotencyKey: 'k-3',
      expectedRevision: 2,
      targetPhase: 'pivoting',
      action: 'pivot',
      eventId: 'evt-2',
      failureObserved: false,
      reason: 'Break sunk-cost trap',
      at: NOW,
    });
    if (!r3.ok) throw new Error('expected ok');
    expect(r3.state.sunkCostSteps).toBe(0);
    expect(r3.state.consecutiveFailures).toBe(0);
    expect(r3.state.pivotCount).toBe(1);
  });
});

describe('Storage ports & adapters', () => {
  test('in-memory adapter enforces append-only, epistemic boundary, and TTL pruning', async () => {
    const store = createInMemoryAdapter({ maxSessionCheckpoints: 2 });

    await expect(
      store.outer.appendTheme({
        schemaVersion: SCHEMA_VERSION,
        id: 'theme-1',
        scope: 'proj-alpha',
        layer: 'outer',
        version: 1,
        themeKey: 'sunk-cost',
        interpretation: 'Self-validating should fail',
        status: 'validated',
        supportingRefs: ['evt-1'],
        counterevidenceRefs: [],
        supersedesId: null,
        epochIds: ['epoch-1'],
        createdAt: NOW,
      }),
    ).rejects.toThrow('Epistemic boundary violation');

    await store.middle.putCheckpoint({
      schemaVersion: SCHEMA_VERSION,
      id: 'chk-1',
      scope: 'proj-alpha',
      sessionId: 'sess-1',
      epochId: 'epoch-1',
      layer: 'middle',
      version: 1,
      activePathway: 'continue',
      phase: 'monitoring',
      eventIds: ['evt-1'],
      checkpointSummary: 'Expired checkpoint',
      createdAt: NOW,
      expiresAt: '2026-12-07T11:00:00.000Z',
    });
    expect(await store.middle.pruneExpired(NOW)).toBe(1);
    expect(await store.middle.getLatestCheckpoint('proj-alpha', 'sess-1')).toBeNull();
  });

  test('configurable Postgres adapter parameterizes Metacognitive_observations queries', async () => {
    const calls: { sql: string; params?: readonly unknown[] }[] = [];
    const executor: SqlQueryExecutor = {
      async query(sql, params) {
        calls.push({ sql, params });
        return { rows: [] };
      },
    };

    expect(() =>
      createPostgresObservationAdapter({ executor, tableName: 'bad; DROP TABLE x' }),
    ).toThrow('Unsafe SQL table identifier');

    const pg = createPostgresObservationAdapter({ executor });
    await pg.appendObservation({
      id: 'obs-1',
      schemaVersion: SCHEMA_VERSION,
      scope: 'proj-alpha',
      sessionId: 'sess-1',
      epochId: 'epoch-1',
      layer: 'inner',
      version: 1,
      classification: 'concerning',
      severity: 'high',
      pathwayAction: 'pivot',
      sunkCostRisk: 0.85,
      epistemicStatus: 'provisional',
      evidenceDigest: 'sha256:abc123',
      numericFeatures: { sunk_cost_risk: 0.85, steps_invested: 4 },
      metadata: { threatModelId: 'tm-default' },
      observedAt: NOW,
    });

    expect(calls[0]!.sql).toContain('INSERT INTO "Metacognitive_observations"');
    expect(calls[0]!.params?.[0]).toBe('obs-1');

    await pg.queryObservations({ scope: 'proj-alpha', epochId: 'epoch-1', layer: 'inner' });
    expect(calls[1]!.sql).toContain('FROM "Metacognitive_observations"');
    expect(calls[1]!.params).toEqual(['proj-alpha', 'epoch-1', 'inner']);
  });
});
