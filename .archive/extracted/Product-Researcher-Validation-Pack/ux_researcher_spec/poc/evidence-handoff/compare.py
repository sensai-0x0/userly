"""Offline comparison against a scripted manual checklist, not a human timing study."""
from dataclasses import asdict, replace
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from fixture import BRIEF, SOURCE, SOURCES, simulated_reviews
from handoff import GateError, apply_issue, issue_rows, prepare

OPTIONS = ("checkout.order_summary", "checkout.payment_review")
CLAIMED_TARGET = "checkout.payment_review"
CASES = [
    ("clear-target", BRIEF, None),
    ("decision-changing-ambiguity", replace(BRIEF, target_candidates=OPTIONS), CLAIMED_TARGET),
    ("provenance-defect", replace(BRIEF, observation="The change increased conversion.",
                                 target_candidates=OPTIONS), None),
]

def manual_reference(brief, answer):
    """Separate, scripted reference for a careful manual workflow on these cases."""
    steps = ["Open the source and check the reported observation"]
    if (brief.source_id, brief.source_version, brief.observation) != (
            SOURCE.id, SOURCE.version, SOURCE.supported_observation):
        return {"status": "blocked", "reason": "observation_not_supported",
                "question_count": 0, "issues": [], "checklist": steps}
    steps += ["Check that the destination and scope permit a handoff",
              "Identify which screen can satisfy the user goal"]
    questions = int(len(brief.target_candidates) > 1)
    if questions:
        steps += ["Ask Product to confirm the screen before preparing the issue"]
    target = answer or brief.target_candidates[0]
    steps += ["Draft criteria, include the source and retest reference",
              "Record separate Product and Engineering decisions",
              "Check the reference key before filing; reuse it on retry"]
    return {"status": "routed", "reason": None, "question_count": questions,
            "issues": [issue_fields(brief, target)], "checklist": steps}

def issue_fields(brief, target):
    return dict(source_id=brief.source_id, source_version=brief.source_version,
                source_fingerprint=brief.source_fingerprint, finding_id=brief.finding_id,
                question_id=brief.question_id, target_component=target,
                acceptance=list(brief.acceptance), retest_id=brief.retest_id)

def assisted(brief, answer):
    with TemporaryDirectory() as tmp:
        db = Path(tmp) / "comparison.sqlite"
        questions = 0
        try:
            draft = prepare(brief, SOURCES)
        except GateError as e:
            if e.code != "target_clarification_required":
                assert issue_rows(db) == []
                return {"status": "blocked", "reason": e.code, "question_count": 0,
                        "issues": [], "retry_reused": None}
            assert answer and e.question and e.question.count("?") == 1
            questions = 1
            draft = prepare(brief, SOURCES, answer)
        result = apply_issue(db, brief, SOURCES, simulated_reviews(draft), answer)
        retry = apply_issue(db, brief, SOURCES, simulated_reviews(draft), answer)
        assert result["status"] == "created" and retry["status"] == "reused"
        rows = issue_rows(db)
        assert len(rows) == 1 and rows[0][2] != rows[0][3]
        payload = json.loads(rows[0][1])
        fields = {k: payload[k] for k in issue_fields(brief, payload["target_component"])}
        return {"status": "routed", "reason": None, "question_count": questions,
                "issues": [fields], "retry_reused": retry["issue_id"] == result["issue_id"],
                "issue_id": result["issue_id"]}

def run():
    # Expected outcomes fixed before running either path. Reject unsupported claims
    # before asking target questions. No acceptance without human review in production.
    gold = {
        "clear-target": ("routed", 0, 1, OPTIONS[0]),
        "decision-changing-ambiguity": ("routed", 1, 1, OPTIONS[1]),
        "provenance-defect": ("blocked", 0, 0, None),
    }
    comparisons = []
    for name, b, answer in CASES:
        ref, got = manual_reference(b, answer), assisted(b, answer)
        for arm in (ref, got):
            observed = arm["issues"][0]["target_component"] if arm["issues"] else None
            assert (arm["status"], arm["question_count"], len(arm["issues"]), observed) == gold[name]
        assert all(ref[k] == got[k] for k in ("status", "reason", "question_count", "issues"))
        assert not got["issues"] or got["retry_reused"]
        comparisons.append({"case": name, "manual_checklist_reference": ref, "assisted": got})
    return {"schema_version": 1, "scope": "matched synthetic acceptance comparison",
            "human_reviewers": 0, "manual_arm": "scripted reference; no real manual session",
            "human_active_time": None, "human_rework": None, "external_writes": 0,
            "cases_matching_expected": len(comparisons), "cases": comparisons}

if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
