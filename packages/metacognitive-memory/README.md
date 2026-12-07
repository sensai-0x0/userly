# `@metacogna/metacognitive-memory`

Host-agnostic 3-loop metacognitive memory, alternative pathways matrix, deterministic state management, statistical cross-loop interaction, and ML-ready epoch analytics.

## Architecture
- **Inner loop (`InnerLoopPort`):** Fast event triage (`interesting` / `concerning` / `neutral`) against an explicit `ThreatModel`, sunk-cost risk scoring, and deterministic `evaluatePathwayMatrix` + `createPathwayInvoker` (`PASS` / `HOLD` / `BLOCK`).
- **Middle loop (`SessionMemoryPort`):** Bounded session checkpoints with explicit capacity caps and TTL pruning.
- **Outer loop (`OuterMemoryPort`):** Append-only cross-epoch interpretive themes (`provisional` / `challenged`, never self-validated).
- **State machine (`reduceMetacognitiveState`):** Pure reducer with legal phase transitions, expected-revision CAS, idempotency replay, and audit trail.
- **Cross-loop stats (`computeLoopStats`, `detectCrossLoopPatterns`, `computeWilsonInterval`):** Deterministic metrics across loops; explicitly returns `status: 'unknown'` below sample threshold.
- **Analytics & ML features (`extractEpochFeatures`, `epochFeaturesToCsv`):** Transforms `"Metacognitive_observations"` rows into PII-free tabular feature vectors per `(scope, epochId)` for traditional ML models.

## Storage Adapters
1. **In-memory:** `createInMemoryAdapter()` (tests & ephemeral runs)
2. **SQLite:** `createSqliteAdapter({ filename })` (zero-dependency `bun:sqlite` local store)
3. **PostgreSQL:** `createPostgresAdapterBundle({ executor })` / `createPostgresObservationAdapter({ executor })` with forward-only migrations in `sql/001..003`.

## Deterministic CLI
```bash
bun run packages/metacognitive-memory/src/cli.ts triage < event-payload.json
bun run packages/metacognitive-memory/src/cli.ts export-features --csv < observations.json
```

## Verification
```bash
cd packages/metacognitive-memory
bun run verify
```
