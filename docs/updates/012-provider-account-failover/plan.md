# Update Plan — 012: Automatic Account Failover on Provider Quota Exhaustion

## Update status

- **ID:** `012`
- **Status:** `completed`
- **Created:** `2026-12-15`
- **Last updated:** `2026-12-16`
- **Situation:** Local Phase B implementation complete and automatically verified; Desktop manual validation remains user-run and was not agent-observed.
- **Next action:** None for the local source scope. Optional: owner runs the Desktop validation cases from the delivery.
- **Dedicated session title:** `Atualização 012 - Troca automática de conta por cota - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related updates:** [006 — Phase-Aware Agent and Model Routing](../006-phase-aware-agent/plan.md) covers a different trigger and must not be treated as an account-routing mechanism.

## Problem

The owner asks Toolkit to switch automatically to the next account with available quota when the active account reaches its usage limit, independently for each provider. The limit is the account's usage allowance, not the model's context window. Multiple keys for one shared quota do not qualify as independent capacity.

The owner also wants to decide in Toolkit Settings whether same-provider account switching is authorized and what to do when no eligible account remains: use a predefined model on another provider or require a choice at that time.

**Objective:** Use the user's explicit routing policy to continue after confirmed quota exhaustion without silently choosing an account, provider, or model.

**V1 planning baseline in Toolkit Settings, per source provider:**

1. **Automatic account switching:** Off by default. When enabled and exhaustion is confirmed, choose the next explicitly authorized account in the configured order that has confirmed capacity for the same model.
2. **If no eligible account is available, or account switching is off:** Apply a separately configured fallback policy: use the predefined destination, ask which provider and model to use, or stop with a quota notice (default). A preset is an exact provider/model pair; it can intentionally refer to a different language model. Do not match model display names across providers.
3. **If the preset destination is unavailable:** Stop and ask the user to select a provider and model. Do not send a request to an unselected destination. When no interactive user is available, report that a choice is required and do not send a fallback request.
4. **Pause affected scheduled prompts when account switching is unavailable:** Separate per-provider Toolkit setting, off by default. When enabled, confirmed exhaustion and no authorized, eligible and supported account switch pause future runs of affected tasks before dispatch. This covers switching disabled, no eligible account, or no supported way to bind the alternate in the scheduled context. Show the reason in the scheduler. The proposed V1 pauses only affected tasks, does not cancel a prompt already sent, and requires manual resume without replaying missed runs.

Do not treat a generic `429`, a transient rate limit, unknown quota, or a context-window error as proof of exhaustion.

## Out of scope

Replay or automatic resubmission of the interrupted turn, credential-header injection, changes to global default models, automatic rerouting of subagents, cancellation of in-flight work, searching for arbitrary models/providers, rotating keys that share an exhausted quota, and direct writes to OpenCode authentication files. Opt-in integration-wide account activation for future requests and pre-dispatch scheduled-prompt preparation are in scope; a Desktop preset does not authorize sending a scheduled prompt to a different provider.

## 2. Procedure, conditions, and authorization

- **Implementation gate: Phase B local implementation complete; Desktop visual validation remains open.** On 2026-12-16 the owner instructed `aplique a atualização` and then `finalize tudo que falta`, authorizing the remaining local source implementation in one delivery. This does not authorize live provider calls, account connection, credential or configuration changes, installation, header injection, or replay.
- Implemented capabilities are `sameProviderAccountBinding: false` (account activation is integration-wide for future requests, not isolated), `automaticCrossProvider: true` (preset preparation/ask in the routed session), `manualSessionModelRecovery: true`, and `scheduledPauseAttribution: true` (fail-closed pre-dispatch guard). Runtime Desktop evidence for the isolated `012-01` checkpoint remains open.
- Scheduler resume is manual with no catch-up replay. A missed interval occurrence is skipped; an explicitly resumed past-due one-time task becomes due at resume time.
- Any feasibility experiment requires separate approval and must not modify the product. Confirm provider terms, account ownership, quota scope, billing and data boundaries, and a supported account-selection interface before enabling any provider.
- Rollback: disable account switching, cross-provider fallback and new quota-driven pauses for the source provider. Discard pending routing state without changing normal authentication or model selection. Do not resume paused tasks as an implicit side effect of disabling the preference.

## 3. Analysis and decisions

### Current state and affected contracts

Toolkit already reads account-level usage and exposes manual credential activation through its [provider usage server](../../../src/provider-usage/server.ts#L107) and [activation RPC](../../../src/provider-usage/server.ts#L204). That is a starting point, not evidence of automatic routing.

The [OpenCode V2 credentials contract](https://opencode.ai/docs/build/plugins/server#credentials) documents activation of a saved credential for an integration; it does not document request- or session-scoped account selection. The [retry policy](https://opencode.ai/docs/build/plugins/server#retry-policy) does not guarantee that a retry picks up a different credential. OpenAI (Codex OAuth) is a candidate for the first review because Toolkit already reads an exhaustion flag and quota windows for those accounts. Eligibility, effects on concurrent sessions, and behavior of subsequent requests are not verified.

The repository and installed Desktop target OpenCode `2.5.1`. In the pinned GUI declarations, `composer.setModel` can select an exact model for a subsequent prompt in the current session, but does not intercept the native send or automatically resubmit a turn. `session.switchModel` is also a separate action; `SessionPromptInput` does not expose a model override in this version. Do not treat the programmatic prompt path as an interception or routing contract.

### Dependencies and risks

| Risk or dependency | Required evidence or constraint |
|---|---|
| Stale quota, shared quota, or ambiguous rate-limit responses | Confirm quota scope and freshness per provider; do not switch on ambiguity. |
| Account switch changes the billing owner or sends context across account boundaries | Limit selection to accounts explicitly enrolled for that provider and workload. Use non-secret aliases in notices and logs. |
| Cross-provider fallback changes the cost, capability, or destination of conversation data | Require an explicit preset or interactive choice. Validate model and provider availability before sending context. Document what policy applies when an interactive chooser is unavailable. |
| One session's switch affects concurrent sessions | Opt-in activation applies only to future requests and is disclosed in Settings; in-flight work is never replayed. Isolated binding remains unavailable. |
| Retry duplicates model output or external effects | V1 never retries the exhausted turn. The next explicitly submitted message is the earliest eligible request. |
| No supported routing surface, or provider does not permit the workload pattern | Do not enable automatic switching; retain quota notification and manual account selection where supported. |
| Scheduler cannot reliably identify which provider/account a task will use | Do not infer the binding from the open composer, a display name, or a session default alone. Do not pause tasks on unknown attribution; report the unsupported scope. |

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Checkpoint |
|---|---|---|
| Provider and host feasibility | `012-01` | Verify the provider policy, quota signal, native composer routing, and scheduler attribution separately. Unproven capabilities remain unavailable. |
| Policy and Settings | `012-02`, `012-04`, `012-05` | Enforce the saved routing and scheduler policies, with visible reasons for a choice, stop, or pause. |
| Verification and documentation | `012-03` | Automated and Desktop evidence establishes approved behavior and records any host limitations. |

## Assumptions

| Decision | Chosen default | Rationale |
|---|---|---|
| First feasibility target | OpenAI/Codex OAuth as source | Existing per-account observations make it the smallest candidate, not an assertion of provider eligibility. |
| Scope and continuation | Interactive local Desktop composer routing; separate local scheduler pause | Do not replay the interrupted turn, reroute scheduled jobs, or apply routing to remote sessions or subagents. |
| Destination authorization | Exact provider/model pair or explicit one-time choice | Preserve the user's approval even when two model names look identical. Never follow a second fallback from the destination. |
| Unsupported behavior | Fail closed with a visible reason; retain manual options | Same-provider activation is integration-wide for future requests only and opt-in. Preset/ask preparation and scheduler attribution are separate capabilities. Header injection remains rejected. |
| Scheduler resume | Proposed manual resume; do not replay missed occurrences | Avoid unexpected dispatch, retries, or cost on quota reset. |

Resolved for Phase A: manual resume with no catch-up; header injection is rejected and would require a new owner decision plus isolated `012-01` evidence. Automatic capabilities not proven in Phase A remain unavailable.

## Criteria

**Acceptance Criteria**

1. When a source provider has no policy, the Toolkit shall display account switching as off and cross-provider fallback as stop.
2. When account A is confirmed exhausted, account switching is enabled, and authorized accounts B and C are independently eligible in that order, the Toolkit shall activate B for future requests, keeping the provider and model; isolated per-session binding remains unavailable.
3. When the only signal is a generic `429` or an unknown quota reading, the Toolkit shall make zero routing changes.
4. When no eligible account remains and an available preset is configured, the Toolkit shall use exactly that provider and model for the next eligible submission, if supported.
5. When the selected policy is Ask or the preset becomes unavailable, the Toolkit shall send zero fallback requests before one explicit selection, and cancellation shall send zero fallback requests.
6. When the selected policy is Stop, the Toolkit shall show a quota notice and send zero fallback requests.
7. When the host cannot isolate a routing action, the Toolkit shall not claim isolation, shall not change the global default model, and shall activate another credential only when the user opted in for future requests.
8. When a request has already failed or produced partial output, the Toolkit shall replay that turn zero times.
9. When a supported route is prepared, the Toolkit shall identify the destination and the quota reason in a local notice using non-secret display values.
10. When scheduled pause is enabled, a due task is reliably attributed to an exhausted account, and no authorized switch is available to that task, the scheduler shall persist a quota pause before sending zero prompts for that task.
11. When scheduled pause is disabled, task attribution is unknown, or a task uses an unaffected account, the scheduler shall make zero quota-driven status changes to that task.
12. When an affected task is paused, the scheduler shall not abort already dispatched work, and a later resume shall not replay missed occurrences.

## Shape

1. Existing Toolkit Desktop Settings reads and saves provider policy through the Toolkit settings boundary.
2. Existing provider usage adapters supply normalized quota observations to the new failover decision.
3. The new failover decision resolves an action before any alternate outbound request; a capability-gated host adapter applies it or reports why it cannot.

```mermaid
flowchart LR
    U[Existing Desktop composer] --> H[New host adapter]
    S[Existing Toolkit Settings] --> P[New provider policy]
    Q[Existing provider usage] --> D[New failover decision]
    P --> D
    H --> D
    D -->|supported route| H
    D -->|ask or stop| N[New local choice or notice]
    N -->|explicit choice only| H
    J[Existing scheduler] --> D
    D -->|scheduler pause decision| J
