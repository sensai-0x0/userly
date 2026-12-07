# Product Researcher :: Pre-PRD

**Date:** 5 December 2026  
**Status:** Proposed product direction, before formal requirements  
**Basis:** Product Researcher Strategy Deck, slides 1–10

## 1. The Idea

Product Researcher is a repository-aware research companion that helps product teams decide what to build, what to validate and what to improve as their product matures.

It creates a living dependency graph connecting the repository's current state, product goals, interface maturity, intended users, research questions, evidence and delivery priorities. Instead of generating generic surveys or UX reports, it uses the graph to produce the research deliverables appropriate to the product's current stage.

The same research context progresses from discovery and product-market-fit (PMF) hypotheses through proof of concept (POC), usability testing and live product research. Findings return to the graph and become traceable recommendations for Product, Design and Engineering.

**Value proposition:** Reduce repeated discovery, expose dependencies early, and turn real user evidence into actionable product decisions.

## 2. What Needs to Be Integrated

| Integration | Information required | Purpose |
|---|---|---|
| Repository | Git tree, commit SHA, README, requirements, routes, components, tests, issues | Establish current state and implementation dependencies |
| Product intent | Goals, intended audience, problem, constraints, success criteria | Establish what the product is trying to achieve |
| Interface | Running app URL, screenshots, routes, design files where available | Compare intended journeys with actual UX maturity |
| Research | Survey definitions, responses, interview notes, hypotheses and consent records | Capture and evaluate user and market evidence |
| Live product | Approved events, task outcomes, feedback and optionally masked session replay | Identify friction and measure changes |
| Delivery tools | GitHub Issues initially; Linear/Jira adapters later | Return approved, evidence-linked recommendations to delivery workflows |
| Agent runtime | Specialist research tools, model access, validation, tracing and evaluation | Generate stage-specific outputs and improve the workflow under human oversight |

Use authorised, read-only repository access initially. All external writes, survey publication and live instrumentation require explicit approval. Start with GitHub and a web application; additional providers are adapters rather than separate research systems.

## 3. Research Phases and Deliverables

The following phases operationalise the six deliverables in the deck. The graph is maintained throughout, not built once and discarded. Tools are recommended integrations, not capabilities confirmed to be implemented.

| Phase | Required research and activities | Deliverables | Free or low-cost tools |
|---|---|---|---|
| **1. Current State & Intent** | Read the repo and goals; inventory routes, features, dependencies and existing UX evidence; flag unknowns | State snapshot, goal map, UX maturity assessment, dependency graph, research gaps | Git/GitHub API, Tree-sitter, dependency-cruiser (JS/TS), Cytoscape.js; Playwright + axe-core where an app runs |
| **2. User Discovery & Survey Design** | Identify hypothesised segments and jobs-to-be-done; review alternatives; design neutral screening and discovery questions; collect actual responses with consent | Provisional personas, recruitment criteria, survey/question packs, interview guide, evidence summary | PostHog Surveys or Formbricks; manual public-source research and interviews; CSV import |
| **3. Product-Market-Fit Exploration** | Test problem frequency, severity, alternatives, willingness to pay and demand; distinguish opinion from observed behaviour; define falsifiable hypotheses and success criteria | Hypothesis board, segment comparison, PMF signal register, experiment plan, prioritised POC scope | PostHog Surveys and analytics where available; Formbricks alternative; Python/pandas for analysis; public-source research |
| **4. POC & Usability Research** | Audit key flows, compare prototypes and implementation, test accessibility and usability with real participants, record task completion, errors and qualitative feedback | Flow audit, usability test script, prototype review, accessibility findings, prioritised decision memo | Penpot (optional design/prototype), Playwright, axe-core, PostHog; manual moderated sessions |
| **5. Live UX & Continuous Improvement** | Instrument approved events; gather contextual feedback; analyse funnels, task failures and friction; evaluate changes; revisit research hypotheses | Session signals, friction register, evidence-linked backlog, roadmap updates, before/after evaluation | PostHog analytics, surveys, feature flags and optional session replay; GitHub Issues; LangGraph/LangSmith for research workflow evaluation |

