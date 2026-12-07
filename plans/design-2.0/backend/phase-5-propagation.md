# Phase 5: Relationships, evidence and change propagation (BE-M01, M02, M07–M10)

## Deliverables

- M01: typed relationships derived from artifact `inputs`, `revises` and evidence references. Includes upstream and downstream traversal, validation of unresolved references, and cycle detection.
- M02: evidence assessment per node (SUPPORTED, PARTIAL, UNSUPPORTED, CONTRADICTORY, UNASSESSED) with stated reasons. A PMF readout that misses its threshold contradicts the assumption. A report finding counts as supported only when it cites reviewed, usable readouts.
- M07: change detection, a field-level difference between an artifact and the revision it replaced.
- M08: instance-level propagation, listing the affected artifacts and steps with the relationship path.
- M09: governance preview. Approval stays with the gate and an independent human reviewer (REUSE). The preview lists what a revision would affect.
- M10: the delivery record view, built from handoff, build and deployment records with commit SHAs and verification outcomes.

## Acceptance

The assessment is deterministic and each value gives its reason. Propagation never writes. Revisions still go through `revise_artifact` and review.

## Outcome

**Status:** done.

- **Modules:** `src/workflow/impact-records.ts` (shared checks, mirroring the gate's `usable`), `impact-evidence.ts` (M02), `impact-graph.ts` (M01, M07, M08 and M09) and `impact-delivery.ts` (M10).
- **Assessment rules:**
  - Assumptions: SUPPORTED or CONTRADICTORY by comparing the reviewed PMF signal with the experiment threshold. UNSUPPORTED while it is untested, and UNASSESSED while the signal awaits review.
  - Decision: SUPPORTED or PARTIAL by findings whose citations all resolve to reviewed, usable readouts.
  - Engineering change: inherits the decision's support once a follow-up exists.
  - Intent, plans, delivery and outcome: UNASSESSED, with the reason stated.
- **Relationship types:** an edge is typed by the step of the artifact that consumes it. Cycles (Tarjan SCC) and unresolved inputs are reported. Propagation tracks visited nodes, so tampered cycles terminate.
- **Change detection:** returns field paths only. Artifact content stays behind the fixture-author `revision-targets` route.
- **Fixtures:** a new `assumption-contradicted` scenario reaches a contradiction through the real gate. Existing scenarios are unchanged in revision and artifact count.
- **Not done:** kind-level planning in `propagation.ts` is unchanged, and the instance-level view complements it. Contradictions between findings in a report are not detected, because `workflow-3` records no polarity.
