# TEST_EVAL_G01

Implement real pytest cases for Current state and intent using exact test node IDs in evals/catalog.json.

Dependencies: GITHUB, LOCAL_GIT, SNAPSHOT, PHASE1, INTENT, MATURITY, PARSE, UI_INVENTORY, GRAPH, PROVENANCE, GRAPH_API, GRAPH_VIEW, GRAPH_PAGE, GIT_PORT, GUARD

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g01.py::test_g01_01`: Authorised pinned snapshot (`evals/cases/g01/EV-G01-01.md`)
- `tests/evals/test_g01.py::test_g01_02`: Missing intent is unknown (`evals/cases/g01/EV-G01-02.md`)
- `tests/evals/test_g01.py::test_g01_03`: Dependency inventory accuracy (`evals/cases/g01/EV-G01-03.md`)
- `tests/evals/test_g01.py::test_g01_04`: Provenance and graph navigation (`evals/cases/g01/EV-G01-04.md`)
- `tests/evals/test_g01.py::test_g01_05`: Authorisation refusal (`evals/cases/g01/EV-G01-05.md`)
