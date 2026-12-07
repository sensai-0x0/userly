# **Userly :: Continuous Product Intelligence**

I think the breakthrough lies in abandoning the conventional notion of a product intelligence dashboard altogether.

An intelligence service does not merely collect information. It establishes what is known, what is uncertain, what is changing, what competing explanations exist, what is likely to happen next and what action would produce the greatest strategic advantage.

Userly should be capable of doing the same for a product.

The fundamental distinction is:

| Level                  | Question answered                                  |
| ---------------------- | -------------------------------------------------- |
| Data                   | What happened?                                     |
| Information            | What does this data describe?                      |
| Context                | How does it relate to our situation?               |
| Knowledge              | What have we established?                          |
| Intelligence           | What does this mean for our objectives?            |
| Strategic intelligence | What should we anticipate and prepare for?         |
| Adaptive intelligence  | How should our strategy evolve as reality changes? |

Most product analytics tools concentrate on the first few levels. Userly should aspire to operate across all seven.

I will develop one idea across three evolutionary iterations, using the same assessment criteria each time. The objective is not three unrelated features, but one genuinely differentiated capability that becomes progressively more ambitious.

## **The intelligence doctrine**

Before designing the feature, I looked at established intelligence analysis practices and contemporary product intelligence platforms.

The US intelligence community's analytical standards emphasise uncertainty, alternative explanations, objectivity and the distinction between evidence and analytical judgment. The Analysis of Competing Hypotheses methodology similarly encourages analysts to seek evidence that challenges their preferred explanation.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.dni.gov\&sz=32)

dni.gov+2



These principles translate remarkably well to product development.

However, the commercial competition is already sophisticated. Productboard Spark combines customer, market, codebase and strategic context, while Dovetail continuously analyses customer signals and connects findings to product development workflows.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://support.productboard.com\&sz=32)

Productboard Support+2



Simply connecting signals, generating insights and updating a roadmap is therefore not sufficiently differentiated.

Userly needs to go further: **continuously challenge the organisation's understanding of its own product, actively investigate its blind spots and measure whether its strategic judgments were correct.**

# **Iteration 01 :: The Living Intelligence Estimate**

Codename

# **PERCEPTION**

A product that continuously understands its own reality.

### **The idea**

Every product has an implicit theory about why it should succeed.

It contains assumptions about users, markets, competitors, technology, behaviour, pricing and the value of particular features.

Usually, this theory is scattered across PRDs, conversations, presentations, research documents and the minds of individual team members.

Userly should make that theory explicit, structured, continuously evaluated and connected to evidence.

### **The Living Intelligence Estimate**

Every significant product judgment is informed by multiple contextual domains.

### **What constitutes an intelligence estimate?**

| Component                 | Purpose                                        |
| ------------------------- | ---------------------------------------------- |
| Key intelligence question | What are we trying to understand?              |
| Current assessment        | What do we presently believe?                  |
| Supporting evidence       | Why do we believe it?                          |
| Contradictory evidence    | What challenges our assessment?                |
| Alternative hypotheses    | What else could explain the situation?         |
| Assumptions               | What has not been established?                 |
| Confidence                | How strong is the basis for our judgment?      |
| Implications              | Why does this matter to the product?           |
| Indicators                | What developments would change our assessment? |
| Intelligence requirements | What information are we missing?               |

### **Example: Userly researching itself**

Imagine the following fictional signals emerge:

- Customers frequently export research documents.
- Repository integration adoption remains low.
- Interviews indicate that users value engineering traceability.
- Engineering effort is increasingly allocated to repository integrations.
- A competitor announces automated research-to-development handoffs.

A conventional platform might recommend improving repository integrations.

Userly would instead produce several competing explanations.

| Hypothesis                                                       | Assessment                                           |
| ---------------------------------------------------------------- | ---------------------------------------------------- |
| H01: Repository integrations are difficult to configure          | Plausible; investigate onboarding friction           |
| H02: Users prefer established document-centric workflows         | Plausible; export behaviour provides limited support |
| H03: The wrong users are being acquired                          | Unresolved; segment-level evidence required          |
| H04: Users value integrations but lack organisational permission | Unresolved; investigate access restrictions          |
| H05: Integration adoption is being measured incorrectly          | Requires telemetry verification                      |

