# Sequential implementation backlog
| ID | Priority | Deliverable | Dependencies | Exit gate |
|---|---|---|---|---|
| T01 | P0 | Verify Claude Code packaging; bootstrap | none | install smoke test |
| T02 | P0 | IDs, schemas, artifact registry | T01 | contract tests |
| T03 | P0 | Provenance, privacy, permissions | T02 | scope and lineage tests |
| T04 | P0 | State, journal, replay | T02 | interruption tests |
| T05 | P0 | Deterministic assurance, independent checker | T02,T03 | adversarial tests |
| T06 | P0 | Discovery and question gate | T03,T04 | autonomy tests |
| T07 | P0 | Scoped memory and approval | T03,T04 | isolation tests |
| T08 | P0 | Minimal three feedback loops | T05,T07 | promotion/replay tests |
| T09 | P0 | Phase 1 Metacogna vertical slice | T06,T08 | verified brief |
| T10 | P1 | Phase 2 personas and instruments | T09 | hypothesis and survey tests |
| T11 | P1 | Phase 3 ingestion and synthesis | T10 | reproducible evidence-linked findings |
| T12 | P1 | Phase 4 full metacognition | T08,T11 | held-out change evaluation |
| T13 | P0 | Release hardening | T09; repeat after T12 | install, privacy, recovery and regression gates |

Critical cross-cutting inclusions: claim state, lineage, invalidation, idempotency, consent withdrawal, prompt-injection isolation, bounded retries, approval provenance, methodology version pinning, accessibility, sampling bias and uncertainty. Implement relevant controls with each task, not after release. P2: branching instruments, journey mapping, domain packs. P3: graph infrastructure and distributed orchestration only after evidence of need. Universal envelope is in scope; live transport and other non-UX adapters are deferred.