### Progression rules

- Phase 1 can start with a repository alone. Missing product goals or user information must be shown as unknown, not invented.
- Phases 2 and 3 can overlap with technical discovery. Do not wait for a finished interface to begin market research.
- Proceed into POC testing when there is an agreed hypothesis, testable journey and research protocol.
- Begin live research only after approved instrumentation, consent/privacy controls and a usable deployment are available.
- Return to earlier phases when goals, code or evidence change. Surveys and PMF experiments are not proof of PMF by themselves.

## 4. The Dependency Graph

The graph is the product's shared working model, not merely a code import diagram.

```mermaid
flowchart LR
  G[Product goal] --> H[User need hypothesis]
  G --> F[Feature]
  F --> U[UI journey]
  U --> C[Repo component]
  C --> T[Technical dependency]
  H --> S[Survey / interview]
  U --> P[POC usability test]
  S --> E[Research evidence]
  P --> E
  U -. planned .-> L[Live UX signals]
  L -. future evidence .-> E
  E --> D[Decision / priority]
  D --> B[Approved engineering task]
  B --> C
```

Minimum node types: `goal`, `segment`, `user_need`, `feature`, `journey`, `component`, `hypothesis`, `research_activity`, `evidence`, `finding`, `decision`, `work_item`.

Minimum relationship types: `supports`, `implements`, `depends_on`, `tests`, `produces`, `supports_or_challenges`, `informs`, `addresses`.

Every node and relationship should carry a stable ID, project ID, evidence/source reference, status and last updated time. Code-derived facts reference the commit SHA and path; research-derived facts reference the study and relevant evidence. Distinguish observed, inferred, proposed and superseded relationships. Show evidence gaps and proposed work with labels and dashed edges, not colour alone.

Start with PostgreSQL tables for nodes and edges, and Cytoscape.js for an interactive dependency view. A dedicated graph database is not required to prove the concept.

## 5. Research Automation and Feedback

The orchestration layer selects a focused workflow from the current graph and the maturity of the project:

1. Read the project snapshot and identify the next unanswered research question.
2. Select specialist tools for repository analysis, discovery, usability or live research.
3. Produce the required research artifact or proposed experiment.
4. Validate structure, source references, research quality and permissions.
5. Request human review where appropriate; collect real evidence only through approved channels.
6. Update the graph, propose delivery work and evaluate whether subsequent changes improved the outcome.

Apply **Symmetrical Intelligence Augmentation (SIA)** as an engineering principle: agents evaluate their research work and propose improvements; researchers contribute interpretation, corrections and judgement. Both advance from shared evidence. Learning is versioned and evaluated before it changes approved research procedures. Acceptance of a recommendation is not itself proof that it was correct.

Keep raw evidence separate from agent interpretations and approved knowledge. Do not substitute AI-generated personas, synthetic respondents or inferred intent for actual participant evidence.

## 6. Lean Technical Starting Point