```

```mermaid
erDiagram
    SOURCE_PROVIDER ||--o| FAILOVER_POLICY : configures
    FAILOVER_POLICY ||--o| EXACT_DESTINATION : presets
    FAILOVER_POLICY ||--o{ AUTHORIZED_ACCOUNT_REFERENCE : orders
    SCHEDULED_TASK ||--o| QUOTA_PAUSE_REASON : records
```

New: provider policy, non-secret references and a local scheduler pause reason; no new persistence of credentials, prompts, or quota history.

### Changes underneath

| Boundary | Technical change |
|---|---|
| Provider usage | Reuse the account snapshot through an internal reader. Normalize observations to exhausted, available, or unknown for this policy without changing existing usage UI semantics. For the first candidate, cap observation age at the existing 15-second cache lifetime or reported reset, whichever comes first. If expired, allow one refresh before deciding; a failed refresh is unknown. Require a provider-specific exhaustion signal and independent, available quota; invalid, shared-quota, or expired-auth accounts do not qualify. Revalidate against the current session and policy before dispatch. |
| Decision engine | Use a deterministic server-side function that accepts source provider/model, active account reference, normalized observations, policy, destination availability, and host capability. Return no change, same-provider account, exact model destination, request user choice, or stop with a structured reason. The engine has no I/O and cannot send a prompt. |
| Execution and lifecycle | After quota refresh, apply at most one account activation per pass and at most one model preparation per exhaustion episode. Account activation uses the existing supported activate RPC for future requests; model preparation uses `composer.setModel` in the routed session after revalidating visit/provider/catalog. Discard transient choices on cancellation, session change, settings change, or plugin disposal. Never rewrite credential headers or replay a request. |
| Persistence | Use plugin-server `ctx.storage` for a versioned, provider-keyed policy. Read/write it through typed Toolkit RPC, following [provider usage RPC](../../../src/provider-usage/rpc.ts) and [registration](../../../src/provider-usage/server.ts#L228). Leave the composer's visual preferences in their existing GUI store. Store only opaque account references and exact catalog IDs. Validate schema and authorization on the server before dispatch; missing or deleted references are inactive, not silently replaced. No host auth/DB migration. |
| Settings and prompts | Extend the [provider usage Settings surface](../../../src/provider-usage/ui/settings.tsx) and locale catalog, following [DESIGN.md](../../../DESIGN.md). List chat models for the active location using the pinned `model.list` contract where host topology supports it; store `providerID` and OpenCode `ModelInfo.id`, not its display name or upstream `modelID`. Revalidate from the correct session host before selection; never use a local catalog as proof for a remote session. State the impact of sending conversation context to the configured destination; label unavailable and unsupported cases. A one-time selection does not change Settings or the host defaults. |
| Scheduled prompts | The existing [GUI main scheduler](../../../src/scheduled-prompts/main.ts#L155) owns task status and dispatch. Before cadence advancement or dispatch on due ticks and manual run-now, resolve the target session model provider and call `failoverPrepareScheduled` on that task endpoint's Toolkit RPC. The server may activate an eligible account for future dispatch or return a quota pause; any attribution/RPC/quota uncertainty fails closed to no pause and no activation. Keep transitions idempotent under a tick mutex. Use the existing paused state with a backward-compatible quota reason. A manual resume clears the quota pause and sets the next future interval without catch-up; a resumed past-due one-time task becomes due at resume time. |
| Removal | Preserve existing manual activation and quota display. Disable the affected feature on missing capability; unregister callbacks and clear in-memory decisions on unload. No credential switch needs undoing. |

## Surface

None - no new public HTTP endpoint. The Desktop Settings, contextual status and one-time chooser are local Toolkit surfaces. The internal GUI/server boundary carries validated policy inputs and non-secret result reasons; no credentials or conversation content flow through it.

## Landing

| Decision | Shape | Rejected alternative |
|---|---|---|
| Preference scope | Source provider → opt-in, ordered account references, `stop` / `ask` / exact `preset(providerID, modelID)`, separate scheduled-pause opt-in | Global automatic policy or display-name mapping |
| Routing scope | One explicit Desktop submission in the affected session; one alternative at most | Integration-wide account activation, global default changes, or automatic replay |
| Capability gate | Same-provider activation is future-only and integration-wide; model preparation uses routed-session `composer.setModel`; scheduler guard fails closed without attribution | Credential-header injection or assuming programmatic prompt APIs intercept native composer sends |

### Feasibility exit

`012-01` is a separately authorized isolated experiment with simulated quota/credentials and no product changes. Run against the pinned plugin/client contracts and an isolated Desktop host. Capture whether the native composer offers a supported pre-send boundary, whether a saved account or exact model can be bound there, and whether another session or an in-flight request is affected. Verify that an unavailable preset cannot dispatch before the chooser returns, and no new prompt is emitted on cancel.

Record a supported/unsupported result and evidence for each capability. If isolated account switching is unsupported but model routing is supported, offer only the latter under the approved policy. If native routing is unavailable, a reduced option is to show a user-invoked recovery action after confirmed exhaustion; if explicitly accepted as reduced scope, use `composer.setModel` for the current session and let the user send the next message separately. Treat a failed model selection as unavailable. Report the limitation and obtain a decision before implementing any reduced scope. Do not claim such an action intercepts Enter, blocks host-native sends, or provides automatic routing.

Separately validate whether the scheduled task's effective provider/account can be proven before dispatch and whether the GUI main scheduler can obtain the matching policy/quota decision without changing authentication. If attribution cannot be established for a host or task type, leave automatic pausing unavailable there. This does not require a working Desktop automatic switch.

## Sources

- Owner request and follow-up on Toolkit Settings, predefined alternatives, and manual choice. No screenshots or mockups were supplied.
- [Provider usage specification](../../../spec/SPEC-provider-usage.md), source and tests, and OpenCode V2 provider/credential contracts referenced above.

## 6. Completion boundary

Completion requires evidence for the approved provider, activation scope, continuation behavior, Settings choices and scheduler pause/resume, including unaffected tasks and no duplicate dispatch. Update setup and provider support documentation, including how to disable failover and resume a quota-paused schedule. Installation, publication, and live-account rollout are separate operations.
