# CI

Run dependency validation, lint, type checks, migrations and deterministic POC tests before merge.

Dependencies: TEST_POC, TEST_HOOKS, EVAL_RUNNER_TEST, TEST_EVAL_G00, TEST_EVAL_G01, TEST_EVAL_G02, TEST_EVAL_G03, TEST_EVAL_G04 | Acceptance: CI requires no LLM, hosted analytics or production credentials; phase and hook fixture tests pass; Claude smoke test is a separate activation check. | Scope: poc.

Run catalog/runner self-tests and full G00–G04 automated evaluation suites before POC release. During development run implemented targeted tests; do not mark missing acceptance tests as passes. Manual readiness stays a separate checkpoint.