| Component | Recommended project | Cost position |
|---|---|---|
| Repo discovery | [GitHub REST API](https://docs.github.com/en/rest/repos/contents), [Tree-sitter](https://github.com/tree-sitter/tree-sitter), [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | Existing GitHub access and free libraries; API limits apply |
| Graph & UI | [Cytoscape.js](https://js.cytoscape.org/) in a React/TypeScript interface | MIT library; no separate graph SaaS needed |
| Storage | [Supabase](https://supabase.com/pricing) or local PostgreSQL | Free hosted tier or local hosting; paid capacity when needed |
| Research capture | [PostHog](https://posthog.com/pricing) first; [Formbricks](https://github.com/formbricks/formbricks) if dedicated/self-hosted surveys are needed | Free usage allowances or open-source core; avoid running both by default |
| Design | [Penpot](https://penpot.app/design/prototyping) | Free plan/open-source self-host option; only if prototype authoring is needed |
| Browser and accessibility | [Playwright + axe-core](https://playwright.dev/docs/accessibility-testing) | Free libraries; manual accessibility testing still required |
| Analysis | [pandas](https://pandas.pydata.org/) | Free open-source library |
| Orchestration & evaluation | [LangGraph](https://www.langchain.com/langgraph), [LangSmith](https://www.langchain.com/pricing), Python/Pydantic | LangGraph free library; LangSmith limited free developer tier; model usage extra |

**Cost guardrail:** aim for zero new subscription fees for the local POC using existing hardware/accounts. Hosted storage, LLM inference, participant recruitment, incentives, transcription and ongoing maintenance may cost money. Configure usage caps, retention limits and review plan quotas before connecting live traffic. Open-source does not mean free hosting; Formbricks core is AGPLv3, so review licensing before modifying or embedding it commercially.

## 7. First POC: What to Prove

Start with one authorised GitHub repository and one web user journey. Do not build a new survey platform, analytics platform or design editor.

- Import a pinned commit and a short product brief; produce the state snapshot and graph.
- Generate one research plan and survey/question pack linked to a specific hypothesis and feature.
- Collect or import consented real responses; visibly distinguish missing evidence from findings.
- Run one browser flow and automated accessibility check where the app is available; capture manual review separately.
- Produce one decision memo and draft GitHub issue that trace back to evidence and affected code.
- Refresh the snapshot after a commit or research update; preserve earlier evidence and mark stale relationships.

**POC acceptance:** a reviewer can navigate from goal to journey to code to hypothesis to evidence to proposed action; every material claim has provenance or an explicit unknown marker; no unauthorised external write occurs; the graph can be refreshed without losing research history.

Live event collection is the next milestone, not a dependency for demonstrating the initial POC.

## 8. Non-Negotiable Boundaries

- No production credentials or sensitive source files in model prompts or traces. Enforce repository scopes, project isolation, secret filtering and data validation.
- Use consented participant data, pseudonymous IDs and minimal event capture. Disable replay by default; mask sensitive fields if enabled and define retention/deletion rules.
- Distinguish observed behaviour from hypotheses; show evidence limitations, sample size and uncertainty in conclusions.
- Automated accessibility checks supplement, not replace, human testing with assistive technologies and representative users.
- Human approval for publication, consequential roadmap changes, write-back and changes to the research agent's own rules.

## 9. Questions for the Formal PRD

- Which first repository, user segment and product journey will serve as the reference implementation?
- What maturity rubric and evidence thresholds will govern each phase transition?
- Which research data must stay local, and which external services may process it?
- Which artifact schema, integration permissions and evaluation datasets should be standardised?
- How will we measure time-to-insight, research quality, recommendation usefulness and delivery outcomes?

## Source and Verification Notes

The source PDF was reopened and all ten slides inspected. Its six deliverables are State Snapshot (slide 4), Dependency Graph (5), Progressive Research Path (6), Survey and PMF Toolkit (7), POC to Live Testing (8), and Live Research Loop (9). Slides 1–3 and 10 establish the value proposition, connected system view and customer outcomes.

The integration architecture, phase gates, SIA feedback design, proposed POC, privacy controls and tool selection are extensions for the pre-PRD, not statements that the deck describes an implemented product. Tool availability/free-tier positions were checked against official project and vendor pages on 5 December 2026, including [PostHog pricing](https://posthog.com/pricing), [Supabase pricing](https://supabase.com/pricing), [LangSmith pricing](https://www.langchain.com/pricing), [Formbricks licensing](https://github.com/formbricks/formbricks/blob/main/docs/self-hosting/advanced/license.mdx), and the linked library documentation. No integrations were installed or tested. Pricing and limits may change.
