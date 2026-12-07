import type {
  InnerEventRecord,
  LoopLayer,
  MetacognitiveObservation,
  OuterThemeRecord,
  SessionMemoryRecord,
} from './contracts.ts';

export interface ScopeFilter {
  scope: string;
  epochId?: string;
  sessionId?: string;
  limit?: number;
}

export interface InnerLoopPort {
  appendEvent(record: InnerEventRecord): Promise<void>;
  listEvents(filter: ScopeFilter): Promise<InnerEventRecord[]>;
}

export interface SessionMemoryPort {
  putCheckpoint(record: SessionMemoryRecord): Promise<void>;
  getLatestCheckpoint(scope: string, sessionId: string): Promise<SessionMemoryRecord | null>;
  listCheckpoints(filter: ScopeFilter): Promise<SessionMemoryRecord[]>;
  pruneExpired(nowIso: string): Promise<number>;
}

export interface OuterMemoryPort {
  appendTheme(record: OuterThemeRecord): Promise<void>;
  listThemes(scope: string, themeKey?: string): Promise<OuterThemeRecord[]>;
}

export interface ObservationPort {
  appendObservation(record: MetacognitiveObservation): Promise<void>;
  queryObservations(
    filter: ScopeFilter & { layer?: LoopLayer },
  ): Promise<MetacognitiveObservation[]>;
}

export interface MemoryAdapterBundle {
  inner: InnerLoopPort;
  middle: SessionMemoryPort;
  outer: OuterMemoryPort;
  observations: ObservationPort;
}

/** Minimal driver-agnostic SQL executor for configurable Postgres/SQL adapters. */
export interface SqlQueryExecutor {
  query<Row = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: Row[] }>;
}
