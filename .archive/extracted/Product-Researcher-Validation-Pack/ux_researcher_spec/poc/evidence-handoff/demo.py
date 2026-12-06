from dataclasses import replace
import json
import tempfile
from pathlib import Path
from fixture import BRIEF, SOURCES, simulated_reviews
from handoff import GateError, apply_issue, issue_rows, prepare

def main():
    with tempfile.TemporaryDirectory() as tmp:
        ledger = Path(tmp) / "mock.sqlite"
        draft = prepare(BRIEF, SOURCES)
        reviews = simulated_reviews(draft)
        first = apply_issue(ledger, BRIEF, SOURCES, reviews)
        retry = apply_issue(ledger, BRIEF, SOURCES, reviews)
        rejected = {}
        for label, candidate in (
            ("unsupported_observation", replace(BRIEF, observation="Delivery estimates increase conversion.")),
            ("missing_source", replace(BRIEF, source_id="missing")),
            ("ambiguous_target", replace(BRIEF, target_candidates=("checkout.order_summary","checkout.payment_review"))),
        ):
            try:
                apply_issue(ledger, candidate, SOURCES, reviews)
            except GateError as e:
                rejected[label] = {"code": e.code, "question": e.question}
            else:
                raise AssertionError(label + " should not be routed")
        rows = issue_rows(ledger)
        assert first["status"] == "created" and retry["status"] == "reused"
        assert first["issue_id"] == retry["issue_id"] and len(rows) == 1
        print(json.dumps({
            "schema_version": 1,
            "scope": "offline synthetic fixture; simulated reviews; no live tracker",
            "first": first, "retry": retry, "stored_issue_count": len(rows),
            "blocked_cases": rejected,
            "persisted_issue": json.loads(rows[0][1]),
        }, indent=2))

if __name__ == "__main__":
    main()
