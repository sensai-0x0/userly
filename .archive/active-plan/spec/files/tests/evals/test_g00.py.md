# TEST_EVAL_G00

Implement real pytest cases for Foundation / cross-cutting using exact test node IDs in evals/catalog.json.

Dependencies: PACKAGES, CONFIG_LOAD, RUNNER, GUARD, STORE, GRAPH, REDACT, PARSE, AUDIT, GRAPH_SCHEMA, IDENTITY, APPROVAL, GATES, CONSENT, RETENTION, EVIDENCE, CLI, APP_API, STALE, REFRESH, LEARNING, SIA, PROMOTE, HOOK_ADAPTER, TEST_HOOKS

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g00.py::test_g00_01`: Offline deterministic execution (`evals/cases/g00/EV-G00-01.md`)
- `tests/evals/test_g00.py::test_g00_02`: Project isolation (`evals/cases/g00/EV-G00-02.md`)
- `tests/evals/test_g00.py::test_g00_03`: Secret and injection containment (`evals/cases/g00/EV-G00-03.md`)
- `tests/evals/test_g00.py::test_g00_04`: Graph invariant properties (`evals/cases/g00/EV-G00-04.md`)
- `tests/evals/test_g00.py::test_g00_05`: Approval scope and replay (`evals/cases/g00/EV-G00-05.md`)
- `tests/evals/test_g00.py::test_g00_06`: Consent withdrawal and retention (`evals/cases/g00/EV-G00-06.md`)
- `tests/evals/test_g00.py::test_g00_07`: Runtime gate independence (`evals/cases/g00/EV-G00-07.md`)
- `tests/evals/test_g00.py::test_g00_08`: Versioned refresh (`evals/cases/g00/EV-G00-08.md`)
- `tests/evals/test_g00.py::test_g00_09`: SIA promotion (`evals/cases/g00/EV-G00-09.md`)
- `tests/evals/test_g00.py::test_g00_10`: Hook adapter fixtures (`evals/cases/g00/EV-G00-10.md`)
