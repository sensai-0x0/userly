# LLM fixture evaluations

[Fixture revision 1](fixtures-v1.json) covers ideation context selection, an unmeasured PMF baseline, and a usability follow-up. The deterministic grader checks output shape, the selected source IDs, grounding terms and certainty, the stage action, and whether the output asks only for missing information. Fabricated sources, treating unmeasured results as grounded, or marking a release ready count as critical failures.

```sh
node --test tests/llm-evaluation.test.ts tests/eval-catalog.test.ts
node scripts/llm-evaluate.ts --approved-spend-micros 30000 --plan
```

The first command runs without model credentials. The plan validates the entire synthetic batch, prompt envelope and reservation against the supplied ceiling. An approved live run omits `--plan` and uses the workflow provider credential from the environment or a private file selected with `--credential-file`. The live script permits one request per case, has no retries and emits scores, token usage and timing only. Provider-side syntax and local scoring are versioned separately so transport fixes do not change the grading rubric.

The approved fixture run uses `claude-haiku-5-5` and the public under-100,000-token rates. [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing?v=20261011)

The lifecycle catalog retains EV-SM-01 through EV-SM-23 and adds a restart and credential-rotation case and a concurrent command case. [State management evaluation catalog](../state-management/catalog.json)
