# Source archive

The ZIPs retain their original path structure under `originals/`. Each archive has a named unpacked location under `extracted/`. The [active plan](active-plan/README.md) contains the inputs consumed by the React app.

| Source | Original ZIP | Extracted snapshot |
| --- | --- | --- |
| Sensai UIUX architecture draft | [ZIP](originals/plans/sensai-uiux-spec.zip) | [Files](extracted/sensai-uiux-spec/) |
| Sensai UIUX duplicate | [ZIP alias](originals/plans/sensai-uiux-spec-2.zip) | [Folder alias](extracted/sensai-uiux-spec-2/) |
| Claude Code v0.2 | [ZIP](originals/plans/ux-research/ux-researcher-claude-code-spec-v0.2.zip) | [Files](extracted/ux-researcher-claude-code-spec-v0.2/) |
| Claude Code and Codex v0.3 | [ZIP](originals/plans/ux-research/ux-researcher-claude-code-spec-v0.3.zip) | [Files](extracted/ux-researcher-claude-code-spec-v0.3/) |
| Dual harness v0.4 | [ZIP](originals/plans/ux-research/ux-researcher-dual-harness-v0.4.zip) | [Files](extracted/ux-researcher-dual-harness-v0.4/) |
| Complete project v0.4 | Same 277 source files as dual harness v0.4 | [Folder alias](extracted/ux-researcher-complete-project-v0.4/) |
| v0.4 standalone eval add-on | [ZIP](originals/plans/ux-research/ux-researcher-eval-addon-v0.4.zip) | [Files](extracted/ux-researcher-eval-addon-v0.4/) |
| Product Researcher Validation Pack | [ZIP](originals/plans/ux-research/Product-Researcher-Validation-Pack.zip) | [Files](extracted/Product-Researcher-Validation-Pack/) |

The two Sensai ZIPs have the same SHA-256 digest. Relative symlinks preserve both names with one stored ZIP and one unpacked tree. All 81 add-on files are already in the active v0.4 bundle.

Byte-identical loose files were consolidated into the [goals](active-plan/GOALS.md), [product brief](active-plan/source-pre-PRD.md), [Codex integration plan](active-plan/spec/codex-integration.md), [build log](active-plan/harness/build-log.md) and [eval loop](active-plan/evals/loop.md). The replaced v0.3 planning files are recoverable from their snapshot. Strategy media is in [strategy media](active-plan/media/).
