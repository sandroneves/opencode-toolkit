# Update Plan — 006: Phase-Aware Agent and Model Routing

## Update status

- **ID:** `006`
- **Status:** `pending`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** Expanded V1 scope recorded; implementation has not started.
- **Next action:** Confirm the remaining profile and transition decisions before the runtime spike.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related spec:** [Toolkit runtime](../../../spec/SPEC-toolkit-runtime.md)

## 1. Request, proposal, and scope

The user wants to keep talking to one assistant as an idea moves from planning to implementation, without having to select the model or reasoning level manually each time. The assistant should recognize the phase and apply its assigned model and reasoning variant.

**V1 direction:** One opt-in OpenCode session keeps the conversation by default. The assistant recognizes a likely transition and proposes it when appropriate. An explicit user instruction to implement, or a confirmation of the current proposal, authorizes the transition for that scope only. The Toolkit applies the configured implementation profile before beginning implementation work. The user can correct the phase or disable routing without losing the chat.

**Included:** Planning, implementation, and optional review in the same chat; resumption of a named initiative in another session; a dedicated classifier available on demand; and visibility of the active phase, pending transition, and effective model/variant.

### V1 additions and delivery order

| Capability | Scope and condition |
|---|---|
| Review and validation phase | Offer a third profile after implementation. Review is optional in the user's workflow and must not block the main planning-to-implementation path. Start read-only: inspect the diff and existing test evidence without modifying project files; findings do not authorize fixes. |
| Cross-session initiative continuity | Let the user select a named initiative and explicitly attach an approved plan or summary to another session. Preview the material first. Do not copy whole transcripts, automatically attach context, or inherit implementation authorization. Resume in planning with fresh authorization required for implementation. |
| Dedicated phase classifier | Deliver a dedicated classifier in V1 as an opt-in aid for ambiguous input, not an automatic call on every message. Compare against the baseline on synthetic cases before enabling it by default. Record missed transitions, unsafe proposals, latency, and cost. Use only necessary context with separate consent for a different provider. A classifier may propose a phase or abstain; it cannot authorize execution. |

Validate the core routing path first, then add the three capabilities. Review is optional to use, but all three capabilities are required for V1 completion.

## 2. Procedure, conditions, and authorization

This request authorizes feasibility analysis and local planning records only. Source changes and a runtime spike await approval to proceed. Live provider calls, installed configuration changes, user-data operations, and publication are not covered. The plan can advance independently of other updates; check shared server/GUI entrypoints for overlap before implementation.

## 3. Analysis and decisions

