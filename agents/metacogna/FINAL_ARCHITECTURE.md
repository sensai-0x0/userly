9. Architectural rules ***.claude/rules***
I would add the following requirements to the existing LANGGRAPH.md standard:
- Integrated data model first. No parallel, disconnected user profile databases.
- Preservation by default. No accidental data loss during normalisation or refactoring, while respecting authorised deletion and retention requirements.
- Intelligence on demand. Use conventional functions wherever sufficient.
- Purpose-limited OSINT. Collect relevant professional and product information, not unrelated private-life information.
- Epistemic integrity. Separate facts, observations, hypotheses and inferences.
- User sovereignty. Users retain control over their profile and personalisation.
- Governed orchestration. Supervisor recommendations remain subject to deterministic policy.
- Continuous evaluation. All LLM operations are observable through LangSmith.
Proposed specification structure
LANGGRAPH.md
SUPERVISOR.md
architecture/
├── CONTEXTUAL_INTELLIGENCE.md
├── INTEGRATED_DATA_MODEL.md
├── PERSONALISATION.md
├── DATA_GOVERNANCE.md
├── METACOGNITION.md
└── CONTINUOUS_IMPROVEMENT.md


These are proposed logical responsibilities, not a mandate to replace existing files or directory structures.

My recommendation: Begin with three parallel contextual processing nodes, Technical, Professional and Product, supported by shared validation and normalisation functions. Introduce LLM synthesis only where it produces measurable value.

I have not inspected the current repository for overlapping profile entities or Supervisor implementations. Those must be reconciled before introducing new contracts. The Contextual Intelligence naming, node boundaries and activation policies are proposed architectural decisions for your approval.
