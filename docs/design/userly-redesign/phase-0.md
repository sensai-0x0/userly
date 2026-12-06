# Phase 0: Audit and baseline

## Objective
Establish a reliable understanding before changing the experience.

## Prerequisites
Existing application and redesign brief.

## Required experience and scope
Inventory routes, capabilities, user journeys, research states and existing components. Identify developer-facing content, duplicated navigation and dead ends. Capture screenshots and baseline task completion, accessibility and performance. Map every existing capability to its future destination.

## Deliverables
Approved capability map, baseline evidence, prioritised usability gaps and migration plan.

## Acceptance gate
No functionality is silently removed; unknowns and backend gaps are documented.

## Execution rules
- Inspect existing functionality before changing it; reuse coherent components and contracts.
- Keep the application functional throughout. Do not rewrite backend services for cosmetic reasons or fabricate unsupported capabilities.
- Work in a scoped branch; validate before integration. Preserve research governance, tenant isolation and evidence integrity.
- Record decisions, tests, screenshots where relevant, and blockers. Stop at the phase gate; do not silently proceed when it fails.

## Handoff
Summarise completed work, validation evidence, unresolved risks and readiness for the next phase.
