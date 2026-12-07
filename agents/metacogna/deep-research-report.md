# Userly Product Memory Layer: A Plug-and-Play Architecture for Continuous Product Intelligence

## Architectural thesis

The right abstraction is **not “agent memory.”** It is a **Product Memory Layer**: a reusable, governed system that turns events, interactions, evidence, outcomes, corrections and product behaviour into increasingly durable representations of what the product and organisation have learned.

The cognitive-science analogy is useful, but it should remain an analogy rather than pretending software implements human memory literally. Episodic and semantic memory were originally distinguished as partially overlapping systems for personally situated events versus organised knowledge; working memory concerns temporary active information; prospective memory concerns intended future actions; and autobiographical-memory research explicitly connects remembered experience with present goals. citeturn947028search6turn947028search0turn947028search1turn947028search2 That gives Userly a useful vocabulary, but not a canonical seven-box taxonomy.

For Userly I recommend seven **overlapping engineering categories**:

| Memory category | What it means in Userly | Typical lifetime |
|---|---|---|
| Working | Active execution state, errors, intermediate computations, unresolved inputs | seconds–minutes |
| Episodic | What happened in a research run, session, experiment, release or customer interaction | hours–years |
| Semantic | Consolidated knowledge believed to hold beyond one episode | days–years |
| Procedural | Validated ways of doing work: workflows, policies, transformations, evaluators | versions |
| Prospective | Intended future actions, watches, reminders, expected outcomes, review conditions | until resolved |
| Preference | Explicit or inferred presentation, workflow and relevance preferences | time-varying |
| Longitudinal / narrative | Patterns assembled across episodes that describe trajectory and strategic evolution | durable |

Those categories should flow through **three loops** rather than live in seven isolated databases.

The **inner loop** is instantaneous: execution state, validation failures, retries, local corrections, tool responses and immediate feedback. The **middle loop** learns across a session, project, experiment or launch: episodes, provisional preferences, hypotheses, unresolved questions and short-lived working context. The **outer loop** consolidates evidence across many episodes into semantic knowledge, product trajectory, durable preference trends, forecasts, decision watches and organisational narrative. Working-memory research itself emphasises temporary integration rather than merely isolated buffers, which is a useful analogy for the first loop. citeturn947028search0

The crucial rule is:

> **Nothing becomes durable knowledge merely because it happened.**

An event becomes an episode. Episodes accumulate evidence. Evidence can support or contradict propositions. Only governed promotion creates semantic memory, preference changes, procedural updates or longitudinal conclusions.

That is the difference between storing signals and producing intelligence.

## Recommended architecture and stack

The MVP should be deliberately small. Userly already has TypeScript application code, workflow contracts, a research engine, model-gateway boundaries, state-management evaluations and architectural ADRs in the current tree. The supplied repository snapshot shows separate workflow, API, gateway, research-engine and evaluation structures that should be reconciled rather than replaced. fileciteturn0file0

My unambiguous MVP recommendation is:

**Application and orchestration:** TypeScript + LangGraph  
**Canonical store:** PostgreSQL + pgvector  
**Analytical archive:** S3-compatible object storage + Parquet  
**Analytics / feature engineering:** Python + Polars + DuckDB + Pandera  
**Statistics / predictive modelling:** statsmodels + scikit-learn  
**Experiment/model lineage:** MLflow  
**LLM access:** existing Userly IntelligencePort → Bifrost  
**LLM/graph observability:** LangSmith  
**Optional fast session cache:** Valkey, added only after latency measurements justify it  
**Temporal graph:** Graphiti adapter later, not part of MVP authority  
**LangMem:** optional memory-extraction/promoter adapter, not the canonical memory system