The resulting intelligence estimate would explain which interpretations are currently most credible, which remain untested and what decisions should not yet be made.

### **The architectural advantage**

Much of the underlying foundation is already represented in Userly's proposed architecture: hypotheses, evidence, observations, decisions, artifact versions, dependency traversal and change propagation.

The new capability is a persistent analytical assessment that connects these entities and evolves over time.

### **Assessment**

# **4.4 / 5.0**

Iteration 01

Strategic value

4.4

Analytical depth

4.5

Originality

3.7

Architectural fit

4.8

Implementation feasibility

4.6

**Strength:** Establishes genuine analytical intelligence rather than simple information synthesis.

**Weakness:** Still largely reactive. It updates its understanding when evidence arrives, but it does not necessarily know what intelligence it should actively seek.

**Verdict:** An excellent foundation. Not yet the killer feature.

# **Iteration 02 :: The Strategic Intelligence Service**

Codename

# **FORESIGHT**

A product that actively investigates its own blind spots.

### **The evolutionary leap**

Instead of waiting for information, Userly should autonomously identify what information it needs, why it needs it and how urgently it needs it.

An intelligence service operates according to intelligence requirements. Collection is directed towards resolving consequential uncertainties, not merely accumulating information.

Userly should introduce an equivalent of **Priority Intelligence Requirements (PIRs)**.

Examples include:

- What is preventing our target customers from adopting the product?
- Which underlying assumptions could invalidate the current roadmap?
- What market developments could make our differentiation obsolete?
- Where are engineering resources being consumed without evidence of customer value?
- What opportunities are we failing to recognise?
- Which unresolved question could change our next major investment decision?

Each intelligence requirement becomes an actively managed, evidence-linked object.

## **The continuous intelligence cycle**

Collection is driven by intelligence requirements. Analytical gaps generate subsequent collection requirements.

### **Six analytical capabilities**

01

**Strategic Direction**

Translate business objectives into prioritised intelligence questions.

02

**Collection Management**

Identify missing evidence and task authorised research capabilities to obtain it.

03

**All-Source Analysis**

Combine qualitative research, analytics, engineering reality, market intelligence and public sources.

04

**Alternative Analysis**

Challenge dominant interpretations using competing hypotheses and disconfirming evidence.

05

**Indications and Warning**

Identify meaningful changes before they become obvious operational problems.

06

**Intelligence Dissemination**

Deliver actionable assessments tailored to executives, product managers, designers and engineers.

## **The intelligence gap radar**

The product manager should be able to see not just what the organisation knows, but where its understanding is dangerously incomplete.

### **Strategic knowledge coverage**

Illustrative assessment for a fictional product

Evidence coverage

Required coverage

A critical intelligence gap exists where a strategically important decision depends on weak or outdated evidence.

The system should not confuse the amount of available data with the quality of understanding.

## **Example: Userly moves from analysis to active investigation**

Returning to our earlier repository integration example, the intelligence service now identifies an unresolved question:

**PIR-014:** Is low repository integration adoption caused by insufficient demand, implementation friction or organisational restrictions?

It proposes a targeted collection plan.

| Collection task                        | Capability              | Processing type |
| -------------------------------------- | ----------------------- | --------------- |
| Verify integration telemetry           | Analytics integration   | Deterministic   |
| Compare adoption by customer segment   | Statistical analysis    | Deterministic   |
| Inspect implementation friction        | Repository intelligence | Hybrid          |
| Analyse relevant interview transcripts | UX research             | LLM-assisted    |
| Examine competitor onboarding          | Public OSINT            | Hybrid          |
| Design a discriminating experiment     | Research design         | LLM-assisted    |
| Reassess competing explanations        | Intelligence analysis   | Hybrid          |

Each task has an expected information benefit, acquisition cost, urgency and decision relevance.

Userly can then prioritise the investigation that is most likely to change an important decision, rather than performing every possible research activity.

This introduces the concept of **value of information**.

Sometimes the most valuable thing a product team can do is not to build a feature. It is to resolve an uncertainty that determines whether ten other features should be built at all.

### **Assessment**

# **4.6 / 5.0**

Iteration 02

Strategic value

4.8

Analytical depth

4.7

Originality

4.5

Architectural fit

4.8

Implementation feasibility

4.2

**Strength:** Userly becomes an active research and intelligence service that directs its own authorised collection activities.

