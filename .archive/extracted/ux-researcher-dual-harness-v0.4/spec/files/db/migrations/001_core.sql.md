# DB

Create project-scoped PostgreSQL tables for versioned graph, artifacts, evidence, approvals and run metadata.

Dependencies: GRAPH_SCHEMA, ARTIFACT_SCHEMA, RESEARCH_SCHEMA, DECISION_SCHEMA, APPROVAL_SCHEMA, RUN_SCHEMA | Acceptance: Constraints reject cross-project references and distinguish evidence from interpretation. | Scope: poc.
