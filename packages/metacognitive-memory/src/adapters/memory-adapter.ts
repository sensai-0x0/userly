import {
  type InnerEventRecord,
  InnerEventRecordSchema,
  type LoopLayer,
  type MetacognitiveObservation,
  MetacognitiveObservationSchema,
  type OuterThemeRecord,
  OuterThemeRecordSchema,
  type SessionMemoryRecord,
  SessionMemoryRecordSchema,
} from '../contracts.ts';
import type { MemoryAdapterBundle, ScopeFilter } from '../ports.ts';

export interface InMemoryAdapterOptions {
  maxSessionCheckpoints?: number;
}

export function createInMemoryAdapter(options: InMemoryAdapterOptions = {}): MemoryAdapterBundle {
  const maxSessionCheckpoints = options.maxSessionCheckpoints ?? 100;
  const innerEvents: InnerEventRecord[] = [];
  const innerIds = new Set<string>();
  const checkpoints: SessionMemoryRecord[] = [];
  const outerThemes: OuterThemeRecord[] = [];
  const observations: MetacognitiveObservation[] = [];
  const observationIds = new Set<string>();

  return {
    inner: {
      async appendEvent(record) {
        const parsed = InnerEventRecordSchema.parse(record);
        if (innerIds.has(parsed.id)) {
          throw new Error(`Append-only violation: inner event ${parsed.id} already exists`);
        }
        innerIds.add(parsed.id);
        innerEvents.push(parsed);
      },
      async listEvents(filter: ScopeFilter) {
        const filtered = innerEvents.filter(
          (e) =>
            e.scope === filter.scope &&
            (!filter.epochId || e.epochId === filter.epochId) &&
            (!filter.sessionId || e.sessionId === filter.sessionId),
        );
        return filter.limit ? filtered.slice(-filter.limit) : filtered;
      },
    },

    middle: {
      async putCheckpoint(record) {
        const parsed = SessionMemoryRecordSchema.parse(record);
        checkpoints.push(parsed);
        const forSession = checkpoints.filter(
          (c) => c.scope === parsed.scope && c.sessionId === parsed.sessionId,
        );
        if (forSession.length > maxSessionCheckpoints) {
          const oldest = forSession[0]!;
          const idx = checkpoints.indexOf(oldest);
          if (idx >= 0) checkpoints.splice(idx, 1);
        }
      },
      async getLatestCheckpoint(scope, sessionId) {
        for (let i = checkpoints.length - 1; i >= 0; i--) {
          const c = checkpoints[i]!;
          if (c.scope === scope && c.sessionId === sessionId) return c;
        }
        return null;
      },
      async listCheckpoints(filter: ScopeFilter) {
        const filtered = checkpoints.filter(
          (c) =>
            c.scope === filter.scope &&
            (!filter.epochId || c.epochId === filter.epochId) &&
            (!filter.sessionId || c.sessionId === filter.sessionId),
        );
        return filter.limit ? filtered.slice(-filter.limit) : filtered;
      },
      async pruneExpired(nowIso) {
        const now = Date.parse(nowIso);
        let removed = 0;
        for (let i = checkpoints.length - 1; i >= 0; i--) {
          const exp = checkpoints[i]!.expiresAt;
          if (exp && Date.parse(exp) <= now) {
            checkpoints.splice(i, 1);
            removed++;
          }
        }
        return removed;
      },
    },

    outer: {
      async appendTheme(record) {
        const parsed = OuterThemeRecordSchema.parse(record);
        if (parsed.status === 'validated') {
          throw new Error(
            'Epistemic boundary violation: outer loop cannot directly append validated themes',
          );
        }
        const duplicate = outerThemes.find(
          (t) => t.id === parsed.id && t.version === parsed.version,
        );
        if (duplicate) {
          throw new Error(
            `Append-only violation: outer theme ${parsed.id}@v${parsed.version} already exists`,
          );
        }
        outerThemes.push(parsed);
      },
      async listThemes(scope, themeKey) {
        return outerThemes.filter(
          (t) => t.scope === scope && (!themeKey || t.themeKey === themeKey),
        );
      },
    },

    observations: {
      async appendObservation(record) {
        const parsed = MetacognitiveObservationSchema.parse(record);
        if (observationIds.has(parsed.id)) {
          throw new Error(`Append-only violation: observation ${parsed.id} already exists`);
        }
        observationIds.add(parsed.id);
        observations.push(parsed);
      },
      async queryObservations(filter: ScopeFilter & { layer?: LoopLayer }) {
        const filtered = observations.filter(
          (o) =>
            o.scope === filter.scope &&
            (!filter.epochId || o.epochId === filter.epochId) &&
            (!filter.sessionId || o.sessionId === filter.sessionId) &&
            (!filter.layer || o.layer === filter.layer),
        );
        return filter.limit ? filtered.slice(-filter.limit) : filtered;
      },
    },
  };
}
