# ADR-001 — Host-Agnostic Three-Loop Metacognitive Memory & Pathway Matrix

**Status:** Draft (Phase 1–2 baseline; PostgreSQL runtime activation remains subject to Userly `RD-02` owner approval).

## Context
Fast event recognition needs structured pivot alternatives to counter sunk-cost bias without handing state control to unconstrained model output. Memory must be portable across hosts and storage backends (in-memory, SQLite, PostgreSQL) while honoring Userly's epistemic rules (`ADR-004` Reflective Self Option B, append-only history, no raw PII/secrets/participant data).

## Decision
1. **Universal package boundary:** Live in `packages/metacognitive-memory/` with zero imports from Userly's server/UI so it can be embedded in Userly or extracted to another host.
2. **Three memory loops:**
   - **Inner loop (fast events):** Classifies events as `interesting`, `concerning`, or `neutral` against an explicit threat model; evaluates sunk-cost pressure and invokes the **Alternative Pathways Matrix**.
   - **Middle loop (session memory):** Bounded, TTL/capacity-managed session context tracking active pathways, transitions, and epoch checkpoints.
   - **Outer loop (interpretive memory):** Cross-epoch themes appended as `provisional` records with supporting/counterevidence refs; never overwrites prior records and never self-promotes to `validated`.
3. **Authoritative state machine:** All pathway/loop state transitions pass through a pure deterministic reducer with expected-revision CAS checks and idempotency keys.
4. **Endpoint-agnostic storage ports:** Business logic depends only on repository ports. Configurable adapters (in-memory for tests, PostgreSQL targeting `Metacognitive_observations` via an injected `SqlQueryExecutor`) implement those ports.
5. **Statistical interaction:** Cross-loop statistics are computed deterministically with explicit `unknown` states when sample size is below threshold.
