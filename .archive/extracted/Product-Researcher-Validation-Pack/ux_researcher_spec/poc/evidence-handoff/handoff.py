"""Local research-to-issue proof. No network, credentials, or real approvals."""
from dataclasses import asdict, dataclass
from hashlib import sha256
import json
import sqlite3

DESTINATION = "local:mock-engineering"
COMPONENTS = ("checkout.order_summary", "checkout.payment_review")
ACTION = "show-delivery-date-before-payment"

def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

def digest(value):
    return sha256(canonical(value).encode("utf-8")).hexdigest()

@dataclass(frozen=True)
class Source:
    id: str
    version: str
    scope: str
    supported_observation: str

@dataclass(frozen=True)
class Brief:
    project_id: str
    question_id: str
    finding_id: str
    source_id: str
    source_version: str
    source_fingerprint: str
    observation: str
    evidence_status: str
    impact_hypothesis: str
    target_candidates: tuple[str, ...]
    action: str
    acceptance: tuple[str, ...]
    retest_id: str
    destination: str

@dataclass(frozen=True)
class Draft:
    key: str
    fingerprint: str
    payload_json: str

@dataclass(frozen=True)
class Review:
    decision_id: str
    role: str
    fingerprint: str
    approved: bool

class GateError(Exception):
    def __init__(self, code, question=None):
        super().__init__(code)
        self.code = code
        self.question = question

def prepare(brief, sources, chosen_component=None):
    """Fail closed on invalid evidence before asking a target question."""
    if brief.destination != DESTINATION:
        raise GateError("destination_not_allowed")
    if brief.evidence_status != "synthetic-observed":
        raise GateError("evidence_status_not_allowed")
    source = sources.get(brief.source_id)
    if not source or source.id != brief.source_id:
        raise GateError("source_not_found")
    if source.scope != "synthetic-only":
        raise GateError("source_scope_not_allowed")
    if source.version != brief.source_version or digest(asdict(source)) != brief.source_fingerprint:
        raise GateError("source_changed")
    # An exact fixture observation is not general semantic entailment.
    if not brief.observation or brief.observation != source.supported_observation:
        raise GateError("observation_not_supported")
    if not all((brief.project_id, brief.question_id, brief.finding_id, brief.retest_id,
                brief.impact_hypothesis)) or not brief.acceptance or any(
                    not criterion.strip() for criterion in brief.acceptance):
        raise GateError("brief_incomplete")
    if brief.action != ACTION:
        raise GateError("action_not_allowed")
    candidates = sorted(set(brief.target_candidates))
    if not candidates or not set(candidates).issubset(COMPONENTS):
        raise GateError("component_not_allowed")
    if chosen_component is None and len(candidates) > 1:
        raise GateError("target_clarification_required",
                        "Where should the date appear: order summary or payment review?")
    if chosen_component is not None and chosen_component not in candidates:
        raise GateError("component_not_allowed")
    component = chosen_component or candidates[0]
    payload = asdict(brief)
    del payload["target_candidates"]
    payload.update(schema_version=1, target_component=component)
    # Component and acceptance are *revision content*, not part of logical identity.
    # Changing the target on the same action must not silently create a second issue.
    key = digest([brief.project_id, brief.finding_id, brief.action, brief.destination])
    return Draft(key, digest(payload), canonical(payload))

def connect(path):
    conn = sqlite3.connect(path, timeout=5)
    conn.execute("""CREATE TABLE IF NOT EXISTS issues(
        handoff_key TEXT PRIMARY KEY,
        issue_id TEXT UNIQUE NOT NULL,
        fingerprint TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        product_decision_id TEXT NOT NULL,
        engineering_decision_id TEXT NOT NULL
    )""")
    return conn

def apply_issue(path, brief, sources, reviews, chosen_component=None):
    """Only accepts supplied simulated review records bound to the regenerated draft."""
    draft = prepare(brief, sources, chosen_component)
    roles = {r.role: r for r in reviews}
    if (len(reviews) != 2 or set(roles) != {"product", "engineering"} or
        len({r.decision_id for r in reviews}) != 2 or
        any(not r.decision_id or not r.approved for r in reviews)):
        raise GateError("two_separate_reviews_required")
    if any(r.fingerprint != draft.fingerprint for r in reviews):
        raise GateError("approval_not_bound_to_draft")

    issue_id = "mock-issue-" + draft.key
    with connect(path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT issue_id,fingerprint FROM issues WHERE handoff_key=?",
                           (draft.key,)).fetchone()
        if row:
            if row[1] != draft.fingerprint:
                raise GateError("same_handoff_changed_requires_revision")
            return {"status": "reused", "issue_id": row[0]}
        conn.execute("INSERT INTO issues VALUES (?,?,?,?,?,?)", (
            draft.key, issue_id, draft.fingerprint, draft.payload_json,
            roles["product"].decision_id, roles["engineering"].decision_id))
    return {"status": "created", "issue_id": issue_id}

def issue_rows(path):
    with connect(path) as conn:
        return conn.execute(
            "SELECT issue_id,payload_json,product_decision_id,engineering_decision_id FROM issues"
        ).fetchall()