**Weakness:** Although it identifies risks and opportunities, it still does not systematically anticipate the consequences of strategic decisions or learn whether its predictions were correct.

**Verdict:** Commercially compelling and substantially more differentiated. But we can go further.

# **Iteration 03 :: The Strategic Consequence Engine**

Codename

# **PARALLAX**

A product that investigates its reality, explores its possible futures and learns from the consequences of its decisions.

This is where I think we find the killer feature.

What if Userly did not merely maintain an understanding of the product as it exists today, but maintained an evolving model of its **possible futures**?

Not a simulated customer chatbot. Not another forecasting dashboard. Not an LLM pretending to predict the future.

A continuously updated, evidence-backed strategic consequence model that connects:

- What the organisation believes.
- What the organisation intends to build.
- What it expects to happen as a result.
- What could happen instead.
- What actually happens.
- What the organisation must reconsider.

Every significant decision becomes a testable strategic proposition.

## **3.1 The Product Reality Model**

Userly maintains five interconnected representations of the product.

Observed outcomes feed back into the organisation's interpretation of reality, assumptions and strategic objectives.

The differences between these representations become intelligence in their own right.

| Reality discrepancy           | Intelligence produced          |
| ----------------------------- | ------------------------------ |
| Observed vs interpreted       | Potential analytical bias      |
| Interpreted vs intended       | Strategic misalignment         |
| Intended vs possible          | Feasibility and execution risk |
| Possible vs realised          | Forecast error                 |
| Intended vs realised          | Product outcome gap            |
| Historical vs current reality | Strategic drift                |

Userly becomes capable of recognising when an organisation's strategy is operating on an outdated understanding of the world.

## **3.2 Strategic wargaming for product decisions**

Before committing significant engineering resources, Userly evaluates alternative courses of action.

Using our fictional repository integration example:

| Course of action | Strategic proposition                               |
| ---------------- | --------------------------------------------------- |
| COA-01           | Invest heavily in automated repository integrations |
| COA-02           | Simplify document-based workflows                   |
| COA-03           | Develop a lightweight integration bridge            |
| COA-04           | Delay development and investigate adoption barriers |
| COA-05           | Reposition the product towards technical teams      |

Each alternative is evaluated against customer evidence, engineering dependencies, opportunity cost, market conditions, business objectives and uncertainty.

### **Interactive strategic scenario explorer**

Concept demonstration using illustrative rules, not an empirically validated prediction model.

Evidence of integration demand

50%

Weak

Strong

Evidence of adoption friction

60%

Low

High

Competitive urgency

50%

Low

High

### **Relative strategic suitability**

Lightweight integration bridge

73/100

Reversible approach with lower initial commitment.

Investigate before committing

66/100

Resolves uncertainty at the cost of delaying delivery.

Document-first workflow

63/100

Supports existing behaviour but may miss integration opportunities.

Full repository integration

53/100

High commitment; dependent on genuine integration demand.

Preferred course under the illustrative assumptions

**Lightweight integration bridge**

The production version would employ validated statistical models where possible, explicit assumptions, evidence-backed analytical judgments and sensitivity analysis.

LLMs could generate plausible alternatives and examine strategic implications. They must not manufacture numerical probabilities merely because the interface expects a number.

## **3.3 The Strategic Futures Graph**

This is the architectural innovation I would particularly emphasise.

You already have the concept of a product dependency graph. Extend its logical model to include the consequences of potential decisions.

### **Strategic Futures Graph**

Crucially, unselected alternatives are retained.

An organisation can revisit a previously rejected strategy when market conditions change, without restarting its entire research process.

They remain hypothetical alternatives, however. Userly cannot observe what would actually have happened under a decision that was never implemented without appropriate causal evidence.

## **3.4 Decision Debt**

This could become one of Userly's signature metrics.

Software engineering has technical debt. Product strategy has an equivalent: **decision debt**.

Decision debt accumulates when consequential product decisions remain operational even though their supporting evidence has weakened, expired or been contradicted.

| Decision debt category | Example                                              |
| ---------------------- | ---------------------------------------------------- |
| Assumption debt        | An untested hypothesis underpins multiple features   |
| Evidence debt          | Market research is no longer representative          |
| Contradiction debt     | New evidence conflicts with the current roadmap      |
| Outcome debt           | A shipped feature has never been evaluated           |
| Dependency debt        | Multiple initiatives rely on a questionable decision |
| Opportunity debt       | A promising alternative has never been investigated  |

