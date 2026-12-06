---
id: PR-ADR-001
date: "2026-12-05"
status: recommended-poc-baseline
project: product-researcher
---

# ADR-001 | Prove the evidence handoff before building the workspace

## Decision
Make **one credible UX finding → one human decision → one approved, testable engineering issue** the first proof. Keep the issue in the system Engineering already uses. Keep readable evidence at its source. Product Researcher owns the link, review gates and retry behaviour, not a replacement tracker. The local proof in this package simulates the destination; it does not select or connect a production tool.

## Why this is the wedge
The important latency is not how fast an agent can write a ticket. It is the time a team spends re-reading notes, rebuilding context, clarifying the target and discovering whether anything improved. A graph and a dashboard can make that work visible but do not remove it. A traceable handoff that people can actually approve, retry and retest is the smallest unit that could remove it.

The useful contract spans five boundaries: finding with a versioned source → decision about priority → engineering scope and acceptance → one destination issue → a retest against the original question. If the first useful record is a draft that cannot answer “why this change?” or “what will we retest?”, it does not count as a successful handoff.

## Authority
- The researcher or designated evidence reviewer owns the observation and source version. A claim about impact remains a hypothesis until measured.
- Product accepts, defers or rejects the problem and priority. Engineering accepts or changes component, bounded action and acceptance criteria. The agent can draft, never grant approval.
- The orchestrator owns the handoff state and deduplication. The tracker owns issue execution. Vision Atlas remains a read-only projection of the chain, not a permission boundary or a decision registry.
- Strong safety gates cannot be traded for speed: unsupported evidence, wrong audience or target, and missing approvals stop the write.

## Scope
Use the fictional “Your App” checkout and a local mock tracker. No real customer evidence, connected write, contacting reviewers, dashboard, generic graph platform, auto-synced backlog, or customer pilot. Use the [Sensai UIUX specification](https://chatgpt.com/c/6b12207a-3310-83ec-8fb6-73ed0c5ee598?messageId=e6c5013a-3e23-406e-8daf-b36747360494) for the broader contract, discovery and evidence-governance design. This packet is a narrow implementation overlay, not a replacement for its roadmap or a claim that the plugin exists.

## Not chosen
Dashboard first: shows activity without proving a clean decision. Direct agent-to-tracker write: creates avoidable trust and duplication risk. Generic multi-tool routing: adds surface area without making the first handoff reliable.

## Exit decision
Proceed to a human dry run only when the synthetic gate tests pass. Consider a test-project connector only after the dry run shows lower handoff effort without weakening evidence or approval. Stop or simplify if the automated handoff increases correction work. This ADR is an implementation recommendation; it does not grant permission to use live trackers.
