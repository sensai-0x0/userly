---
name: validation-procedure
description: "Run dependency checks and implement or verify quality, consent and security tests."
disable-model-invocation: true
---
Read [RULES.md](RULES.md) and `spec/manifest.json`; run dependency checks and implement or verify quality, consent and security tests.

Dependency IDs: `TEST_CORE TEST_PRIVACY TEST_POC`; inspect required specs and validate their prerequisites before implementation or execution.

For relevant research execution/finalisation, use the shared G01–G05 policies in `spec/hook-gates.md`; if not implemented, remain in planning/draft mode and report the missing dependency. Do not require runtime gates for unrelated implementation work.