Illustrative strategic debt index

# **63 / 100**

Higher values represent greater unresolved decision exposure.

Assumption debt

78/100

Evidence debt

65/100

Contradiction debt

85/100

Outcome debt

47/100

Dependency debt

61/100

Opportunity debt

42/100

Conceptual metric. Production weights and thresholds would require validation and transparent configuration.

Unlike technical debt, decision debt can be invisible in a perfectly functioning application.

The code may work flawlessly while implementing a strategy that is no longer valid.

Userly should expose that discrepancy.

## **3.5 The killer mechanism: every decision creates an intelligence watch**

Imagine that a product manager approves a decision.

Userly automatically prepares a proposed **Intelligence Watch** containing:

| Watch element            | Example                                                           |
| ------------------------ | ----------------------------------------------------------------- |
| Decision                 | Develop a lightweight repository integration bridge               |
| Expected outcome         | Increased successful repository connections                       |
| Strategic rationale      | Reduce adoption friction without excessive engineering investment |
| Success criteria         | Defined improvement in connection completion                      |
| Leading indicators       | Fewer setup failures and reduced time to connect                  |
| Disconfirming indicators | Setup success improves but sustained usage remains unchanged      |
| Measurement window       | 30 days following release                                         |
| Dependencies             | Onboarding, permissions, integration reliability                  |
| Review conditions        | Material contradictory evidence or expired forecast               |
| Consequence of failure   | Reopen integration strategy and affected roadmap decisions        |

This watch remains active throughout design, development, deployment and subsequent usage.

If contradictory evidence emerges, Userly identifies the original decision, the supporting assumptions and every dependent artifact that may require reconsideration.

It produces a strategic intelligence briefing and proposed change set.

It does not silently rewrite the roadmap.

### **The product intelligence briefing**

USERLY / STRATEGIC INTELLIGENCE

Review required

## **Your integration strategy may be solving the wrong problem.**

Illustrative intelligence estimate · PIR-014

**Key judgment**

Improved connection completion without increased sustained usage suggests that onboarding friction alone may not explain low integration adoption.

Confidence in judgment

### **Moderate**

Strategic significance

### **High**

Affected decisions

# **3**

Dependent artifacts

# **8**

**What changed**

New behavioural evidence weakens the original adoption-friction hypothesis.

**Alternative explanation**

Users may prefer document exports because organisational access restrictions prevent sustained integration usage.

**Recommended next action**

Investigate permission-related barriers before committing further engineering resources.

**What would change this assessment**

Evidence of materially greater sustained usage among customers with unrestricted repository access.

PRD → Integration roadmap → Engineering requirements → Outcome measures

This is the moment where Userly stops being merely a research automation application and becomes a strategic intelligence capability.

## **3.6 Intelligence that learns whether it was right**

Most AI-generated recommendations disappear into conversation history.

Userly should retain consequential forecasts as versioned records with resolution criteria.

When outcomes become available, the Continuous Improvement capability can evaluate:

- Whether the forecast was accurate.
- Whether uncertainty was appropriately represented.
- Whether important evidence was overlooked.
- Whether competing explanations received appropriate attention.
- Whether the recommendation contributed to a measurable outcome.
- Whether the analytical methodology should be improved.

Forecasting research uses proper scoring rules such as the Brier score to evaluate probabilistic predictions. Userly could adopt similar evaluation methods for appropriately defined and resolved product forecasts.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://pmc.ncbi.nlm.nih.gov\&sz=32)

PubMed Central (PMC)



Over time, Userly could identify which analytical methods perform best for different kinds of product decisions.

This creates three separate learning loops.

**Product learning**

Improve our understanding of customers, features, opportunities and markets.

Evidence → Judgment → Revised knowledge

**Strategic learning**

Improve the quality of decisions and forecasts.

Decision → Outcome → Strategic adjustment

**Metacognitive learning**

Improve the way Userly collects, analyses and produces intelligence.

Forecast error → Evaluation → Governed methodological improvement

The third loop is particularly valuable because it improves the machinery responsible for improving the other two.

Any changes to production analytical methods still require evaluation, versioning and governed approval.

### **Assessment**