PostgreSQL should remain authoritative because structured facts, identities, tenant boundaries, provenance, corrections, consent state and deletion relationships need transactional semantics. pgvector adds semantic retrieval without creating a second authoritative memory database; pgvector supports exact nearest-neighbour search by default and HNSW/IVFFlat approximate indexes when scale requires them. citeturn462571search6turn462571search7 Use pgvector 0.8.7 or later because 0.8.7 included a security fix for an IVFFlat build vulnerability. citeturn462571search8

Parquet should hold immutable or append-oriented analytical snapshots because it is columnar and works efficiently with projection and filter pushdown. DuckDB can query Parquet directly, while Polars’ lazy engine supports query optimisation, streaming and schema checks before execution. citeturn207308search3turn207308search0 Pandera adds dataframe-level type, nullability and custom validation checks before data reaches statistical or machine-learning pipelines. citeturn207308search6

statsmodels is the right first statistical layer because it exposes coefficients, uncertainty, residual diagnostics and classical time-series models rather than only predictions; scikit-learn complements it for classification, regression, preprocessing and probability calibration. citeturn207308search8turn207308search9turn207308search7 MLflow should track datasets, parameters, metrics and model versions once predictive models are introduced. citeturn207308search10

### Systems diagram

```mermaid
flowchart TB
    subgraph SOURCES["Signals & Evidence"]
        UI["Userly UI / explicit preferences"]
        PROD["Product telemetry / outcomes"]
        RESEARCH["Research / experiments / OSINT"]
        EXT["External integrations"]
    end

    subgraph BACKBONE["Deterministic LangGraph Backbone — TypeScript"]
        ING["Ingest + policy gate"]
        NORM["Validate + normalize"]
        ROUTE["Deterministic routing"]
        ERR["Inner-loop error / correction state"]
        PROMOTE["Promotion gate"]
        ACTION["Typed proposal / approved action"]
    end

    subgraph MEMORY["Product Memory Layer"]
        PG["PostgreSQL\nCANONICAL AUTHORITY\nEvents • episodes • facts • preferences\nprovenance • consent • revisions"]
        PGV["pgvector\nDERIVED RETRIEVAL INDEX"]
        LGSTORE["LangGraph checkpointer/store\nEXECUTION + short-lived context"]
        CACHE["Valkey\nOPTIONAL session/cache accelerator"]
        OBJ["Object Storage + Parquet\nANALYTICAL HISTORY"]
    end

    subgraph INTELLIGENCE["Optional Processing Subgraphs"]
        FUNC["Deterministic functions"]
        LLM["LLM analysis via\nIntelligencePort → Bifrost"]
        LM["LangMem adapter\nOPTIONAL promotion/extraction"]
        GRAPH["Graphiti adapter\nOPTIONAL temporal graph"]
    end

    subgraph ANALYTICS["Analytics Plane — Python"]
        POLARS["Polars\ntransform / feature engineering"]
        DUCK["DuckDB\nhistorical analytical queries"]
        PANDERA["Pandera\ndata contracts"]
        STATS["statsmodels\ninference / time series"]
        SK["scikit-learn\nprediction / calibration"]
        MLFLOW["MLflow\nexperiments + model lineage"]
    end

    subgraph SERVING["Intelligence Serving"]
        RECALL["Memory Recall Port"]
        FEATURES["Feature Port"]
        PRED["Prediction Port"]
        BRIEF["PARALLAX intelligence estimate\ntrajectory • watches • proposals"]
    end

    UI -->|write| ING
    PROD -->|write| ING
    RESEARCH -->|write| ING
    EXT -->|write| ING

    ING --> NORM --> ROUTE
    ROUTE --> ERR
    ERR -->|instant correction| ROUTE
    ROUTE -->|event / episode write| PG

    ROUTE --> FUNC
    ROUTE -. only when required .-> LLM
    LLM -. optional extraction .-> LM
    LM -->|proposal, never authority| PROMOTE
    FUNC --> PROMOTE
    PROMOTE -->|approved promotion| PG

    PG -->|derived embeddings| PGV
    PG -->|execution projection| LGSTORE
    LGSTORE -. optional acceleration .-> CACHE

    PG -->|analytical export| OBJ
    OBJ --> DUCK
    OBJ --> POLARS
    POLARS --> PANDERA
    PANDERA --> STATS
    PANDERA --> SK
    STATS --> MLFLOW
    SK --> MLFLOW

    PG -. optional temporal projection .-> GRAPH

    PG --> RECALL
    PGV --> RECALL
    POLARS --> FEATURES
    SK --> PRED
    STATS --> PRED

    RECALL --> BRIEF
    FEATURES --> BRIEF
    PRED --> BRIEF

    BRIEF -->|typed proposal| ACTION
    ACTION -->|outcome feedback| ING
```

