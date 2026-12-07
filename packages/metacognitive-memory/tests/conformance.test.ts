import { describe, expect, test } from 'bun:test';
import {
  createInMemoryAdapter,
  createSqliteAdapter,
  SCHEMA_VERSION,
  type MemoryAdapterBundle,
} from '../src/index.ts';

const NOW = '2026-12-08T00:00:00.000Z';
const PAST = '2026-12-07T23:00:00.000Z';
const FUTURE = '2026-12-08T02:00:00.000Z';

function runConformanceSuite(
  name: string,
  factory: () => { bundle: MemoryAdapterBundle; cleanup?: () => void },
) {
  describe(`Port conformance: ${name}`, () => {
    test('enforces append-only inner events and scope isolation', async () => {
      const { bundle, cleanup } = factory();
      try {
        const evt = {
          schemaVersion: SCHEMA_VERSION,
          id: 'e-1',
          scope: 'scope-a',
          sessionId: 's-1',
          epochId: 'ep-1',
          occurredAt: NOW,
          tags: ['stall'],
          summary: 'Event A',
          evidenceDigest: 'sha256:a',
          sunkCost: { stepsInvested: 1, consecutiveFailures: 0, marginalGainRatio: 0.9, priorPivotsInSession: 0 },
          layer: 'inner' as const,
          classification: 'concerning' as const,
          severity: 'medium' as const,
          sunkCostRisk: 0.3,
        };
        await bundle.inner.appendEvent(evt);
        await expect(bundle.inner.appendEvent(evt)).rejects.toThrow('Append-only violation');

        expect((await bundle.inner.listEvents({ scope: 'scope-a' })).length).toBe(1);
        expect((await bundle.inner.listEvents({ scope: 'scope-b' })).length).toBe(0);
      } finally {
        cleanup?.();
      }
    });

    test('enforces middle-loop bounded capacity and TTL pruning', async () => {
      const { bundle, cleanup } = factory();
      try {
        for (const [idx, exp] of [
          [1, PAST],
          [2, FUTURE],
          [3, FUTURE],
        ] as const) {
          await bundle.middle.putCheckpoint({
            schemaVersion: SCHEMA_VERSION,
            id: `chk-${idx}`,
            scope: 'scope-a',
            sessionId: 's-1',
            epochId: 'ep-1',
            layer: 'middle',
            version: idx,
            activePathway: 'continue',
            phase: 'monitoring',
            eventIds: [`e-${idx}`],
            checkpointSummary: `Checkpoint ${idx}`,
            createdAt: NOW,
            expiresAt: exp,
          });
        }
        // Capacity cap is 2, so chk-1 was evicted; add an expired one to test pruneExpired
        const remaining = await bundle.middle.listCheckpoints({ scope: 'scope-a', sessionId: 's-1' });
        expect(remaining.length).toBe(2);
        expect(remaining[1]!.id).toBe('chk-3');

        await bundle.middle.putCheckpoint({
          schemaVersion: SCHEMA_VERSION,
          id: 'chk-exp',
          scope: 'scope-a',
          sessionId: 's-2',
          epochId: 'ep-1',
          layer: 'middle',
          version: 1,
          activePathway: 'hedge',
          phase: 'evaluating',
          eventIds: [],
          checkpointSummary: 'Expired',
          createdAt: PAST,
          expiresAt: PAST,
        });
        expect(await bundle.middle.pruneExpired(NOW)).toBe(1);
        expect(await bundle.middle.getLatestCheckpoint('scope-a', 's-2')).toBeNull();
      } finally {
        cleanup?.();
      }
    });

    test('enforces outer-loop epistemic boundary and append-only versions', async () => {
      const { bundle, cleanup } = factory();
      try {
        await expect(
          bundle.outer.appendTheme({
            schemaVersion: SCHEMA_VERSION,
            id: 'th-1',
            scope: 'scope-a',
            layer: 'outer',
            version: 1,
            themeKey: 'k',
            interpretation: 'Cannot self-validate',
            status: 'validated',
            supportingRefs: ['e-1'],
            counterevidenceRefs: [],
            supersedesId: null,
            epochIds: ['ep-1'],
            createdAt: NOW,
          }),
        ).rejects.toThrow('Epistemic boundary violation');

        const provisional = {
          schemaVersion: SCHEMA_VERSION,
          id: 'th-1',
          scope: 'scope-a',
          layer: 'outer' as const,
          version: 1,
          themeKey: 'k',
          interpretation: 'Provisional theme',
          status: 'provisional' as const,
          supportingRefs: ['e-1'],
          counterevidenceRefs: [],
          supersedesId: null,
          epochIds: ['ep-1'],
          createdAt: NOW,
        };
        await bundle.outer.appendTheme(provisional);
        await expect(bundle.outer.appendTheme(provisional)).rejects.toThrow('Append-only violation');
        expect((await bundle.outer.listThemes('scope-a', 'k')).length).toBe(1);
      } finally {
        cleanup?.();
      }
    });

    test('enforces append-only observations and layer filtering', async () => {
      const { bundle, cleanup } = factory();
      try {
        const obs = {
          id: 'obs-1',
          schemaVersion: SCHEMA_VERSION,
          scope: 'scope-a',
          sessionId: 's-1',
          epochId: 'ep-1',
          layer: 'inner' as const,
          version: 1,
          classification: 'interesting' as const,
          severity: 'low' as const,
          pathwayAction: 'hedge' as const,
          sunkCostRisk: 0.2,
          epistemicStatus: 'provisional' as const,
          evidenceDigest: 'sha256:o1',
          numericFeatures: { sunk_cost_risk: 0.2 },
          metadata: {},
          observedAt: NOW,
        };
        await bundle.observations.appendObservation(obs);
        await expect(bundle.observations.appendObservation(obs)).rejects.toThrow(
          'Append-only violation',
        );
        expect((await bundle.observations.queryObservations({ scope: 'scope-a', layer: 'inner' })).length).toBe(1);
        expect((await bundle.observations.queryObservations({ scope: 'scope-a', layer: 'outer' })).length).toBe(0);
      } finally {
        cleanup?.();
      }
    });
  });
}

runConformanceSuite('InMemoryAdapter', () => ({
  bundle: createInMemoryAdapter({ maxSessionCheckpoints: 2 }),
}));

runConformanceSuite('SqliteAdapter (bun:sqlite :memory:)', () => {
  const adapter = createSqliteAdapter({ filename: ':memory:', maxSessionCheckpoints: 2 });
  return { bundle: adapter, cleanup: () => adapter.close() };
});
