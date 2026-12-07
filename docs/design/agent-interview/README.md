---
id: USERLY-AGENT-INTERVIEW
title: Conversational phase interview with backflow
branch: feat/2.0-agent-interview (from feat/2.0-backend at 4c0b091)
status: A1–A6 done (A6 scoped to the picker and capture map, with no live calls)
updated: 2026-12-08
---

# Conversational phase interview with backflow

When a project starts, the user talks to a research agent by typing or by voice. The agent interviews them about what they have settled on in each lifecycle phase (Ideation, Discovery, PoC, Usability, PMF and Deployment). Each phase has its own system prompt. As the user's answers come in, the phase document fills in live on a canvas beside the conversation. When a later phase changes what an earlier phase settled, the agent proposes an update to that phase. The earlier phase glows, and the first time it happens a small ↖ *updated* tag appears. At the end, the user connects integrations to bring in more context and, with approval, to write out.

The design goal is that **the process gets easier however much or little the user writes**. A user who writes nothing can still finish by choosing suggestions, and a user who writes a lot has many questions answered at once.

## Decisions (owner interview, 2026-12-07)

| Topic | Decision |
| --- | --- |
| Agent brain | Live Claude through `server/model-provider.ts` (approve `@anthropic-ai/sdk`). A deterministic scripted interviewer runs when no key is configured, so tests and offline use work. Every turn records which one ran. |
| Model | `claude-sonnet-5-5` by default, configurable with `USERLY_INTERVIEW_MODEL`. |
| Voice | Web Speech API on the device, with live partial transcripts. A server transcription endpoint covers browsers without it, such as Firefox. Typing is always available. |
| Layout | Conversation plus a living canvas. The interview is on the left, the phase document fills in on the right, and a phase rail across the top carries the indicators. |
| Persona | One voice throughout: a warm senior researcher who is curious and concise, reflects the user's words back, and gently challenges ("What would make you wrong about that?"). Each phase prompt changes the focus but not the voice. |
| Adaptivity | All four: smart suggestion chips with *Suggest for me*, brain-dump extraction into several sections, a per-phase confidence meter that ends the phase when it is good enough, and carry-forward assumptions from earlier phases. |
| Flow | Guided but free. The agent suggests the next phase, but any phase can be opened from the rail. Skipped sections carry the agent's stated assumptions, marked *Assumed*. |
| Backflow | The agent proposes and the user accepts. A later phase drafts a change to an earlier section as a new pending version. The user can accept it (as an appended version) or dismiss it (recorded). Nothing the user settled is rewritten silently. |
| Indicator | Glow, then the arrow once, then a calm dot. The first proposal for a phase shows a soft glow plus ↖ *updated*, which settles once seen. Later proposals show the glow only. Resolved proposals leave a quiet dot in the history. With reduced motion, a static ring and the text label replace the glow. |
| Canvas model | The existing stage sections in `src/workflow/stages/*.ts`. The interview writes stage context keys and section drafts, so the existing executor, staleness and propagation build on the same state. There is one source of truth. |
| Entry point | *New project* opens the interview full screen at Ideation. Afterwards it is a *Conversation* mode in the Studio next to the brief. |
| Persistence | The workflow server (SQLite) holds append-only versioned records. The browser is a cache. |
| Integrations | GitHub, Notion, Linear, and research tools (Typeform, Dovetail, Maze, Figma, Slack). Connecting reads context in. Every write out is a previewed draft that needs an explicit approval for each write. |

## Reconciliation with the codebase and Design 2.0

Before A1, the plan was checked against `plans/design-v2.0-update.md` (*extend before adding*, *LLM through the existing gateway*) and ADR 0004 (single ownership). The following changed:

| Plan item | Change | Why |
| --- | --- | --- |
| Separate section patches and versions | **Reuse** the existing versioned context items. Interview answers are `user_fact`, and *Suggest for me* answers are `generated_assumption`, which is the *Assumed* state. | Stage sections already declare their `contextKeys`, and staleness and propagation build on context. This keeps one source of truth. |
| Backflow detection by the model | **Server-side, deterministic.** Each key is owned by the first stage that documents it. A patch to a key owned by an earlier stage that already holds a different value becomes a proposal. | Later answers can never rewrite a settled earlier decision, whatever the model outputs. |
| Model-reported confidence | **Server-computed coverage.** Required keys count double, assumptions count half, and a phase is complete at 0.75 with every required key covered. | A model cannot claim progress. |
| Storage | **Extend** `StageStore` (`turns`, `proposals` in the same atomic `apply`) with additive migration 2. | The workflow server owns projects and documents (ADR 0004). |
| Claude client | A2 adds a Claude `Interviewer` in `server/` that follows the `api/src/providers/claude.ts` adapter (structured output, refusal and error mapping). | `api/` already depends on `@anthropic-ai/sdk`. Interview state belongs to the workflow server. |
| Integrations | A6 uses the `api/` provider registry (Notion exists). GitHub and Linear become new adapters there. | `api/` owns integration health and provider records (ADR 0004). |