The **solid architectural boundary** is important: PostgreSQL owns memory; pgvector, LangGraph stores, Graphiti and analytical feature tables are derived views. Deleting or correcting authoritative memory therefore has a deterministic propagation path into every derived representation.

LangGraph’s checkpointer is excellent for resumable thread state, including human interrupts, but that state should not become Userly’s canonical product knowledge. LangGraph’s own guidance distinguishes checkpointers from longer-lived stores, and its nodes operate on explicit state rather than magical implicit memory. citeturn462571search0turn167931search7

### Library decisions

| Technology | MVP decision | Reason |
|---|---|---|
| LangGraph checkpointer/store | **Keep** | Execution recovery and bounded runtime state |
| LangMem | **Adapter / experiment** | Useful structured extraction/updating, but LLM-driven memory management must not own canonical truth; it supports schemas and insert/update/delete controls. citeturn462571search3 |
| Mem0 | **Defer** | Capable self-hosted memory engine with CRUD and metadata, but would duplicate Userly’s canonical-memory semantics and storage authority. citeturn167931search0turn167931search2 |
| Graphiti | **Later adapter** | Strong fit for temporally evolving relationships, fact invalidation and episodic provenance; Apache-2.0 and self-hostable, but adds graph infrastructure and LLM extraction complexity. citeturn762081search0turn167931search5 |
| Zep | **Enterprise experiment only** | Managed temporal Context Graph with governance and source traceability; useful when operating large numbers of context graphs becomes burdensome. citeturn762081search4turn762081search5 |
| Letta | **Exclude from core** | Excellent agent-centric persistent memory blocks, but Userly needs product/organisation memory independent of any one persistent agent. citeturn462571search5turn167931search4 |
| PostgreSQL + pgvector | **Keep** | One transactional authority plus vector retrieval |
| Valkey | **Defer** | Add only when measured session/retrieval latency justifies another operational component; its search module supports vector, numeric, tag and full-text search. citeturn462571search10 |
| Polars | **Keep** | Efficient versioned transforms and feature construction |
| DuckDB | **Keep** | Simple analytical querying over Parquet |
| Pandera | **Keep** | Runtime analytical data validation |
| dbt Semantic Layer | **Defer** | Adopt once metric ownership spans teams/warehouse workloads; dbt supports centrally defined semantic models, metrics and dimensions. citeturn207308search5 |
| Feast | **Defer** | Introduce when many production models require shared online/offline features; its primary value is point-in-time-correct historical feature retrieval and serving parity. citeturn207308search11 |
| MLflow | **Keep when first model ships** | Model/data lineage and experiment reproducibility |

The upgrade trigger for Graphiti is **relationship/time complexity**, not record count: introduce it when temporal multi-hop questions such as “which strategic beliefs depended on evidence that was valid at release X but invalidated before release Y?” become common and expensive in relational SQL. Graphiti explicitly models episodic provenance, temporally valid/invalid facts and hybrid graph/search retrieval. citeturn762081search0turn762081search11

The trigger for Feast is **feature reuse and online-serving complexity**, not simply “we use ML.” Use it when multiple models need shared point-in-time features and offline/online consistency becomes difficult to maintain manually. citeturn207308search11

