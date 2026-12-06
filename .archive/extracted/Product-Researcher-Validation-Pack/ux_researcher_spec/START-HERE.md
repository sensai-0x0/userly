# Product Researcher :: Validation Pack

The Claude Code specification remains the upstream plan. This pack adds a runnable **local handoff slice**, a matched offline comparison and the materials for the next human dry run. Nothing here grants access to a real repository, a customer session or a tracker.

1. Read [the development contract](CLAUDE.md), [the specification README](README.md) and [the validation report](docs/evidence-handoff/Validation-Report.md).
2. Run the two commands below. Python 3.10+ and its standard library suffice.
3. Use the [reviewer worksheet](docs/evidence-handoff/Reviewer-Dry-Run.md) to test human review effort; then decide whether a sandbox connector is justified.

```bash
cd poc/evidence-handoff
python3 -m unittest discover -s tests -v
python3 compare.py
```

The wider application is still specified, not implemented. This proof exercises only the route from a fictional checkout finding to one locally stored, evidence-linked issue.
