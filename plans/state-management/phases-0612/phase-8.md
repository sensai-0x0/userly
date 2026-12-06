---
id: SM-P8
title: Evaluation and verification
stage: verification
wave: F
source_sections: [§15, §19, §20]
depends_on: [SM-P5, SM-P6, SM-P7]
status: complete
keywords: [eval-catalog, front-matter, regression, coverage, telemetry, model-efficiency, real-model-smoke]
evals: [EV-SM-01..EV-SM-23]
---

# Phase 8: Evaluation and verification

## Goal

Prove the whole system against EV-SM-01…23, measure how efficiently it uses models, and record the observed results honestly.

## Entry criteria

- Phases 5, 6 and 7 have met their exit criteria.

## Tasks

### 8.1 Eval contracts

- Add one discoverable contract per EV-SM ID to the existing catalogue in `.archive/active-plan/evals/`. Each contract has front matter with `id`, `keywords`, `depends_on`, `scope`, `status`, `acceptance` and `tests`.
- Reconcile the catalogue with the manifest and dependency graph.

### 8.2 Full eval run

- Run every EV-SM scenario with deterministic model fixtures.
- Do not weaken a test to make it pass. Fix the code, or record a blocker after three repair attempts on an unchanged failure.

### 8.3 Regression

- Run all existing node, Playwright and engine checks, plus the G00–G04 catalogue runner, and compare against the phase 0 baseline (EV-SM-23).

### 8.4 Coverage

- New modules reach at least 80% coverage, and the pure domain modules from phase 2 reach at least 90%.

### 8.5 Model efficiency (§15)

- Assert that none of the ten listed operations, such as opening a stage, calculating prerequisites or checking staleness, calls the provider. Use a counting fake provider.
- Record model calls, latency, retries and validation failures per run in privacy-preserving telemetry: counts and timings only, with no prompt or response text.

### 8.6 Security review

- Check project isolation (EV-SM-19), prompt injection through retrieved context (EV-SM-05), that no secrets appear in logs or errors, and request validation on every new endpoint.

### 8.7 Optional real-model smoke test

- Run this only if an authorised provider is already configured: one Ideation generation end to end.
- Record the result exactly as observed. If it didn't run, state that live-model integration is **unverified**.

## Deliverables

The eval contracts, an eval run report appended to `.archive/active-plan/harness/build-log.md`, coverage numbers, telemetry checks and the security review notes.

## Exit criteria

- EV-SM-01…23 pass, or each one that doesn't has a recorded blocker with its cause.
- There are no regressions against the baseline.
- Critical and high findings from the security review are resolved.
