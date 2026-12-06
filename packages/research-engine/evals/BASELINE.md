# Eval baseline

Write numbers here only from real `bun run eval` output. Never estimate them.

## Gates (M0, absolute)

| Gate | Threshold |
|---|---|
| Golden fixtures pass end to end | 2/2 (sentinel-cyber, butler) |
| Seeded bad briefs rejected | 2/2 |
| Citation validity on golden briefs | 100% |
| Self-review rejected | 100% |
| Test coverage (lines) | ≥ 80% |

## Runs

| Date | Commit | Fixtures pass | Bad rejected | Citation validity | Coverage | Card |
|---|---|---|---|---|---|---|
| 2026-12-04 | `42262cb` | 2/2 | 2/2 | 100% | 99.53% lines, 93.44% functions (249 tests) | `evals/cards/2026-12-04T12-33-29-887Z-42262cb.json` (local, gitignored) |
| 2026-12-05 | `ad744e3` | 2/2 (+ method-selection step) | 2/2 | 100% | 99.46% lines (317 tests) | `evals/cards/2026-12-05T08-03-34-766Z-ad744e3.json` (local) |
| 2026-12-05 | `f241332` | 2/2 (+ sampling step) | 2/2 | 100% | 99.22% lines, 92.70% functions (343 tests) | `evals/cards/2026-12-05T08-09-40-539Z-f241332.json` (local) |
| 2026-12-05 | `b99ada8` | 2/2 (+ sampling step) | 2/2 | 100% | 99.08% lines, 92.70% functions (353 tests) | `evals/cards/2026-12-05T08-38-28-666Z-b99ada8.json` (local) |

Cards are gitignored. Re-create one with `bun run eval` at the listed commit.
