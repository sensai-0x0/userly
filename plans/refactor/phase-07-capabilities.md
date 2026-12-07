# RF-07 — Processing capabilities on the parent graph

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09) |
| Branch | `feat/langgraph-processing` from `develop` `8e8923c` |
| Depends on | RF-06; model-backed production use also depends on RF-04 (in place) |

## Delivered (tests written first)

| Deliverable | Where |
| --- | --- |
| Capability registry: each handler has a routing ID, a `capabilityDefinition` validated against the contract (a capability that uses no model has no model budget; duplicate IDs are refused), an input schema, and `assess`/`commit` | `server/graph/capabilities.ts` |
| Parent graph generalised onto the registry: dispatch runs the handler's assessment; routing is pure (`needsHuman` → human decision, HOLD/BLOCK → refuse, PASS → commit); a deterministic handler is re-assessed as the reviewer after approval; a model-backed proposal is committed exactly as reviewed, never re-generated | `server/graph/parent-graph.ts` |
| `workflow.command`: the runner and G01–G05 gate, behaviour unchanged | `server/graph/capability-workflow.ts` |
| `shared.processing`: the RF-03 pipeline with no model; scope first; originals quarantined under reviewer-only access; partial results wait for a human; idempotent, version-checked commit | `server/graph/capability-processing.ts`, `server/ports/{change-sets,quarantine}.ts` |
| `synthesis.draft`: through the intelligence port, with a **deterministic-only alternative** (template) when no model is available; always human-reviewed; trace coverage recorded as `trace:<id>` and `route:<provider>/<model>`, or `trace:none` | `server/graph/capability-synthesis.ts` |
| Routing: a graph-only capability is refused (`GRAPH_DISABLED`) while the graph is off, never run on the legacy command path | `server/graph/routing.ts` |
| Boundaries: the backbone never imports intelligence, models or providers; capabilities may use the intelligence port but never models or providers | `tests/boundaries.test.ts` |

## Vertical journey (`tests/graph-capabilities.test.ts`)

1. The intent is committed (`workflow.command`).
2. Interview evidence is normalised and committed (`shared.processing`, no model).
3. A synthesis is drafted with the deterministic alternative and approved by a human.
4. An agent proposes the research direction and cannot decide alone.
5. An independent human approves, the gate is re-run as the reviewer, and the revision is committed.

The events publish in order: `workflow.committed`, `processing.committed`, `synthesis.committed`, `workflow.committed`.

## Evidence

- `tests/graph-capabilities.test.ts` (8): registry validation; clean processing commit; partial → quarantine and human decision (approve commits, reject does not; prohibited data never retained; quarantine readable only by reviewers); out-of-scope blocked with nothing stored; store outage recoverable, with the retry committing once and replay never duplicating; deterministic synthesis; model synthesis traced and never re-called on approval; the vertical journey.
- `tests/graph-routing.test.ts` (5), `tests/parent-graph.test.ts` (13): all pass unchanged on the generalised backbone.
- Root unit 278/278, typecheck and build pass; `api/` 92/92; Chrome results are in the build log.

## Gate assessment

| Gate | Status |
| --- | --- |
| One complete vertical journey | Met |
| Fault and recovery tests | Met (store outage and retry, rejection, cancellation, version conflict as HOLD) |
| Trace coverage | Met for model calls (route and trace outcomes); deterministic runs say `trace:none` |
| Deterministic-only alternative | Met (template synthesis; processing and workflow use no model) |
| Contract parity | Met (workflow parity tests unchanged; results satisfy the published contracts) |
| No duplicate writes | Met (idempotent change sets, runner journal, outbox dedupe) |
| No provider-specific node dependencies | Met (boundary test) |

## Deferred

The runtime Supervisor is **not activated**. RD-05 is open, and ADR 0003 still rejects runtime agents. Ambiguity and conflicts route to an independent human decision instead. Activating the Supervisor needs a superseding ADR, and it would plug in as an advisory capability under the root `SUPERVISOR.md`.