# **4.7 / 5.0**

Iteration 03

Strategic value

5.0

Analytical depth

4.9

Originality

5.0

Architectural fit

4.7

Implementation feasibility

3.9

**Strength:** Combines continuous intelligence, strategic foresight, decision accountability, engineering traceability and governed learning into a single product capability.

**Weakness:** Requires high-quality evidence, mature contracts and meaningful outcome instrumentation. False precision and speculative causal relationships could undermine trust.

**Verdict:** This is the strongest candidate for Userly's signature feature.

# **4. How PARALLAX fits the LangGraph architecture**

The encouraging part is that we do not need to abandon any of our architectural decisions.

This should be an extension of the integrated data model and existing research capabilities, not an additional autonomous orchestration system.

### **Continuous Product Intelligence :: System architecture**

Logical capabilities beneath the existing deterministic execution authority. Subgraphs are activated selectively, and model calls remain behind the intelligence port.

## **4.1 Data model extensions**

Start with interfaces, as established in our master prompt.

| Proposed entity           | Purpose                                                 |
| ------------------------- | ------------------------------------------------------- |
| `IntelligenceRequirement` | Prioritised strategic question                          |
| `CollectionRequirement`   | Specific evidence needed to resolve uncertainty         |
| `IntelligenceEstimate`    | Versioned analytical assessment                         |
| `KeyJudgment`             | Consequential conclusion with stated uncertainty        |
| `AlternativeHypothesis`   | Competing explanation                                   |
| `Indicator`               | Observable development relevant to a judgment           |
| `CourseOfAction`          | Potential strategic intervention                        |
| `StrategicScenario`       | Conditional representation of a possible future         |
| `Forecast`                | Testable prediction with resolution criteria            |
| `DecisionWatch`           | Continuing surveillance of a decision's validity        |
| `IntelligenceGap`         | Consequential deficiency in knowledge                   |
| `DecisionDebt`            | Unresolved exposure arising from questionable decisions |
| `ForecastResolution`      | Observed result and forecast evaluation                 |
| `AnalyticalEvaluation`    | Assessment of intelligence quality                      |

These are proposed logical entities. Existing equivalent entities must be reused or extended rather than duplicated.

Important relationships include:

\#chatgpt-mermaid-\_r_emo\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_emo\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_emo\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_emo\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_emo\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_emo\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_emo\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_emo\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_emo\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_emo\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_emo\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_emo\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_emo\_ p{margin:0;}#chatgpt-mermaid-\_r_emo\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_emo\_ .label text,#chatgpt-mermaid-\_r_emo\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .node rect,#chatgpt-mermaid-\_r_emo\_ .node circle,#chatgpt-mermaid-\_r_emo\_ .node ellipse,#chatgpt-mermaid-\_r_emo\_ .node polygon,#chatgpt-mermaid-\_r_emo\_ .node path{fill:rgb(19, 33, 54);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .rough-node .label text,#chatgpt-mermaid-\_r_emo\_ .node .label text,#chatgpt-mermaid-\_r_emo\_ .image-shape .label,#chatgpt-mermaid-\_r_emo\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_emo\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .rough-node .label,#chatgpt-mermaid-\_r_emo\_ .node .label,#chatgpt-mermaid-\_r_emo\_ .image-shape .label,#chatgpt-mermaid-\_r_emo\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_emo\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_emo\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_emo\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_emo\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_emo\_ .edgeLabel{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_emo\_ .edgeLabel p{background-color:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_emo\_ .edgeLabel rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_emo\_ .labelBkg{background-color:rgba(14, 14, 14, 0.5);}#chatgpt-mermaid-\_r_emo\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_emo\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_emo\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_emo\_ .icon-shape,#chatgpt-mermaid-\_r_emo\_ .image-shape{background-color:rgb(14, 14, 14);text-align:center;}#chatgpt-mermaid-\_r_emo\_ .icon-shape p,#chatgpt-mermaid-\_r_emo\_ .image-shape p{background-color:rgb(14, 14, 14);padding:2px;}#chatgpt-mermaid-\_r_emo\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_emo\_ .image-shape .label rect{opacity:0.5;background-color:rgb(14, 14, 14);fill:rgb(14, 14, 14);}#chatgpt-mermaid-\_r_emo\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_emo\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_emo\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_emo\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_emo\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_emo\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_emo\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_emo\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_emo\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_emo\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_emo\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_emo\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_emo\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_emo\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .node rect,#chatgpt-mermaid-\_r_emo\_ .node circle,#chatgpt-mermaid-\_r_emo\_ .node ellipse,#chatgpt-mermaid-\_r_emo\_ .node polygon,#chatgpt-mermaid-\_r_emo\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_emo\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_emo\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_emo\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_emo\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_emo\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Strategic objectiveIntelligence requirementCollection requirementEvidenceCompeting hypothesesIntelligence estimateAlternative courses of actionApproved decisionForecastIntelligence watchRequirements and artifactsEngineering deliveryMeasured outcomeForecast evaluationNew evidence orcontradictionMetacognitive evaluationGoverned improvementproposal

