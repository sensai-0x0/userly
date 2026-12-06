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
