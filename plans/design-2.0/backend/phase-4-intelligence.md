# Phase 4: Contextual intelligence foundations (BE-M03–M06)

**Goal:** let the trace request grounded, validated explanations without fabricating activity.

## Deliverables

- M03 `src/workflow/impact-context.ts`: bounded context for a node, made of the node states, upstream and downstream steps, artifact headers and finding text from reviewed reports. It contains no participant data and no artifact payloads beyond reviewed findings. Size limits are enforced.
- M04 and M05 `server/impact-intelligence.ts`: `explain`, `challenge` and `next_step` tasks through the existing `GenerationProvider` boundary. The deterministic responder is the default. Output is checked against a Zod schema, marked `untrusted`, and every cited ID must resolve in the context, or the response fails with `INVALID_OUTPUT`.
- M06 run events: a typed `impact-1` event view over the research journal and documentation run records, at `GET /projects/:id/impact/events`. Cancellation and recovery reuse the stage executor. Push streaming is DEFER, because clients poll today.

## Acceptance

With no provider, responses say `source: deterministic`. Provider failures and invalid output are classified and never stored. Tests use fake providers only.
