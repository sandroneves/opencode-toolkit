# Update History — 012: Automatic Account Failover on Provider Quota Exhaustion

## 2026-12-15 — Initial registration

- **Status:** New → `pending`.
- **Phase / situation:** Conceptual proposal recorded; safe per-account routing and provider eligibility are unverified.
- **Completed since prior entry:** Reserved ID `012`, recorded the proposal and draft checklist, and verified the dedicated session title as `Atualização 012 - Troca automática de conta por cota - Pendente`.
- **Decisions / blockers:** The trigger is confirmed exhaustion of an account's usage quota; the requested switch stays within the same provider. The initial provider and whether V1 may retry the interrupted request are open. The proposed default is to apply the switch to the next request only.
- **Verification:** Product tests and live/provider-account verification not run; no code, credentials, or configuration changed.
- **Next action:** Confirm the first provider and V1 continuation behavior before completing the feasibility review.

## 2026-12-15 — Read-only feasibility checkpoint

- **Status:** `pending` → `pending`.
- **Completed since prior entry:** Reviewed the Toolkit quota and manual activation paths and the OpenCode V2 credential and retry contracts linked in the plan.
- **Decisions / blockers:** The documented activation changes the saved credential active for an integration, not an explicitly session-scoped binding. The owner must decide whether that broader scope is allowed if no narrower option is available.
- **Verification:** Source and documentation review only; activation, request routing, and retry behavior were not exercised.
- **Next action:** Confirm the first provider and V1 continuation behavior before completing the feasibility review.

## 2026-12-15 — Toolkit Settings and cross-provider fallback

- **Status:** `pending` → `pending`.
- **Phase / situation:** Configurable same-provider and cross-provider fallback recorded; routing and Desktop behavior are unverified.
- **Completed since prior entry:** Expanded the conceptual scope and draft checklist to capture opt-in account switching in Toolkit Settings, a predefined cross-provider model, and an explicit choice when a fallback cannot be applied.
- **Decisions / blockers:** Exact provider/model presets and the stop-with-notice policy are proposals. The first provider, activation scope, and continuation behavior remain open.
- **Verification:** Documentation only; no Settings implementation, account or configuration changes, or runtime checks.
- **Next action:** Confirm the first provider, activation scope, and whether a cross-provider route is an exact provider/model pair.

## 2026-12-15 — Conceptual and technical planning complete

- **Status:** `pending` → `pending`.
- **Phase / situation:** Conceptual and technical plans complete; native automatic routing and provider eligibility are unverified.
- **Completed since prior entry:** Recorded the scope, Settings behavior, data flow, affected contracts, criteria, exact verification commands, and capability-gated implementation path. The owner requested completion of the conceptual and technical plan, not implementation or execution of the experiment. The dedicated session title was verified again.
- **Decisions / blockers:** V1 planning baseline uses an exact destination pair, OpenAI/Codex OAuth as the first candidate, only the next explicit submission, and local session isolation. Review found the pinned Desktop GUI can select a model for subsequent requests but does not establish native automatic interception. Integration-wide credential activation is excluded. Record each feature independently at the feasibility checkpoint before offering it.
- **Verification:** Read-only source, installed version metadata, and pinned SDK declaration review. The plan validator (`python "$HOME/.config/opencode/skills/tlc-plan/scripts/validate_plan.py" docs/updates/012-provider-account-failover/plan.md --strict`) and `git diff --check` passed with exit 0. No runtime experiment, product tests, provider calls, or configuration changes were performed.
- **Next action:** Obtain authorization for the isolated feasibility checkpoint `012-01`.

## 2026-12-15 — Optional pause for scheduled prompts

- **Status:** `pending` → `pending`.
- **Phase / situation:** Plan includes an opt-in pause for affected scheduled prompts; routing and scheduler feasibility are unverified.
- **Completed since prior entry:** Added per-provider Settings opt-in, scheduler pre-dispatch guard, criteria for unaffected tasks and no cancellation of dispatched work, and checklist task `012-05`.
- **Decisions / blockers:** The proposed default is off; manual resume without replay is recommended but not confirmed. Scheduler provider/account attribution requires evidence independent of native Desktop routing.
- **Verification:** Documentation and read-only scheduler inspection only; no runtime experiments, scheduled runs, or configuration changes.
- **Next action:** Confirm the resume policy and obtain authorization for the isolated feasibility checkpoint `012-01`.

## 2026-12-16 — Phase A implementation authorized

- **Status:** `pending` → `in_progress`.
- **Phase / situation:** Phase A reduced slice authorized and in progress; automatic isolated routing remains unavailable pending `012-01`.
- **Completed since prior entry:** The owner instructed `aplique a atualização`. An architecture review rejected per-request credential-header injection for this build and limited implementation to persisted policy, a pure decision engine, explicit manual session-model recovery, and scheduler pause/resume plumbing without automatic attribution or dispatch.
- **Decisions / blockers:** Manual resume with no catch-up is adopted. Capabilities are `sameProviderAccountBinding: false`, `automaticCrossProvider: false`, `manualSessionModelRecovery: true`, and `scheduledPauseAttribution: false`. No live accounts, providers, installed copy, or host configuration are in scope.
- **Verification:** Architecture and pinned-SDK declaration review only; implementation and runtime evidence are pending.
- **Next action:** Implement and verify the Phase A policy, manual recovery, and scheduler pause/resume plumbing.

