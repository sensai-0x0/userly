# Phase 4: Contextual intelligence foundations (BE-M03–M06)

**Goal:** let the trace request grounded, validated explanations without fabricating activity.

## Deliverables

- M03 `src/workflow/impact-context.ts`: bounded context for a node, made of the node states, upstream and downstream steps, artifact headers and finding text from reviewed reports. It contains no participant data and no artifact payloads beyond reviewed findings. Size limits are enforced.
- M04 and M05 `server/impact-intelligence.ts`: `explain`, `challenge` and `next_step` tasks through the existing `GenerationProvider` boundary. The deterministic responder is the default. Output is checked against a Zod schema, marked `untrusted`, and every cited ID must resolve in the context, or the response fails with `INVALID_OUTPUT`.
- M06 run events: a typed `impact-1` event view over the research journal and documentation run records, at `GET /projects/:id/impact/events`. Cancellation and recovery reuse the stage executor. Push streaming is DEFER, because clients poll today.

## Acceptance

With no provider, responses say `source: deterministic`. Provider failures and invalid output are classified and never stored. Tests use fake providers only.

## Outcome

**Status:** done.

- **Modules:** `src/workflow/impact-context.ts` (M03), `src/workflow/impact-intelligence.ts` and `server/impact-intelligence.ts` (M04 and M05), `src/workflow/impact-events.ts` (M06), and the routes in `server/impact-http.ts`. Phase 3's inline route moved into this router unchanged.
- **Context:** holds step states, artifact headers, evidence IDs and reviewed finding text. It never holds evidence summaries, consent authorities, payloads or code paths. It is capped at 24,000 characters and records `truncated`.
- **Model replies:** a reply must parse, match the schema, and cite only context IDs. Suggested actions must be ones the focus step offers. Otherwise the reply fails with `INVALID_MODEL_OUTPUT`, `SCHEMA_VALIDATION_FAILED` or `UNGROUNDED_OUTPUT`. `UNGROUNDED_OUTPUT` is new and is not in the stage exception catalogue.
- **Provider:** the server passes the same `USERLY_MODEL_PROVIDER` provider the studio uses. No SDK was added.
- **Deferred:** push streaming. Run cancellation and recovery remain in the stage executor. Intelligence requests are short and synchronous, with a 30 s timeout, and run no background work.
- **Unverified:** live-model quality.