## Architecture

```
Browser                                    Workflow server
─────────────────────────────────────      ──────────────────────────────────────
InterviewView                              POST /interview/:project/turns
 ├ PhaseRail  (glow / ↖ updated / dot)       └ interview-service
 ├ Conversation (chips, voice, typing)          ├ phase prompt (per stage)
 └ PhaseCanvas (stage sections live)            ├ provider: Claude | scripted
                                                ├ extract → section patches
interview-machine (pure reducer)               ├ confidence + next question
 ├ turns, pending patches, proposals            └ backflow detect → proposals
 └ indicator lifecycle                       interview-store (sqlite, append-only)
                                             POST /interview/:project/proposals/:id
useSpeech (Web Speech → server STT)          POST /transcribe (fallback STT)
                                             /integrations/* (read; write on approve)
```

### Contracts (`src/workflow/interview.ts`, zod, versioned)

- `InterviewTurn`: `{ id, projectId, phase, role: 'agent'|'user', text, inputMode: 'typed'|'voice'|'chip', provider: 'claude'|'scripted', createdAt }`
- `SectionPatch`: `{ phase, sectionId, value, status: 'settled'|'assumed', sourceTurnId }`. Applying a patch appends a section version and never overwrites one.
- `AgentReply`: `{ text, suggestions: string[≤4], patches: SectionPatch[], confidence: 0–1 per phase, phaseComplete: boolean, proposals: BackflowProposal[] }`. Model output is validated against this schema, and an invalid reply falls back to the scripted interviewer for that turn.
- `BackflowProposal`: `{ id, fromPhase, toPhase, sectionId, before, after, reason, sourceTurnId, status: 'pending'|'accepted'|'dismissed', seenAt? }`
- `IndicatorState` per phase is derived and not stored. It is `none`, `glow-first` (glow plus the arrow, because no earlier proposal for this phase has been seen), `glow`, or `resolved-dot`.

### Server

- `server/interview-prompts/` holds one system prompt per phase (persona, phase focus, the section list with guidance, the carry-forward context and the output schema). Prompts are versioned, and each turn records the prompt version.
- `server/interview-service.ts` handles a turn: it loads the state, builds the prompt, calls the provider, validates the reply, applies patches, records proposals and returns the reply.
- `server/interview-provider-claude.ts` uses `@anthropic-ai/sdk` with structured tool output and streams to the browser. It enforces timeouts and retries, and it never logs participant or source text.
- `server/interview-provider-scripted.ts` is deterministic. It works through each phase's sections in order, generates chips from the earlier phases, and runs keyword extraction for brain dumps.
- `server/interview-store.ts` adds SQLite tables for turns, section versions and proposals, all append-only.
- The server enforces rate limits, input size limits and an authenticated session on every route.

### Browser

- `src/interview/machine.ts` is a pure reducer for the optimistic state, streaming, pending patches and the indicator lifecycle, and it is unit-tested.
- `src/interview/InterviewView.tsx`, `PhaseRail.tsx`, `Conversation.tsx`, `PhaseCanvas.tsx`, `ProposalDiff.tsx` and `useSpeech.ts`: section fills animate in, and only a real change triggers motion.
- `src/interview/integrations/` holds the end-of-flow picker, a "what we will capture" mapping for each integration, connection status and an approval queue for writes.

## Phases (one commit each; tests first; STATE updated each time)

| Phase | Scope | Done when |
| --- | --- | --- |
| A1 Contracts and store ✅ | Interview zod contracts, the SQLite store and the HTTP routes with the scripted provider | Unit and integration tests cover append-only versions, proposal resolution and validation failures |
| A2 Agent and prompts ✅ | Six phase prompts, the Claude provider, the extraction, confidence and carry-forward logic, and fallback on invalid output | Tests run against the scripted provider and a mocked SDK, and the turn records the provider and prompt version |
| A3 Conversation and canvas ✅ | `InterviewView`, phase rail, chips, *Suggest for me*, live section fill, *New project* entry, and Studio *Conversation* mode | Playwright covers a typed-only flow and a chips-only flow to the end of Ideation, with no axe violations, at 390px and 1280px |
| A4 Voice ✅ | `useSpeech` with Web Speech, the server transcription fallback, partial transcripts, and a microphone permission state | Unit tests cover the state machine, and an end-to-end test uses mocked speech |
| A5 Backflow and indicators ✅ (built within A1 and A3; reduced motion added in A5) | Proposal detection in later phases, the diff to accept or dismiss, glow → arrow once → dot, and reduced motion | Reducer tests cover the indicator lifecycle, and an end-to-end test of a Usability answer that updates Ideation shows ↖ *updated* only the first time |
| A6 Integrations ✅ (picker and capture map only) | The picker and capture mapping, read connectors for GitHub, Notion and Linear, and an approval queue for writes (research tools stay at connect and capture) | Integration tests confirm that no write happens without an approval record |