## **4.2 Deterministic versus intelligent processing**

| Capability                          | Deterministic                        | LLM-assisted                     |
| ----------------------------------- | ------------------------------------ | -------------------------------- |
| Signal ingestion                    | Yes                                  | No                               |
| Normalisation and data mapping      | Yes                                  | Optional                         |
| Statistical anomaly detection       | Yes                                  | No                               |
| Dependency traversal                | Yes                                  | No                               |
| Indicator monitoring                | Yes                                  | Optional interpretation          |
| Intelligence requirement generation | Policy validation                    | Yes                              |
| Hypothesis generation               | Contract validation                  | Yes                              |
| Evidence comparison                 | Structured evaluation                | Yes                              |
| Strategic scenario construction     | Constraint enforcement               | Yes                              |
| Forecasting                         | Statistical methods where applicable | Qualitative judgment             |
| Decision debt calculation           | Yes                                  | Optional impact interpretation   |
| Forecast resolution                 | Yes, where objectively measurable    | Optional adjudication assistance |
| Change propagation                  | Yes                                  | Optional revision proposals      |
| Governance and commitment           | Yes                                  | No                               |

The existing `SUPERVISOR.md` design remains relevant. The Supervisor can recommend analytical approaches, identify gaps and suggest research tasking when deterministic rules are insufficient.

The main graph authorises and executes.

The Supervisor does not become an unrestricted strategic decision-maker.

# **5. The Product Command Centre**

I would eventually replace the idea of a conventional Product Intelligence dashboard with a **Product Command Centre**.

The default interface should not present hundreds of metrics. It should communicate what matters.

## **Product Command Centre**

Illustrative workspace · Continuous Intelligence

Active intelligence requirements

# **12**

Decisions under review

# **4**

Unexplored opportunities

# **3**

Active decision watches

# **18**

### **Intelligence briefings**

**The current integration strategy needs reassessment**

New evidence weakens a key roadmap assumption.

**An underserved customer segment is emerging**

Independent research findings suggest an adjacent opportunity.

**Engineering priorities may be misaligned**

Two high-effort initiatives depend on weakly supported assumptions.

**Onboarding improvement forecast resolved**

Observed outcomes are available for strategic evaluation.

Intelligence priorities are derived from strategic relevance, evidence quality, uncertainty and decision exposure.

Each department receives the same underlying intelligence, contextualised for its responsibilities.

| Audience            | Intelligence presentation                                 |
| ------------------- | --------------------------------------------------------- |
| CEO                 | Strategic opportunities, threats and positioning          |
| Product manager     | Decision validity, roadmap implications and alternatives  |
| UX researcher       | Intelligence gaps and targeted research requirements      |
| Designer            | Behavioural evidence and changing user needs              |
| Engineering manager | Dependencies, resource exposure and changing priorities   |
| Developer           | Requirement rationale, provenance and acceptance criteria |
| Sales               | Emerging customer needs and market intelligence           |

One source of truth. Multiple perspectives. No competing realities created by disconnected departmental summaries.

# **6. Implementation priority**

I would introduce PARALLAX into the existing refactor plan without disrupting the critical path.