## Memory contracts, identity and promotion

A plug-and-play memory system needs a **language-neutral envelope** before it needs another framework.

CloudEvents is a sensible outer-envelope inspiration because it standardises event metadata independently of transport and has established JSON, Protobuf, HTTP, Kafka and other bindings. citeturn707729search0turn707729search2 I would not expose raw CloudEvents as the Userly domain model; instead, adopt its interoperability principles and use JSON Schema 2020-12 for canonical schema validation. JSON Schema 2020-12 remains the current published JSON Schema specification. citeturn707729search3

### Proposed `ProductMemoryEnvelope v1`

```json
{
  "specversion": "userly.memory/1.0",
  "id": "mem_01...",
  "event_type": "preference.observed.v1",
  "schema_uri": "urn:userly:schema:preference-observed:1",
  "tenant_id": "org_...",
  "subject": {
    "scope": "individual",
    "subject_id": "usr_..."
  },
  "product_id": "prd_...",
  "project_id": "proj_...",
  "session_id": "sess_...",
  "run_id": "run_...",

  "occurred_at": "2026-12-07T10:12:31+10:30",
  "observed_at": "2026-12-07T10:12:32+10:30",
  "recorded_at": "2026-12-07T10:12:33+10:30",

  "valid_time": {
    "from": "2026-12-07T10:12:31+10:30",
    "to": null
  },

  "memory_class": ["episodic", "preference"],
  "loop": "middle",

  "payload": {},

  "evidence": {
    "source_ids": ["evt_..."],
    "method": "explicit_user_setting",
    "confidence": 1.0
  },

  "epistemics": {
    "status": "observed",
    "contradicts": [],
    "supersedes": null
  },

  "policy": {
    "purpose": ["personalisation"],
    "consent_basis": "explicit",
    "retention_class": "account_lifetime",
    "deletion_scope": "subject"
  },

  "lineage": {
    "producer": "userly.preferences",
    "transform_version": "pref-transform@1.3.0",
    "parent_ids": []
  },

  "idempotency_key": "..."
}
```

The distinction among `occurred_at`, `observed_at`, `recorded_at` and validity intervals prevents a major class of analytical mistakes. “The customer cancelled on Monday,” “we learned on Wednesday that they cancelled Monday,” and “our database received the event Thursday” are different facts. Graphiti’s explicit temporal model is one reason it is interesting for the later graph projection. citeturn762081search0

Identity should be hierarchical:

```text
tenant
 ├── organisation
 │    ├── product
 │    │    ├── project
 │    │    │    └── session
 │    │    └── longitudinal product memory
 │    └── organisational memory
 └── individual
      └── personalisation memory
```

Individual memory must never leak into another tenant or be automatically promoted into organisational knowledge. Product patterns may aggregate individual events only through purpose-approved transforms. Explicit user preferences must outrank inferred preferences, and a reversible user override should reset or suppress an inference without deleting unrelated historical evidence.

### Promotion through the three loops

```mermaid
flowchart LR
    I["INNER LOOP\nWorking state\nerrors • retries • corrections"]
    M["MIDDLE LOOP\nEpisodes\nsession/project learning\nprovisional preferences"]
    O["OUTER LOOP\nSemantic knowledge\nlongitudinal patterns\ntrajectory"]
    F["Feedback / correction"]

    I -->|"validated episode"| M
    M -->|"evidence threshold + promotion policy"| O
    O -->|"prior knowledge / expectations"| M
    M -->|"retrieved context"| I

    F --> I
    F --> M
    F --> O
```

Promotion should be deterministic in **authority**, even when interpretation is probabilistic. An LLM may produce `ProposedMemoryPromotion`; a policy node decides whether it may be committed.

A promotion rule might require, for example: acceptable consent purpose, sufficient provenance, no unresolved hard contradiction, schema validity, tenant match, and either explicit user confirmation or an evidence/confidence threshold appropriate to the memory class.