## A2 notes

- Prompts (`server/interview-prompts.ts`, version `interview-1`) share one persona and one set of rules, and each phase has its own focus. Section titles, guidance and keys come from the stage registry. System prompts are byte-stable per phase and sent with `cache_control`. Per-turn state (known context with *assumed* marks, asked, skipped, missing, the last eight turns and the user message) is escaped and delimited as data.
- `server/interview-claude.ts` uses `beta.messages.parse` with `betaZodOutputFormat`. It uses `fallbacks: "default"` (`server-side-fallback-2026-07-01`) for refusals and adaptive thinking (the default). It does not retry beyond the SDK's single retry, because the scripted interviewer is the fallback. Typed `InterviewerError` codes are logged without content.
- **Streaming is deferred.** The reply is one structured object, so streaming tokens would show raw JSON. A3 shows an honest *thinking* state instead. Partial-JSON streaming of the `text` field is a later refinement.
- **Live verification is pending.** No credentials were available, so the Claude path is verified only against a fake SDK client.

## A3 notes

- Browser state lives in `src/research/interview.ts`, a pure, immutable reducer plus derivations covering the rail, current prompt, canvas sections, pending and unseen updates, the next phase and patch chips. The server view stays authoritative: a reply merges in at once and is followed by a reload.
- The canvas shows each key once, under the first document section that uses it. Audience belongs to both *Problem statement* and *Intended audience*, and appeared twice before this rule.
- Opening a phase marks its unseen updates as seen. The arrow stays on those cards for the rest of that visit and is not shown again.
- Sending is ignored while the agent is thinking, and the typed text stays in the box. Queueing answers is not supported.

## A4 notes

