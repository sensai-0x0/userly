# Hook rules

Use two native command-hook events only; share GATES with the runtime; check `spec/hook-gates.md` before configuring hooks; no model calls, external calls, broad permission overrides, sensitive logging or Stop loops; return redacted reason codes; on HOLD keep safe drafts and refer approval/ambiguity to `SUPERVISOR.md`; runtime rechecks permissions and checkpoint validity; activate only after fixture and installed-Claude smoke tests.
