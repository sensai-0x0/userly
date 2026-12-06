# TEST_EVAL_G05

Implement real pytest cases for Live UX using exact test node IDs in evals/catalog.json.

Dependencies: EVENT_PLAN, GATES, PHASE5, EVENT_SCHEMA, POSTHOG_LIVE, FUNNELS, ANALYTICS_PORT, FRICTION, FEEDBACK, BACKLOG, BEFORE_AFTER, CONSENT, RETENTION

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g05.py::test_g05_01`: Live entry fail-closed (`evals/cases/g05/EV-G05-01.md`)
- `tests/evals/test_g05.py::test_g05_02`: Event minimisation and replay off (`evals/cases/g05/EV-G05-02.md`)
- `tests/evals/test_g05.py::test_g05_03`: Funnel correctness and deduplication (`evals/cases/g05/EV-G05-03.md`)
- `tests/evals/test_g05.py::test_g05_04`: Friction and feedback provenance (`evals/cases/g05/EV-G05-04.md`)
- `tests/evals/test_g05.py::test_g05_05`: Before-after comparability (`evals/cases/g05/EV-G05-05.md`)
- `tests/evals/test_g05.py::test_g05_06`: Live consent change and expiry (`evals/cases/g05/EV-G05-06.md`)
