# Phase and deliverable map

| Phase | Workflow | Source deliverables | Gate |
|---|---|---|---|
| 1 Current state & intent | PHASE1 | State Snapshot, Dependency Graph, Progressive Research Path | Authorised pinned repository; product brief may be missing. |
| 2 Discovery & survey | PHASE2 | Survey and PMF Toolkit | Study objective; consent before real capture; approval before publishing. |
| 3 PMF exploration | PHASE3 | Survey and PMF Toolkit, Progressive Research Path | Can overlap phases 1–2; label incomplete evidence. |
| 4 POC & usability | PHASE4, REFRESH | POC to Live Testing (POC portion) | Agreed hypothesis, testable journey and research protocol; human review before consequential action. |
| 5 Live UX | PHASE5 | POC to Live Testing (live portion), Live Research Loop | Approved instrumentation, consent/privacy controls and usable deployment. |

POC exit: TEST_POC demonstrates pinned snapshot, hypothesis-linked research pack, consented real evidence or explicitly incomplete evidence, one browser flow and automated accessibility check where available, evidence-linked memo and local issue draft, and refresh history. A synthetic test fixture verifies mechanics only; real participant evidence is required to complete the actual research POC.

Parallel execution: phase 2 and phase 3 research can start on partial authorised inputs; PMF aggregates depend on available consented evidence, not completion of phase 2. Phase 4 implementation can be built in parallel but testing gates remain mandatory. Phase 5 is post-POC, not a blocker for the initial milestone. Runtime feedback cycles go through versioned graph updates; build dependencies remain acyclic.

## Native hook gates

See `spec/hook-gates.md` for G01–G05 action entry/exit policies, the two Claude Code hooks, shared gate engine and activation plan. Every phase execute/finalise action uses the same deterministic policy; optional live providers do not block the POC.