## 2026-12-16 — Phase A implementation and automated verification

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Phase A implemented and automatically verified; automatic isolated routing and Desktop visual validation remain open.
- **Completed since prior entry:** Persisted fail-closed per-provider policy via server storage/RPC with capability flags; added a pure quota/failover decision engine; added explicit user-confirmed session-model recovery for preset/ask flows; added scheduler quota-pause fields and manual resume without catch-up. Automatic same-provider binding, automatic cross-provider routing at send time, and automatic scheduler attribution remain unavailable.
- **Decisions / blockers:** Header credential injection and integration-wide automatic activation remain rejected for this build. `012-01` runtime/Desktop evidence is still required before enabling any false capability.
- **Verification:** `npm test` exit 0 (32 files, 391 passed, 1 skipped); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0. No Desktop visual, isolated runtime experiment, live provider, or live account validation was run.
- **Next action:** Run the isolated `012-01` feasibility/Desktop validation before enabling any automatic capability.

## 2026-12-16 — Phase B local implementation complete

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Phase B implemented locally and automatically verified; Desktop visual validation remains open.
- **Completed since prior entry:** Enabled opt-in account-switch and scheduled-pause Settings; added episode-guarded automatic account activation for future requests and routed-session preset/ask preparation; added server `failoverPrepareScheduled` plus a fail-closed scheduler guard on due ticks and run-now; updated capabilities to `automaticCrossProvider: true` and `scheduledPauseAttribution: true` while keeping `sameProviderAccountBinding: false`.
- **Decisions / blockers:** The owner instructed finishing all remaining local work in one delivery. Header injection and replay remain rejected. Desktop visual/manual validation is the only remaining execution evidence.
- **Verification:** `npm test` exit 0 (33 files, 421 passed, 1 skipped); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0. No Desktop visual or live provider/account validation was run by the agent.
- **Next action:** Owner runs the Desktop validation cases in the delivery, then Update 012 can close.

## 2026-12-16 — Local closeout

- **Status:** `in_progress` → `completed`.
- **Phase / situation:** Local Phase B implementation complete and automatically verified; Desktop manual validation remains user-run and was not agent-observed.
- **Completed since prior entry:** Reconciled the execution checklist against the final mocked automated evidence (implementation bullets ticked; the original per-session isolation bullet marked superseded/N/A). The native-composer two-session runtime item and manual Desktop cases remain unchecked as user-run validation, following the repository precedent for completed source scope with explicitly unverified Desktop rendering.
- **Decisions / blockers:** No remaining local source work. No commit, installation, publication, live-account, or Desktop visual validation was performed by the agent.
- **Verification:** `npm test` exit 0 (33 files, 421 passed, 1 skipped); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0.
- **Next action:** None for the local source scope. Optional: owner runs the Desktop validation cases from the delivery.

## 2026-12-16 — Corrective fix: destination Select row disappeared

- **Status:** `completed` → `completed`.
- **Phase / situation:** Post-completion corrective fix within the completed local source scope; Desktop observation remains user-run.
- **Completed since prior entry:** Root cause was component-local pending-preset state plus a render-time model-catalog load in Settings: opening/focusing the destination `Ui.Select` could remount the settings page, reset the pending preset, and hide the destination row. The pending state is now owned by the GUI setup across mounts, model loading moved out of render (setup/mount/preset choice) with per-client non-empty caching, and model options are deduped by exact provider/model pair.
- **Verification:** Focused Settings/UI tests and `npm run typecheck` passed in the UI lane; orchestrator reran `npm test` exit 0 (33 files, 424 passed, 1 skipped), `npm run typecheck` exit 0, `npm run build:gui` exit 0, and `git diff --check` exit 0. Desktop click behavior was not agent-observed.
- **Next action:** None for the local source scope. Optional: owner confirms in Desktop that the destination row stays visible while the Select is open.

## 2026-12-16 — Corrective fix: selector-safe model option values

- **Status:** `completed` → `completed`.
- **Phase / situation:** Post-completion corrective fix within the completed local source scope; Desktop observation remains user-run.
- **Completed since prior entry:** Owner screenshot showed the host throwing `SyntaxError: Failed to execute 'querySelector' ... '[data-key="['google",...]"]' is not a valid selector` when opening the destination model Select: option values were JSON arrays containing quotes/brackets. Option encoding is now percent-encoded `providerID|modelID` (selector-safe, legacy JSON still decodes), with a regression test using the reported google/deep-research model value.
- **Verification:** `npm test -- tests/provider-usage-settings.test.ts tests/provider-usage-ui-adoption.test.ts` exit 0 (27 passed); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0. Desktop click behavior was not agent-observed.
- **Next action:** None for the local source scope. Optional: owner confirms in Desktop that opening “Escolha um modelo…” no longer throws.

## 2026-12-16 — Corrective enhancement: Plus plan priority

- **Status:** `completed` → `completed`.
- **Phase / situation:** Post-completion enhancement within the completed local source scope.
- **Completed since prior entry:** Account-switch ordering now prioritizes Plus accounts before other paid plans and long before Free accounts, inside the same quota-availability group; remaining quota breaks ties within the same plan rank. The priority applies both when the order is captured in Settings and dynamically during decision/scheduled-prepare selection, including orders saved earlier. Exhausted or unknown-quota accounts remain ineligible regardless of plan.
- **Verification:** `npm test` exit 0 (33 files, 429 passed, 1 skipped); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0. Desktop behavior was not agent-observed.
- **Next action:** None for the local source scope. Optional: owner confirms with real Plus/Free accounts in Desktop.

## 2026-12-16 — Documentation corrective: main README and AGENTS rule

- **Status:** `completed` → `completed`.
- **Completed since prior entry:** Added the provider-quota/account-failover feature to the main `README.md` (features list and dedicated section, including Plus-first ordering, future-only integration-wide activation, preset/ask/stop fallback, and scheduled-prompt pause/manual resume). Made explicit in `AGENTS.md` that any user-visible feature creation/expansion must update `README.md` in the same delivery.
- **Verification:** Documentation only; `git diff --check` passed. No source behavior changed.
