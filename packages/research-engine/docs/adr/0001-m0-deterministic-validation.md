# ADR 0001: M0 is deterministic validation with Bun, zod and plain files

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context docs:** `plans/v2/PLAN.md` (B2 to B4) and `docs/ARCHITECTURE.md` (reference patterns).

## Context

The v2 brief says to prefer deterministic validation over LLM judgement, and to stay minimal until evaluation shows a need for more. The reference repositories use PostgreSQL (Butler) and Rust/Python mirrors (Sentinel), which would be too heavy for a plugin.

## Decision

1. **Language and tooling:** TypeScript on Bun. The schemas are written in zod and are the single source of truth (`src/schemas/`). Objects are closed, so unknown fields are rejected.
2. **Storage:** plain files under `research/<project>/`.
   - JSON for the context and evidence.
   - Markdown with front-matter for the brief.
   - Append-only JSONL for reviews and feedback.
   - Numbered JSON checkpoints.
3. **Gates are deterministic and absolute.** The M0 gates use no LLM judge.
4. **Enforcement is in code and hooks, not prompts:**
   - The PreToolUse hook denies direct edits to append-only history.
   - The PostToolUse hook validates each artifact as it is written.
   - The Stop hook re-validates the complete projects written in this session. Projects still in intake are skipped, so Claude can stop and ask the user.
   - The review guard rejects self-review after canonicalising identities.
5. **Checkpoints detect integrity problems; they are not tamper-proof.** An actor who can write files can recompute the plain sha256 hashes.

## Known M0 limitations (accepted and documented; enforcement is through the independent reviewer)

| Limitation | Planned control |
|---|---|
| Whether a citation actually supports its claim is not checked | Independent reviewer (M0), LLM judge calibrated to κ ≥ 0.7 (M4) |
| Invented people described without numbers, quotes or speech verbs (e.g. "Alice, a senior developer, abandoned the task") pass | Independent reviewer; participant register cross-check (M1) |
| Identities are self-asserted strings | Authenticated approvals (M3/M4) |
| Checkpoints and logs are not tamper-proof; deleting the last feedback line lets its id be reused | Hash chain or keyed MAC kept outside the agent's write scope (M4) |
| Shell-write detection is best-effort, and many shell forms are missed: interpreter one-liners (`bun -e`, `python -c`), `cd` with relative paths, `sudo`/absolute-path binaries, `mv <log> elsewhere`, `cp -t`, `find -delete`, `git -C` | Hash chain (M4) |
| Short invented quotes (under three words, e.g. called it "invisible") pass the quote check | Independent reviewer |
| Universal quantifiers ("All users ignore the chip", "None of …") are not detected; they were dropped to avoid false positives in method and ethics wording | Independent reviewer; revisit with M1 fixtures |
| An indented continuation line inherits the citation of its bullet | Independent reviewer (citation adequacy) |
| The Stop sweep covers only projects written through Write or Edit in this session | Hash chain (M4) |

## Consequences

- The validators are conservative heuristics. They catch:
  - uncited claims in the cited sections
  - outside those sections: digits; quantity phrases (number words, "most/many/several/few of", "one/every/each <people>", percent); participant IDs such as P3; quotations of three or more words; blockquotes; reported speech with a speaker
  - unresolved citations
  - assumptions used as evidence
  - structural drift
- They cannot judge whether a citation actually supports its claim. That job belongs to the independent reviewer.
- Identities are self-asserted strings. Real authentication of reviewers and approvers is deferred to M3 and M4.
- Tamper resistance is deferred to M4. Candidates are a keyed MAC or a hash chain held outside the agent's write scope.
