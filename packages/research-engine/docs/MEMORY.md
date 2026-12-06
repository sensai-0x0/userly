# Memory model

Adapted from butlerv1's memory hierarchy. See `docs/ARCHITECTURE.md` patterns P2 to P6.

## Three domains that never share storage

| Domain | Path | Holds | Written by | Promoted by |
|---|---|---|---|---|
| **Research data** | `research/<project>/` | Context, briefs, evidence, participant material, findings | `research-author` within project scope | n/a: project-scoped, never promoted |
| **Engineering memory** | `memory/engineering/` | Pitfalls, regressions and decisions about building the plugin | Agents propose | Human only |
| **Methodology memory** | `memory/methodology/` | Research-method lessons that generalise across projects | Agents propose (session and metacognitive loops) | Human only, after a passing eval |

Participant data, quotes and PII never move from research data into either memory domain. A methodology lesson may reference a project id and an evidence id. It never copies the content.

## Record dimensions

Every memory record carries:

| Field | Values |
|---|---|
| `type` | episodic, semantic, procedural, normative, hypothesis, task-state |
| `scope` | `task`, `project:<id>`, `global` |
| `authority` | adr, verified, approved-doc, approved-memory, hypothesis |
| `lifecycle` | proposed, approved, rejected, superseded, retired |
| `provenance` | `{ proposed_by, evidence: [kind:ref], created_at }` |
| `supersedes` | The id of the record this replaces, if any |

## Rules

1. **Authority order:** adr > verified > approved-doc > approved-memory > hypothesis. Surface conflicts; never resolve them silently.
2. **Proposals need at least one evidence pointer.** The kind is one of experience, test, commit, file, doc, human.
3. **Approval refuses agent identities:** `agent:*`, `subagent:*`, `claude*` and `hook:*`.
4. **Append-only.** Change a record by superseding it. Each key has at most one active version.
5. **Before proposing, check that the lesson isn't already captured**, including in `CLAUDE.md`, `AGENTS.md` and the rules.
6. **No secrets, PII, raw transcripts or participant quotes** in any memory record.

## Where each type lives today

| Type | Location | State |
|---|---|---|
| Task state | `research/<project>/.checkpoints/` | Planned in M0 |
| Episodic (fast-loop events) | `research/<project>/feedback.jsonl` | Planned in M0 |
| Hypothesis and candidates | `memory/*/candidates.jsonl` | Planned in M2 and M3 |
| Approved knowledge | `memory/*/approved.jsonl` | Planned in M3 |
