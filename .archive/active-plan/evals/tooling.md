# Evaluation tooling decision | 5 December 2026

Use pytest for deterministic cases; add Hypothesis for property/state tests of graph and gate invariants. Playwright and axe-core run browser checks through a local test wrapper that asserts actual browser results; manually review accessibility and qualitative research. Use pinned development dependencies and reproducible local fixtures. Add no separate eval SaaS or agent orchestrator for the POC.

Optional: Promptfoo for comparing coding harnesses/optional model behavior on fresh identical worktrees, fixed budgets and independent artifact assertions; repeat trials (start at three, report trial count and pass rate, not a certification). LangSmith only for approved redacted traces and monitoring optional assistance; no network tracing by default. Separate capability evals (new cases) from regression cases; promotion of thresholds or rubrics requires review. No LLM judge for deterministic facts or approval. Human review for research quality; model grading, if later selected, advisory only.

Official guidance consulted:
- Anthropic, Demystifying evals for AI agents: https://www.anthropic.com/research/demystifying-evals-for-ai-agents
- OpenAI, Testing Agent Skills Systematically with Evals: https://developers.openai.com/blog/eval-skills
- OpenAI, Rethinking skills and prompts for GPT-6 Astra: https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra
- Hypothesis: https://hypothesis.readthedocs.io/en/latest/tutorial/introduction.html
- Playwright accessibility: https://playwright.dev/docs/accessibility-testing
- Promptfoo coding agent evals: https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/
- LangSmith evaluation types: https://docs.langchain.com/langsmith/evaluation-types

No provider, paid service, dependency installation or runtime integration selected/tested here.

## Workspace browser checks

The root frontend uses Playwright Test against a local Vite production preview. The WORKSPACE suite uses fixed test names and the runner verifies the selected check's reported outcome. Research runtime cases keep their existing pytest mappings. The browser suite uses only specification metadata.