### SDK and ports

Keep the application SDK aligned with the existing TypeScript codebase; expose the analytics plane through language-neutral contracts so Python can operate without forcing an application migration.

```ts
interface MemoryPort {
  ingest(event: ProductMemoryEnvelope): Promise<IngestResult>;
  recall(query: RecallQuery): Promise<MemoryResult[]>;
  promote(proposal: PromotionProposal): Promise<PromotionResult>;
  correct(command: CorrectionCommand): Promise<CorrectionResult>;
  forget(command: ForgetCommand): Promise<DeletionReceipt>;
  feedback(event: FeedbackEvent): Promise<void>;
}

interface FeaturePort {
  getFeatures(request: FeatureRequest): Promise<FeatureVector>;
}

interface PredictionPort {
  predict(request: PredictionRequest): Promise<PredictionResult>;
}

interface PolicyPort {
  authorize(operation: MemoryOperation): Promise<PolicyDecision>;
}

interface MemoryProviderAdapter {
  index(records: CanonicalMemoryRecord[]): Promise<void>;
  search(query: ProviderQuery): Promise<ProviderResult[]>;
  purge(subject: PurgeScope): Promise<PurgeReceipt>;
}
```

Conformance tests should require every provider adapter to pass tenant-isolation, idempotency, correction, supersession, point-in-time recall, deletion propagation, schema-version compatibility, provenance round-trip and deterministic-replay tests.

A minimal integration is therefore conceptually simple:

```ts
await memory.ingest(event);                 // canonical write
const context = await memory.recall(query); // governed recall
const result = await graph.invoke({ context, input });
await memory.feedback(toOutcomeEvent(result));
```

The graph does not know whether recall came from SQL, pgvector, a future Graphiti adapter or a cache.

## Making memory statistically and predictively actionable

The memory layer should implement a versioned transformation path:

```text
RAW
  ↓
VALIDATED
  ↓
CURATED
  ↓
FEATURE-READY
  ↓
MODEL / STATISTICAL ANALYSIS
  ↓
INSIGHT OR PREDICTION
  ↓
TYPED PROPOSAL
  ↓
OUTCOME EVENT
  ↺
MEMORY
```

**Raw** means immutable source events wherever retention policy permits. **Validated** means schema, identity, units, time and required-field checks have passed. **Curated** means duplicates, known corrections, supersessions and taxonomy mappings have been resolved without erasing history. **Feature-ready** means windows, cohorts and point-in-time joins have been constructed without using information that would not have been known at prediction time.

Feast’s point-in-time join documentation illustrates exactly why this matters: historical training rows must use feature values that were available at that historical timestamp rather than current values, otherwise future information leaks into training. citeturn207308search11 Userly can implement this itself initially with SQL/Polars and only introduce Feast when feature-scale justifies it.

Standardise **events separately from metrics**. An event describes something that happened; a metric is a versioned function over events.

For example:

```text
event:
integration.connected.v2

metric:
weekly_activation_rate.v3

definition:
activated_accounts_7d / eligible_accounts_7d

eligibility:
account_age >= 24h
AND product_tier IN (...)
AND test_account = false

window:
ISO week, tenant timezone

owner:
Product Intelligence

transform:
activation_metrics@3.2.1
```

This registry prevents two dashboards from quietly using different meanings for “activation.”

Missing values must carry meaning. `null`, “not observed,” “not applicable,” “withheld by policy,” “late event,” and “failed collection” should not collapse into a single empty value. Units must be explicit. Late-arriving events should trigger recomputation of affected aggregates rather than mutate the historical event itself.

### Worked example: evolving product experience

Suppose Userly observes:

| Event | Immediate interpretation | Memory handling |
|---|---|---|
| User explicitly selects “expert technical depth” | Strong explicit preference | Preference memory, confidence 1.0 |
| User repeatedly expands detailed evidence panels | Behavioural support | Episodic evidence; does not override explicit choice |
| One session contains three failed repository connections | Possible friction | Inner-loop error → session episode |
| User corrects “concise responses” to “detailed” | Explicit correction | Supersede old preference; preserve lineage |
| Repository completion rises after onboarding change | Product outcome | Longitudinal product episode |
| Sustained repository usage remains flat | Contradictory strategic evidence | Decision watch / intelligence reassessment |

Feature transformations might include:

| Feature | Example definition |
|---|---|
| `repo_failure_rate_7d` | failed repository attempts / total attempts in preceding 7 days |
| `repo_completion_rate_30d` | completed connections / eligible connection starts |
| `sustained_usage_30d` | accounts using integration on ≥3 distinct days within 30 days |
| `preference_detail_score` | explicit setting, otherwise recency-weighted behavioural estimate |
| `preference_confidence` | calibrated support based on source type, repetition and contradiction |
| `decision_evidence_age_days` | current time − most recent material supporting evidence |
| `contradiction_density_90d` | material contradictory evidence / all evidence attached to judgment |
| `trajectory_slope_12w` | robust regression slope of validated weekly outcome metric |
| `trajectory_uncertainty` | confidence interval for trajectory slope |

A behavioural preference estimate could be expressed as:

\[
S_t =
\frac{\sum_i w_i x_i}{\sum_i w_i},
\qquad
w_i = q_i e^{-\lambda \Delta t_i}
\]

where \(x_i\) represents observed behaviour, \(q_i\) represents evidence quality and \(e^{-\lambda\Delta t_i}\) applies temporal decay. An explicit setting is not blended into that estimate as merely another observation; it acts as an override.

For product trajectory, start with descriptive statistics and uncertainty before machine learning. For a weekly activation metric, report the estimate, sample size and confidence interval; compare cohorts with an appropriate test or regression model; inspect trend and seasonality before forecasting. statsmodels supports OLS, GLS and time-series models with inferential output. citeturn207308search8turn207308search9

For predictive classification—say “probability an account will adopt repository integration within 30 days”—use a temporally split training design and assess discrimination **and calibration**. A predicted probability of 0.8 should mean roughly 80% occurrence among comparable predictions if the model is well calibrated; scikit-learn provides calibration curves and cross-validated calibrators. citeturn207308search7

Prediction must never be phrased as causation.

> **Predictive claim:** accounts exhibiting A, B and C are more likely to adopt.

> **Causal claim:** changing A will increase adoption.

The second requires a causal design: ideally a randomised experiment, or a carefully justified quasi-experimental method. A high-performing classifier does not establish that intervention on its strongest feature changes the outcome.

Small samples require restraint. For early launches, prefer uncertainty ranges, Bayesian or exact estimates where appropriate, and descriptive evidence over fragile high-dimensional models. Cold-start personalisation should use explicit preferences, product context and population-level defaults until enough individual evidence accumulates.

## Personalisation, trajectory and intelligence

The most interesting outcome is not a better chatbot. It is a **memory-backed ProductOps intelligence organisation**.

Personalisation should be represented as four distinct layers:

| Layer | Authority |
|---|---|
| Explicit user choices | Highest |
| Inferred time-varying preferences | Reversible and confidence-weighted |
| Product context | Shared product/project knowledge |
| Organisational learning | Aggregated, governed longitudinal patterns |

This matters because “Arvin likes detailed technical answers” and “technical users of Product X increasingly prefer workflow Y” are entirely different epistemic objects. One is individual preference memory; the other is an organisational product hypothesis requiring aggregated evidence.

The outer loop should create a **Product Narrative**, but the narrative must remain reconstructable from evidence rather than becoming a free-form LLM summary.

A durable trajectory record might look like:

