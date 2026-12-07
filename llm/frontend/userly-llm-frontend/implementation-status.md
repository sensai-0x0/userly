# Frontend implementation and verification

7 December 2026. The frontend worktree starts from Userly's unified redesign at `f4519a9`. The backend branch `codex/llm-05` was at `64cc7f9` with BE-04 completed when checked. The backend worktree had a BE-05 gateway implementation under test. BE-07 orchestration, BE-08 operational transport and BE-12 handover were pending. This slice imports only the published `b46b65f` event/HTTP contract and deterministic event examples. [Contract ownership](../../../docs/CONTRACTS.md#studio-intelligence-transport)

## Ownership and release boundaries

| Owner | Files and responsibilities |
| --- | --- |
| Workflow and research engine | `src/workflow/`, `packages/research-engine/`, `server/`. The four execution states, document validation, gate checks, evidence eligibility, scoped authorization and persistence stay in their existing owners. |
| Studio presentation | `src/components/workspace/`, `src/styles/studio.css`. Keep the existing routes, design tokens, lifecycle and contextual inspector. Local drafts, receipts and preview text stay separate from persisted execution and research records. |
| Transports | `src/research/`. Revision and request-key handling, run-scoped SSE replay, capability gating and safe reconnect. |
| Fixture and evaluation | `tests/browser/support/`, `tests/browser/llm-*.spec.ts`, `tests/llm-events.test.ts`. Fixtures execute independently in memory behind explicit credentials. The normal service keeps its deterministic documentation path. |

## Phase ledger

| Phase | Result and observed behavior | Open acceptance work |
| --- | --- | --- |
| FE-00 | Ownership, routes, lifecycle, design and backend dependencies mapped. Baseline Chrome passed 30 cases including the opt-in audit. 32 desktop and phone route captures had no axe violations or horizontal overflow. Connected baseline reproduced cross-stage documents and an author-facing approval action. | Programme-level review sign-off. |
| FE-01 | BE-02 wire schemas and 28 fixture frames validated. Loopback tests use the same shared schemas. Scoped, explicitly synthetic fixture service covers success, latency, reconnect, failure, cancellation and review. | Each future BE-08 handover must recheck HTTP/media/error semantics and confirm production OpenAPI. |
| FE-02 | Server snapshots own stage state. Component identities isolate authenticated project connections, stage resources and run previews. Sequence and reply checks prevent cross-run display. Verified reload, switching and overlapping synthetic runs. | Production tenant-session contract and durable conversation data. |
| FE-03 | Preserved stage links, navigation, visual tokens and responsive workbench. Contextual run activity appears during a capable run; artifacts, prerequisites and inspector remain stage-specific. | Live collaborator interactions require backend handover. |
| FE-04 | Structured clarification supports keyboard input and in-memory preservation through stage navigation. Multiline steering appears only for supported, authorized runs. Stream text is rendered as text and document Markdown is sanitized. | Attachment validation and references, durable conversation history, edit/follow-up and cross-reload draft storage need backend and privacy contracts. |
| FE-05 | Tested real HTTP SSE with durable-cursor replay, chunked decoding, version checks, deduplication, provisional preview clearing, bounded rendering and terminal snapshot reconciliation. | Live BE-08 replay, expiry, heartbeat and usage timings. |
| FE-06 | Verified section edits, reload persistence, historical comparison, concurrent edit recovery, safe Markdown, export through existing API, and author/reviewer separation. | Formal review sign-off. |
| FE-07 | Inspector resolves exact pinned input document revisions and distinguishes facts, assumptions, missing references and invalidation. Existing Knowledge outline and Product impact trace preserve their accessible routes and unsupported outcomes. | Canonical evidence resolver for stage evidence references and durable approved finding-to-outcome links. |
| FE-08 | Tested cancellation, failed provider retry, queue receipts, checkpoint/revision display and project isolation with synthetic runs. Retried requests keep idempotency keys for unchanged input after ambiguous responses. | BE-08 server delivery acknowledgements and live cancellation/rate-limit/session-expiry evaluation. |
| FE-09 | Workflow Settings reads scoped mode, capability flags and usage where published. UI hides unsupported actions and leaves secrets on the server. | Profiles, permissions for administrative diagnostics and budget settings, and live usage. |
| FE-10 | Existing responsive tokens and reduced-motion behavior reused. Chrome exercised keyboard editing, keyboard queue, exact source disclosure, phone-width overflow and axe checks. The preview batches display updates at 100 ms and bounds the accumulated text. | Formal WCAG 2.2 AA audit and production stream performance measurements. |
| FE-11 | Blocked on BE-12 and explicit permission for live integration. | Live scoped transport, authorization, version parity, fault handling and controlled budget evaluation. |
| FE-12 | Local regression tests and before/after captures available. No release approval. | FE-11, full production evaluation, rollback rehearsal and release authorization. |

## Executed verification

- Node 24.7 root suite passed 110 tests. Build and typecheck passed. Chrome Playwright passed 37 tests with the opt-in audit capture skipped in the final run. The separate baseline included that audit case. All 10 archived WORKSPACE journeys passed in the final browser run.
- Archive checks verified 289 manifest entries, 888 dependency links, 55 evaluation contracts and 14 runner tests.
- An authenticated Anthropic model lookup succeeded with HTTP 200. The existing backend gateway issued the structured streaming smoke against Claude Haiku 4.5. Anthropic returned HTTP 400 with a billing or API-credit rejection. The diagnostic was restricted to synthetic content, a US$0.005 reservation ceiling per attempt and no automatic retries. The provider gate and Studio live integration remain open.
- A fixture retry test found that the retry route returns the canonical run response. The client now validates that response with the existing run schema. The Playwright regression passed after the change.

- After API credits became available, the same live Claude Haiku 4.5 gateway smoke passed. It returned validated structured output, four streamed deltas, 192 input tokens and 12 output tokens. The gateway calculated US$0.000252 at the configured rates. The run exercised the gateway directly. Live Studio transport and BE-12 handover remain pending.

## Local operation and rollout

The standard local build uses the existing documentation service. The synthetic run features are available through the opt-in development setup in the [root README](../../../README.md#research-studio). Disable the fixture flag and stop the loopback fixture API to return to normal Vite development. Production defaults to the established documentation view. Leave `VITE_USERLY_LLM_LIVE` unset until FE-11 is authorized and verified. Disabling that flag and rebuilding disables the live intelligence view while keeping existing stage and document routes.
