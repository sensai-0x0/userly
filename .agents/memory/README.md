# Userly `.agents/memory` — Three-Loop Memory Boundary

This directory is the workspace convention anchor for Userly's three-loop metacognitive memory architecture implemented in [`packages/metacognitive-memory/`](../../packages/metacognitive-memory/).

- **Inner loop:** Fast event triage (`interesting` / `concerning` / `neutral`) against an active threat model, sunk-cost scoring, and alternative pathway matrix evaluation.
- **Middle loop:** Bounded session-scoped checkpoints with explicit TTL/eviction.
- **Outer loop:** Cross-epoch interpretive themes stored append-only as `provisional` or `challenged` (never self-validated).
- **Storage independence:** All runtime operations target repository ports (`InnerLoopPort`, `SessionMemoryPort`, `OuterMemoryPort`, `ObservationPort`) so adapters (in-memory, SQLite, PostgreSQL `"Metacognitive_observations"`) are swappable without changing domain logic.
- **Data boundary:** Keep participant data, raw PII, secrets, and raw chain-of-thought strictly out of this directory and out of `Metacognitive_observations`.
