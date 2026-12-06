# CI

Run dependency validation, lint, type checks, migrations and deterministic POC tests before merge.

Dependencies: TEST_POC, TEST_HOOKS | Acceptance: CI requires no LLM, hosted analytics or production credentials; phase and hook fixture tests pass; Claude smoke test is a separate activation check. | Scope: poc.