```text
Q1
Hypothesis: repository integration friction suppresses adoption.
Evidence confidence: moderate.
Trajectory: negative.

Q2
Onboarding changed.
Connection completion: +18%.
Sustained usage: unchanged.
Original hypothesis weakened.

Q3
Segment analysis identifies permission restrictions.
New hypothesis: organisational access explains adoption gap.
Trajectory: mixed; completion positive, retained usage flat.

Q4
Permission-aware workflow released.
Sustained integration use: positive trend.
Original decision debt resolved.
```

This is where episodic memory becomes semantic and eventually narrative: individual observations are retained, propositions are revised, and the long-term representation explains **how the organisation’s understanding changed**.

The inner loop detects the error.

The middle loop asks whether the error is part of a recurring episode.

The outer loop asks whether repeated episodes mean the organisation’s model of the product is wrong.

That gives PARALLAX a genuinely coherent memory architecture.

Actionability then comes through typed outputs, never autonomous strategy changes:

```ts
type IntelligenceProposal = {
  propositionId: string;
  finding: string;
  evidenceIds: string[];
  confidence: number;
  uncertainty: string[];
  affectedDecisions: string[];
  proposedAction: ProposedAction;
  reviewRequired: true;
};
```

The deterministic main graph evaluates the proposal against policy, governance and workflow state. The LLM can interpret; it cannot promote itself to authority.

## Rollout, evaluation and acceptance criteria

I would stage the Product Memory Layer in four releases rather than attempt the full intelligence architecture at once.

**Foundation** establishes the envelope, identities, tenant boundaries, time semantics, provenance, PostgreSQL authority, correction/deletion propagation, inner-loop LangGraph state and episodic writes. **Consolidation** adds semantic promotion, explicit/inferred preference separation, pgvector recall and longitudinal episode aggregation. **Analytics** adds Parquet exports, Polars/DuckDB/Pandera transforms, metric registry, statistical analysis and MLflow. **Intelligence** adds predictive models, decision watches, product trajectory, optional Graphiti projection and eventually feature-store infrastructure if justified.

The acceptance gates should measure memory as a product capability, not merely database uptime:

| Dimension | Initial acceptance target |
|---|---|
| Ingest idempotency | duplicate canonical writes = 0 |
| Tenant isolation | 100% adversarial isolation tests pass |
| Correction propagation | canonical + indexes converge deterministically |
| Deletion propagation | all authorised derived representations removed or tombstoned within defined SLA |
| Memory factual accuracy | ≥95% on curated evaluation set before semantic promotion |
| Retrieval relevance | benchmarked Recall@K / nDCG against labelled memory queries |
| Preference correctness | explicit override always wins |
| Provenance completeness | 100% promoted memories trace to source |
| Point-in-time correctness | 100% historical feature conformance fixtures pass |
| Predictive calibration | monitored Brier/calibration error; threshold specific to model/use case |
| Drift | feature and outcome drift monitored by cohort/time |
| Online impact | controlled experiment before claiming personalisation uplift |
| Recovery | replay produces equivalent canonical state |
| LLM independence | deterministic workflow completes without LLM where capability does not require one |

Do not hard-code arbitrary universal thresholds for calibration, retrieval or model accuracy. Establish baselines per use case, then version acceptance criteria with the model and dataset.

The current repository already contains a substantial `evals/state-management` catalogue and workflow/LLM regression tests, so the memory conformance suite should extend that evaluation culture rather than start a parallel testing regime. fileciteturn0file0

The architecture also preserves your previous decisions: the main LangGraph is deterministic; processing subgraphs may be pure functions or LLM-assisted; Bifrost remains behind a provider-neutral intelligence port; LangSmith observes LLM behaviour; canonical data remains Userly-owned; and no refactor requires destroying existing data or rewriting working components.

The resulting architecture is simple at its centre:

**Postgres remembers what happened.  
The memory layer remembers what it means.  
Analytics determines what is changing.  
PARALLAX determines why that change matters.  
The deterministic graph decides what is allowed to happen next.**

That is the architecture I would build.