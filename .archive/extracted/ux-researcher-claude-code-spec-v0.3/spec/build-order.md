# Dependency waves

Implement ready POC entries first; optional, deferred and post-POC entries are separate scope. Governance specifications are available before implementation. Hook settings are not activated until fixtures pass and installed-Claude smoke verification succeeds.

- Wave 1: CONFIG (poc)
- Wave 2: POLICY (poc), UI_PACKAGES (poc), RUBRIC (poc)
- Wave 3: ENV (poc), IGNORE (poc), PACKAGES (poc), GATE_POLICY (poc)
- Wave 4: IDENTITY (poc), CONFIG_LOAD (poc)
- Wave 5: PROVENANCE (poc), APPROVAL_SCHEMA (poc)
- Wave 6: GRAPH_SCHEMA (poc), ARTIFACT_SCHEMA (poc), RESEARCH_SCHEMA (poc), GUARD (poc), REDACT (poc), EVENT_SCHEMA (post-poc)
- Wave 7: DECISION_SCHEMA (poc), RUN_SCHEMA (poc), CONSENT (poc), MODEL_PORT (optional), GIT_PORT (poc), INTENT (poc), QUESTION_BANK (poc), EVAL_DATA (poc), ARTIFACT_INDEX (poc)
- Wave 8: RETENTION (poc), DB (poc), LOCAL_GIT (poc), PARSE (poc)
- Wave 9: DB_PRIVACY (poc), UI_INVENTORY (poc)
- Wave 10: STORE (poc), LOCAL_INFRA (poc)
- Wave 11: EVIDENCE (poc), AUDIT (poc)
- Wave 12: APPROVAL (poc), VALIDATE (poc), METRICS (poc), GITHUB (poc), LANGSMITH (optional)
- Wave 13: GRAPH (poc), TEMPLATES (poc), CAPTURE_PORT (poc), ISSUE_PORT (poc), ANALYTICS_PORT (post-poc), LEARNING (poc), TEST_PRIVACY (poc)
- Wave 14: STALE (poc), QUERY (poc), SNAPSHOT (poc), CSV_IMPORT (poc), POSTHOG_SURVEYS (optional), FORMBRICKS (optional), FUNNELS (post-poc), FEEDBACK (post-poc), LINEAR (deferred), JIRA (deferred), SIA (poc)
- Wave 15: GATES (poc), MATURITY (poc), GRAPH_API (poc), FRICTION (post-poc), EVALS (poc)
- Wave 16: ROUTER (poc), GRAPH_VIEW (poc), STUDY (poc), EVENT_PLAN (post-poc), PROMOTE (poc), APP_API (poc), HOOK_ADAPTER (poc)
- Wave 17: RUNNER (poc), SEGMENTS (poc), MARKET (poc), EVIDENCE_SUMMARY (poc), HYPOTHESES (poc), POSTHOG_LIVE (post-poc), HOOK_SETTINGS (poc)
- Wave 18: PHASE1 (poc), SURVEY_DESIGN (poc), PMF_SIGNALS (poc), EXPERIMENT (poc), BEFORE_AFTER (post-poc), LANGGRAPH (optional), TEST_CORE (poc), TEST_GATES (poc)
- Wave 19: GRAPH_PAGE (poc), PHASE2 (poc), SCOPE (poc), REFRESH (poc), BACKLOG (post-poc), TEST_HOOKS (poc)
- Wave 20: PHASE3 (poc), PROTOCOL (poc), PHASE5 (post-poc), WEB_BOOT (poc)
- Wave 21: BROWSER (poc), PROTOTYPE (poc), MANUAL_TEST (poc)
- Wave 22: AXE (poc)
- Wave 23: USABILITY (poc)
- Wave 24: MEMO (poc)
- Wave 25: ISSUE_DRAFT (poc)
- Wave 26: GITHUB_WRITE (optional), PHASE4 (poc)
- Wave 27: CLI (poc)
- Wave 28: LIVE_CLI (post-poc), TEST_POC (poc)
- Wave 29: TEST_LIVE (post-poc), CI (poc)
- Wave 30: CI_LIVE (post-poc)

## Optional Codex harness work
- After GATES and VALIDATE: CODEX_HOOK_ADAPTER (optional).
- After TEST_GATES and CODEX_HOOK_ADAPTER: TEST_CODEX_HOOKS (optional).
- After TEST_CODEX_HOOKS: CODEX_HOOK_SETTINGS (optional; installed smoke test required).