| Priority | Capability                               | Dependency                        |
| -------- | ---------------------------------------- | --------------------------------- |
| P0       | Integrated intelligence contracts        | Canonical data model              |
| P0       | Evidence and hypothesis relationships    | Shared data processing            |
| P0       | Versioned intelligence estimates         | Persistence and provenance        |
| P0       | Deterministic intelligence activation    | LangGraph backbone                |
| P1       | Competing hypothesis analysis            | Intelligence port                 |
| P1       | Priority intelligence requirements       | Research capabilities             |
| P1       | Intelligence watches                     | Domain events and outcome metrics |
| P1       | Decision debt                            | Dependency and staleness analysis |
| P2       | Collection management                    | Approved integrations             |
| P2       | Strategic consequence analysis           | Validated intelligence estimates  |
| P2       | Strategic Futures Graph                  | Decision and forecast contracts   |
| P3       | Forecast calibration                     | Sufficient resolved forecasts     |
| P3       | Metacognitive methodological improvement | Evaluation maturity               |

**Do not implement the entire vision in the first sprint.** Reserve the necessary domain contracts early, and build the capabilities progressively as the evidence and execution foundations mature.

### **The minimum viable killer feature**

I would initially ship just four closely integrated capabilities:

1. Living intelligence estimates.
2. Competing hypotheses.
3. Decision watches.
4. Evidence-triggered strategic reassessment.

Together, these establish the defining experience: Userly alerts a team when new evidence has undermined the reasoning behind something it has already decided to build.

That is achievable without implementing advanced forecasting or a complete strategic simulation environment.

# **7. Final comparison**

### **Evolution of the concept**

**PERCEPTION**

Understand reality

## **4.4/5**

**FORESIGHT**

Investigate reality

## **4.6/5**

**PARALLAX**

Anticipate and influence reality

## **4.7/5**

| Capability                       | Perception | Foresight | Parallax |
| -------------------------------- | ---------- | --------- | -------- |
| Evidence contextualisation       | ✓          | ✓         | ✓        |
| Competing hypotheses             | ✓          | ✓         | ✓        |
| Living intelligence estimates    | ✓          | ✓         | ✓        |
| Active intelligence requirements | —          | ✓         | ✓        |
| Directed research collection     | —          | ✓         | ✓        |
| Strategic early warning          | —          | ✓         | ✓        |
| Alternative futures              | —          | —         | ✓        |
| Strategic consequence analysis   | —          | —         | ✓        |
| Decision debt                    | —          | —         | ✓        |
| Decision watches                 | —          | —         | ✓        |
| Forecast evaluation              | —          | —         | ✓        |
| Metacognitive learning           | —          | —         | ✓        |

The ratings are equally weighted qualitative design assessments, not empirical product benchmarks.

# **8. The 7.0/5.0 creative ambition**

There is one final implication of PARALLAX that excites me more than the individual features.

An organisation possesses assets, people, processes, intellectual property and software. But it also possesses an evolving understanding of itself and its environment.

That understanding is rarely represented as a coherent system.

Userly could become the infrastructure through which an organisation develops **institutional self-awareness about its product**.

# **Intelligence memory**

Remember what we believed and why.

# **Intelligence perception**

Recognise when reality changes.

# **Intelligence reasoning**

Understand the significance of that change.

# **Intelligence imagination**

Explore alternative strategic futures.

# **Intelligence agency**

Recommend purposeful action.

# **Intelligence reflection**

Learn whether our understanding was correct.

This is not machine consciousness. It is a practical form of organisational metacognition, grounded in observable evidence, persistent knowledge and accountable decision-making.

The commercial moat would not be the LLM, the OSINT tools, LangGraph or even the individual algorithms.

It would be the accumulated, organisation-specific relationships between **evidence, beliefs, decisions, forecasts, implementation and realised outcomes**.

That knowledge becomes increasingly valuable to the customer without ever needing to sell their data.

## **Final recommendation**

# **Userly PARALLAX**

Continuous Strategic Product Intelligence

## **Know what changed.**

## **Understand why it matters.**

## **Anticipate what comes next.**

## **Learn whether you were right.**

I would incorporate this into Userly's master architecture as its long-term product intelligence doctrine, while preserving the existing refactor sequence.

The proposed metrics, entity names, strategic models and analytical capabilities are new design decisions. I have not verified their implementation against individual repository files or established that the combination is commercially unique. Forecasting, decision debt and consequence analysis will require empirical validation before their outputs can be treated as reliable intelligence.

The creative ambition is deliberately beyond 5/5. The engineering assessment remains grounded at 4.7/5.

**The killer feature is not discovering what the product team does not know. It is discovering when what the product team believes it knows is no longer true, and doing something useful about it.**
