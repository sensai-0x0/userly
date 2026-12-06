---
project: sentinel-cyber
artifact: research-brief
version: 1
author: research-author
derived_from: [context.json, evidence.json]
---

# Research brief: Sentinel incident review

## Decision
- Choose which incident-review experience to design first for analysts consuming Sentinel incidents [E4].

## Research questions
- How do analysts decide whether a published incident is trustworthy?
- What explanation do analysts need before acting on an LLM-assisted analysis note?

## Audience
- Security analysts who review High and Critical incidents published to OpenCTI [E1].

## Method
- Discovery interviews with analysts, followed by walkthroughs of synthetic incidents.
- Synthetic incidents only; no production telemetry.

## Evidence
- Sentinel publishes only High and Critical incidents to OpenCTI as STIX bundles [E1].
- Analysis combines deterministic steps with LLM agents whose notes are raise-only [E1, E3].
- The product values correctness and evidence over speed, which shapes what "trust" must mean [E2].
- The product owner's goal is analyst trust in published incidents [E4].

## Assumptions
- Analysts work mainly inside OpenCTI, not a Sentinel-specific interface [E5].

## Risks and ethics
- Interview material must not contain real hostnames, IPs or indicators.
- Participants must consent to recording; recordings stay in the project's research folder.

## Open questions
- Who are the first analyst participants, and how will they be recruited?
- Does any analyst team already use OpenCTI with LLM-generated notes?