- **Feasible in principle:** OpenCode V2 documents [Plan/Build agents](https://opencode.ai/docs/agents/), [commands](https://opencode.ai/docs/commands/), [model variants](https://opencode.ai/docs/models/#variants), and [session model switching](https://opencode.ai/docs/build/plugins/server/#sessions). The Toolkit pins `@opencode/plugin` and `@opencode/client` at `2.5.1` (`package.json`). The installed declarations expose `switchModel` and a prompt hook. Changing the primary agent alone does not change the session's selected model.
- **Candidate path:** Detect likely transitions in the conversation and apply a confirmed change through the session API. Native commands with fixed model/variant profiles are a lower-risk fallback, but commands alone would not detect the phase. `experimental.model.resolve` is an experimental alternative for request-level routing within one provider; do not rely on it for cross-provider routing.
- **Main uncertainty:** Prove when a model/variant switch takes effect on the target host, including an active session or queued prompt. If automatic routing cannot reliably affect the first implementation request, use a confirmed switch before dispatch or an explicit command. Do not claim the current turn was rerouted unless verified.
- **Provider and variant policy:** Validate the selected provider/model/variant against the available catalog. Do not substitute a provider or variant silently. Before a cross-provider transition sends any context, identify the destination and obtain separate explicit consent; authorization to edit is not consent to disclose context. Refusal leaves the current phase unchanged.
- **Open decisions:** Before the runtime spike, confirm profile IDs and variants, whether cross-provider routing is required, and how long a manual model override lasts. Before building the V1 additions, confirm initiative storage and retention, review evidence sources, and the classifier's evaluation thresholds. The spike determines whether confirmed natural-language routing is reliable or needs the explicit-command fallback.

### V1 behavior and acceptance criteria

| Situation | Expected behavior |
|---|---|
| User asks “How would you implement X?”, quotes an instruction, or replies “yes” without a clear pending proposal. | Stay in planning. Ask when intent is ambiguous. Files, tool results and scheduled prompts cannot authorize implementation. Enforce the planning write restriction through host permissions; verify the supported write paths rather than relying on the model prompt. |
| User says “Implement X” or confirms the pending proposal for X. | Authorize X only. Reject stale confirmations after the proposal changes. Repeated confirmation must not start the same work twice. |
| A transition is authorized and the profile can be applied. | Preserve the chat. Apply and verify the implementation profile before dispatching work. Show the pending transition separately from the active phase and report the effective profile only when verified. Never present an in-flight turn as rerouted. |
| The transition is cancelled, the profile is unavailable, a switch fails, or provider consent is denied. | Do not start implementation under the old profile or a substitute. Keep or restore planning only after verifying the actual session state; if it cannot be verified, block implementation and report the mismatch. Make the next action clear. |
| The user reopens the session, manually changes the model, returns to planning, or disables routing. | Restore minimal phase/profile metadata for the same session, reconcile it with the actual selection, and make mismatches visible; do not silently overwrite a manual selection. Returning to planning reinstates the planning restrictions before further work. Opt-out stops automatic routing without deleting the chat. Other sessions, including forks and child sessions, do not inherit opt-in or implementation authorization by default. |
| The user plans, authorizes implementation, and continues in the same chat. | Preserve relevant context and use the verified implementation profile without requiring a new chat or a manual model-picker action. If the host needs an explicit transition command, document it as a fallback, not as proof that natural-language routing works. |
| The user requests review after implementation or skips it. | When requested, verify the review profile and enforce read-only access before examining the diff and existing test results. Report findings and distinguish missing evidence from passing tests. Do not apply fixes without new authorization. When skipped, complete the core workflow normally. |
| The user selects a named initiative in another session. | Preview and attach only the approved context after explicit confirmation. Resume in planning; leave the original chat unchanged. A missing summary, declined transfer, or unapproved destination provider does not attach or send context. |
| The classifier is enabled and intent is ambiguous. | Request at most one classification per eligible turn. Accept only a proposal or abstention. On timeout, unavailable model, invalid result, refusal, or low confidence, stay in the current phase and ask. When disabled, make no classifier calls. Neither result can authorize edits or provider sharing. |

## 4. Phases and acceptance criteria

| Phase | Task | Checkpoint |
|---|---|---|
| Product decisions | `006-01` | Owner confirms continuity scope, transition policy, and profile requirements. |
| Runtime spike | `006-02` | A disposable session with a mock provider proves the effective model/variant on the first implementation request, ordering in busy/queued sessions, and how planning permissions are enforced. |
| Core implementation | `006-03` | Core V1 acceptance rows pass: same-chat journey, fail-closed routing, correction, and session isolation. |
| V1 additions | `006-04`, `006-05`, `006-06` | Optional read-only review, controlled cross-session resumption, and the opt-in classifier each pass their acceptance rows. |
| Integrated verification | `006-07` | The core and additions work together; runtime and regression evidence is recorded. |

## 5. Technical plan

Keep phase policy separate from the OpenCode adapter. Evaluate a server feature composed through `src/index.ts`, with phase and authorization state keyed to the opt-in session. Keep approved initiative context separate from session authorization. Use native session history for same-chat continuity. Add a Desktop indicator only if the native display cannot communicate phase and effective profile. The spike, not the current documentation, decides the routing integration.

## 6. Completion boundary

V1 completes only when the core flow and all three additions meet the acceptance matrix. Users can finish implementation without requesting review or enabling the classifier. Record focused tests, regression checks, target-host evidence, documentation, and rollback behavior. Installation and rollout remain separate.