- Voice uses on-device first: the Web Speech API (including Safari's prefixed version), with partial words appearing live in the composer. When it is missing, `MediaRecorder` audio goes to `POST …/interview/transcribe`. That route is author-only, project-scoped and rate limited, and accepts WebM, Ogg, MP4, MP3 or WAV up to 10 MB. The cheap checks run before the body is read. The transcriber is Deepgram `nova-3` (REST, no SDK), chosen because the owner had no preference. It sits behind the `Transcriber` interface in `server/transcription.ts`.
- Transcribing records nothing. The words land in the composer for review and become a `voice` turn only when sent. A failed send returns them to the box.
- The listening state is a filled, ringed microphone button that holds still, plus a status line. Nothing loops, per the motion policy. Errors (blocked microphone, no speech, no device) are plain language and suggest typing instead.
- The microphone is hidden when neither path is available. The view's `transcription.available` field tells the browser whether the server can transcribe.
- **Unverified:** a real Deepgram call (no key configured; the adapter is tested against a fake fetch) and real microphones (browser tests use a deterministic fake recognizer).

## A6 notes (owner decision: picker and capture map, no live calls)

- *Connect tools* is the last stop on the phase rail (`#studio/interview/connect`). It is also offered when the last phase has what it needs. It lists GitHub, Linear, Notion, Figma, Typeform, Maze, Dovetail and Slack. For each tool it shows what connecting would bring in, what it could write (only as a draft you approve), and a draft preview built from what the interview has settled. Tools with what they need come first. Missing answers link to the phase that asks for them.
- Typeform, Maze and Dovetail touch participant data, so each says that consent, pseudonymous IDs, retention and withdrawal apply before anything is collected.
- No tool is connected and nothing is sent. Every card says *Not connected*, every draft says so, and the browser test asserts that no external request is made. `src/research/integrations.ts` is pure.
- Next, when authorised: read adapters for GitHub and Linear beside Notion in the `api/` provider registry (ADR 0004 places them there), connection status from `api/` integration health, and per-write approval records before any draft is sent.

## Review fixes and live check (2026-12-08)

An independent review of the branch found ten issues. All ten were confirmed and fixed with regression tests:

- **Long answers.** An answer over 4,000 characters returned a 500. Patch values are now trimmed to the context limit (`clampValue`), and the scripted reply uses `safeParse` with a typed error.
- **Slow replies.** A slow model reply showed as a failure, and a retry could record the answer twice. The browser now waits 40 s, past the server's whole 25 s interviewer budget (model client 12 s with one retry), and a retried send reuses its idempotency key.
- **Late speech.** Spoken words could refill the box after a send. Each voice session now has a generation: sending cancels it and late results are ignored. *Send* is disabled while transcribing.
- **Microphone left on.** Cancelling, or leaving the view, during the microphone permission prompt left the microphone on. It is now closed when permission arrives late.
- **Long projects.** Past 200 turns, earlier phases lost their transcript and skips. Turns now load per phase: 120 shown per phase, and 400 read to rebuild asked and skipped state.
- **Repeated changes.** Restating a pending change created a second, identical proposal. It no longer does.
- **The seen race.** A background *seen* update could block an immediate *Accept update*. A seen-only version change no longer conflicts with a decision.
- **Long model names.** A long model name could make stored turns unreadable. The provider name is truncated to fit.
- **External assistance.** Claude and Deepgram are now explicit opt-ins (`USERLY_INTERVIEW_PROVIDER`, `USERLY_TRANSCRIPTION_PROVIDER`), so a key present for another purpose never sends content out, in line with AGENTS.md and `develop`'s disabled-by-default LLM mode.
- **Immutability.** Two in-place updates (a Set and a counter) were replaced with new values.

**Live check.** With the key loaded from `.env` through dotenv, two real turns ran on `claude-sonnet-5-5`. Both replies validated, in about 3.6 s and 3.0 s. The opening turn asked for the problem with four tailored suggestions. A three-topic brain dump was split into Problem, Audience and Objectives, and the reply ended with a gentle challenge. A prompt-tuning note: the model sometimes re-asks a just-settled key to probe deeper. Deepgram remains unverified.

## Merged with `develop`; interview through the model gateway (2026-12-08)

The owner chose to merge `develop` and route the interviewer through its gateway, to put LangSmith tracing on one path.

- **Gateway, not SDK.** `server/interview-gateway.ts` replaces the direct-SDK `interview-claude.ts` and `interview-provider.ts`. An interview turn is a registered gateway task (`interview_turn`, owner `interview`, `balanced` profile) with JSON-schema output. Admission, the daily budget, usage accounting, Bifrost routing and trace export all apply. No vendor SDK is imported outside the registered adapters (the ADR 0006 guard test passes).
- **Data policy.** Only synthetic fixture projects are sent (`dataClass: synthetic`, matching the profiles' `synthetic_only` policy). A research-mode project stays on the scripted interviewer. An Anthropic gateway also needs `USERLY_INTERVIEW_TRANSFER_APPROVED=true`, a separate approval in the style of `USERLY_TRACE_EXPORT_APPROVED`, because `develop` records no external-transfer approval for free text. Mock and disabled modes use the scripted interviewer.
- **LangSmith.** Interview attempts are exported by the gateway's metadata-only exporter. The exporter was updated to the shape the LangSmith SDK sends:
  - each attempt is its own finished root run (`id`, `trace_id` and `dotted_order` from the attempt, `start_time` and `end_time`, and `error` when it failed);
  - each run is named `userly.<task kind>` and tagged with task kind, profile and transport.

  Before this, every attempt reused the gateway's task-wide trace ID as its run ID, so retries collided, and runs had no timing or error. Prompts, inputs, outputs and credentials are still never exported.
- **Merge.** `develop` at `77f1443` (82 commits) was merged. Ten conflicts were resolved by hand, none by taking one side wholesale. The interview tables remain `documents` migration 2, because `develop` has only one, and the restore rehearsal now expects `documents: 2`.
- **Live check through the gateway.** With `LLM_MODE=anthropic`, a scratch profile config and the transfer approval, two turns ran on `claude-sonnet-5-5` and both validated. In PMF, "actually our first market is design agencies" came back as an Alternatives fact plus a Market patch with a reason, and the reply said it would flag the change for the earlier phase. LangSmith export was not exercised live, because no `LANGSMITH_API_KEY` is configured.

## Risks and open items

- **Dependency approval.** This plan approves `@anthropic-ai/sdk`, and `plans/STATE.md` will record that approval.
- **Transcription provider.** Deepgram is the fallback (owner: no preference). Audio is held in memory only. Its data-processing terms should be reviewed before real participant audio is ever sent. This interview records only the team's own words.
- **Participant data.** The interview captures the *team's* intent, not participant data. Integrations that bring in research responses must apply the consent, pseudonymous ID and retention controls before the content reaches a prompt.
- **Backflow quality.** Detection is precise but may miss changes. It proposes an update only when a later answer contradicts or refines a settled section, and it cites the turn that caused it.
