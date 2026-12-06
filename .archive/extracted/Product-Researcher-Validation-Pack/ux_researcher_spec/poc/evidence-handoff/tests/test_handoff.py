from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from fixture import BRIEF, SOURCE, SOURCES, simulated_reviews
from handoff import GateError, Review, apply_issue, issue_rows, prepare

class TestHandoff(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = Path(self.tmp.name) / "test.sqlite"
        self.draft = prepare(BRIEF, SOURCES)
        self.reviews = simulated_reviews(self.draft)

    def gate(self, code, brief=BRIEF, sources=SOURCES, reviews=None, chosen_component=None,
             expected_count=0):
        with self.assertRaises(GateError) as result:
            apply_issue(self.db, brief, sources, self.reviews if reviews is None else reviews,
                        chosen_component)
        self.assertEqual(result.exception.code, code)
        self.assertEqual(len(issue_rows(self.db)), expected_count)
        return result.exception

    def test_replay_and_trace(self):
        a = apply_issue(self.db, BRIEF, SOURCES, self.reviews)
        b = apply_issue(self.db, BRIEF, SOURCES, self.reviews)
        self.assertEqual((a["status"], b["status"]), ("created","reused"))
        self.assertEqual(a["issue_id"], b["issue_id"])
        rows = issue_rows(self.db)
        self.assertEqual(len(rows), 1)
        payload = json.loads(rows[0][1])
        self.assertEqual(payload["retest_id"], BRIEF.retest_id)
        self.assertEqual(payload["source_fingerprint"], BRIEF.source_fingerprint)
        self.assertEqual(rows[0][2:], ("fixture-product-01","fixture-engineering-01"))

    def test_concurrent_retry(self):
        def create(_): return apply_issue(self.db, BRIEF, SOURCES, self.reviews)
        with ThreadPoolExecutor(max_workers=4) as pool:
            outcomes = list(pool.map(create, range(4)))
        self.assertEqual(sum(x["status"] == "created" for x in outcomes), 1)
        self.assertEqual(len({x["issue_id"] for x in outcomes}), 1)
        self.assertEqual(len(issue_rows(self.db)), 1)

    def test_unsupported_claim(self):
        self.gate("observation_not_supported", replace(BRIEF, observation="Sales improved."))

    def test_unknown_source(self):
        self.gate("source_not_found", replace(BRIEF, source_id="unknown"))

    def test_stale_source(self):
        self.gate("source_changed", sources={SOURCE.id: replace(SOURCE, version="v2")})

    def test_same_version_tampered(self):
        self.gate("source_changed", sources={SOURCE.id: replace(SOURCE, supported_observation="changed")})

    def test_wrong_audience(self):
        self.gate("source_scope_not_allowed", sources={SOURCE.id: replace(SOURCE, scope="private")})

    def test_wrong_destination(self):
        self.gate("destination_not_allowed", replace(BRIEF, destination="external:real-tracker"))

    def test_no_reviews(self):
        self.gate("two_separate_reviews_required", reviews=())

    def test_duplicate_decision_not_two_reviews(self):
        one = self.reviews[0]
        fake_second = replace(self.reviews[1], decision_id=one.decision_id)
        self.gate("two_separate_reviews_required", reviews=(one, fake_second))

    def test_rejected_review(self):
        self.gate("two_separate_reviews_required", reviews=(self.reviews[0],
                  replace(self.reviews[1], approved=False)))

    def test_changed_payload_requires_new_approval(self):
        changed = replace(BRIEF, acceptance=("Different criteria.",))
        self.gate("approval_not_bound_to_draft", changed)

    def test_changed_same_handoff_does_not_write_second_issue(self):
        apply_issue(self.db, BRIEF, SOURCES, self.reviews)
        changed = replace(BRIEF, acceptance=("Different criteria.",))
        self.gate("same_handoff_changed_requires_revision", changed,
                  reviews=simulated_reviews(prepare(changed, SOURCES)), expected_count=1)

    def test_one_question_for_ambiguous_target_then_approve(self):
        options = replace(BRIEF, target_candidates=("checkout.order_summary","checkout.payment_review"))
        err = self.gate("target_clarification_required", options)
        self.assertEqual(err.question.count("?"), 1)
        resolved = "checkout.payment_review"
        draft = prepare(options, SOURCES, resolved)
        outcome = apply_issue(self.db, options, SOURCES, simulated_reviews(draft), resolved)
        self.assertEqual(outcome["status"], "created")
        self.assertEqual(json.loads(issue_rows(self.db)[0][1])["target_component"], resolved)

    def test_unsupported_ambiguous_case_does_not_ask(self):
        err = self.gate("observation_not_supported", replace(BRIEF, observation="Not supported",
                        target_candidates=("checkout.order_summary","checkout.payment_review")))
        self.assertIsNone(err.question)

    def test_invalid_chosen_target(self):
        self.gate("component_not_allowed", chosen_component="not.checkout")

    def test_incomplete_acceptance(self):
        self.gate("brief_incomplete", replace(BRIEF, acceptance=(" ",)))

if __name__ == "__main__":
    unittest.main()
