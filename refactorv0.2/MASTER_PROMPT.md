---
id: USR-BIFROST-001
status: proposed-awaiting-approval
scope: Userly model infrastructure integration
base_branch: develop
keywords: [bifrost, langgraph, hexagonal, model-port, provider-switch, langsmith, rollback]
source: BIFROST-INTEGRATION.md
---
# Master implementation mandate

Read BIFROST-INTEGRATION.md and the existing repository instructions. This plan is a proposal, not blanket implementation approval. Ask the user to approve the integration and any substantive changes to existing content, requirements, architecture, model policy or scope before proceeding. Do not alter approved specifications autonomously. Preserve all data, user edits, history, functionality, and the standalone sensai-ux plugin. No destructive commands, production migrations, or deployment without explicit approval. Continue independent approved work if another block is held.

1. Inspect actual repositories, Git status, worktrees, runtime entry points, provider consumers, existing model port/gateway, LangGraph runtime, locks, tests and persistence. Identify canonical application and approved contracts; do not assume a directory move is required. Capture baseline results and inventory all unique content. Securely back up databases/configuration and prove restoration; do not store private backups or secrets in Git.
2. Fetch and verify the approved develop baseline; create a new feature branch from develop in an isolated worktree. Do not edit the original checkout. If local develop and remote develop differ, ask which baseline to use rather than resetting or silently merging. Preserve all existing uncommitted changes; identify dependencies on those changes and ask before transplanting them. Record base SHA and branch.
3. Execute work blocks BF-00 through BF-08 in BIFROST-INTEGRATION.md. Reuse current interfaces. Establish contract first, fixture tests before live requests, and run relevant baseline/regression checks after each block. Commit each completed verified work block individually, staging only its reviewed files. Never weaken tests. Record command, observed results, diff and commit SHA. Do not create empty success commits for blocked work. Use at most three targeted repairs for an unchanged failure, then report blocker.
4. Keep deterministic main graph authoritative; existing state transitions, research gates, artifact revision/approval and project isolation remain intact. No provider SDK imports in graphs, no raw provider identifiers in graph state, no second orchestration engine. All model operations go through the existing application intelligence port; Bifrost and fixture implementations selected at composition. No changes to the standalone plugin.
5. Prove transparent switching using the same compiled graph, same task/schema and same fixture context with two routing profiles. Inspect actual served provider/model metadata, schema validation, audit records and identical transition rules. No claim of identical content. Explicitly test mid-stream failure, cancelled and superseded runs, unavailable gateway, budget exhaustion, prohibited fallbacks and local-only data. Verify redacted LangSmith spans for every authorised model invocation. Do not enable raw content logging, semantic cache, MCP, agent gateway or custom plugins in initial scope.
6. Require approved provider/model pairs, synthetic live smoke tests only with explicit credential/cost/egress authorisation, pinned Bifrost image digest, advisory checks, safe config and separate persistent volume. Do not send real research records to new providers. Verify rollback with pre-upgrade data snapshots and existing adapter. Do not retire existing provider implementation until migration parity and user approval.
7. Complete independent review, final CI/regression and data reconciliation. If the final feature-branch push has been authorised, push only that branch after all required gates pass and confirm remote SHA equals local HEAD. Never force push or merge to develop/main. If push cannot be verified, report the blocker. Keep worktree and recovery evidence until user authorises cleanup.

Deliver a concise report: baseline, approved decisions, work-block commits, actual test results, provider compatibility matrix, data preservation evidence, residual risks, rollback instructions, branch and remote SHA. Clearly distinguish specified, fixture-tested, live-tested and blocked. Do not report a plan as implemented.

Finish all work above, stop and then ask me about the Claude Plugin
