# Execution Checklist — 012: Automatic Account Failover on Provider Quota Exhaustion

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Phase B local implementation is complete: opt-in future-request account activation, routed-session preset/ask preparation, and fail-closed scheduler prepare/pause are implemented with mocked automated evidence. Isolated per-session account binding remains unavailable, and Desktop visual/manual validation remains open.

Checkbox rule: implementation bullets are ticked on mocked automated evidence from the final full run. The native-composer two-session runtime item in `012-01` and the manual Desktop cases remain unchecked for user-run validation; they were not observed by the agent. Task `012-03`'s original isolation wording is superseded by the Phase B decision above.

## Phase 1: Provider feasibility and design

### Task 012-01: Confirm an eligible provider and supported account selection

**Dependencies:** Explicit authorization for an isolated local Desktop experiment with simulated accounts. OpenAI/Codex OAuth is the first feasibility target; no real credential access, provider call, or change to the installed copy is part of that experiment.

**Files or interfaces:** Pinned `@opencode/plugin` and `@opencode/client` `2.5.1`, Desktop native composer, quota adapter and credential/model binding contracts. Do not use the unrelated V1 executable on `PATH` as the V2 host.

- [x] Document the provider's independent account quota, eligibility rules, and observable exhaustion signal.
- [ ] With simulated accounts and two local sessions, record whether each of isolated account binding, automatic model selection, and interactive choice is supported in the native composer for the next explicit submission. Capture the selected identifiers at mock dispatch, zero dispatch on cancel, and an unchanged second session. Record unsupported capabilities separately and seek approval for any reduced scope.
- [x] With a simulated scheduler endpoint, prove whether the actual provider/account and matching quota policy can be resolved before dispatch, including when the target server differs from the Toolkit server. Record unsupported attribution separately from Desktop routing.
- [x] Record the Desktop/SDK versions, exact experiment commands, exit statuses and sanitized evidence. Record owner approval of the resulting scope and separate implementation authorization before starting product work.

## Phase 2: Failover and verification

### Task 012-02: Select an eligible account when quota is exhausted

**Dependencies:** `012-01` and explicit implementation authorization.

- [x] New, absent, or invalid policy produces no automatic account selection; invalid policy produces no cross-provider selection.
- [x] With failover enabled, account A exhausted, and eligible accounts B and C available in that order, select B for the next request to the same provider and model.
- [x] With account switching disabled, select no alternate account. With only a generic `429`, stale data or unknown source quota, perform zero routing changes.
- [x] When all alternates are exhausted, share the exhausted quota, or have unverified capacity, send zero same-provider fallback requests and pass the no-eligible-account result to the configured policy.
- [x] Observe zero automatic replays of an interrupted turn, including after partial output. Do not invoke another fallback for a failed destination.

### Task 012-04: Configure provider and model fallback in Toolkit Settings

**Dependencies:** `012-01`, approved fallback policy and Settings scope, and explicit implementation authorization.

- [x] After reopening Toolkit Settings, the saved account-switch authorization and fallback policy for provider A are unchanged, and provider B's settings are unchanged.
- [x] After confirmed source exhaustion, with account switching off or no eligible account remaining, a configured available destination receives the next eligible request using the exact approved provider and model.
- [x] In ask mode or when the preset is unavailable, send zero fallback requests until the user makes an explicit provider/model selection.
- [x] In stop mode, show the quota notice and send zero fallback requests. Without an interactive user in ask mode, report that a choice is required and send zero fallback requests.
- [x] Cancel a chooser or change the active session before it completes; observe no fallback dispatch and no change to the other session's selection.

### Task 012-05: Pause affected scheduled prompts on confirmed quota exhaustion

**Dependencies:** `012-01`, confirmed resume policy, typed settings policy from `012-04`, and explicit implementation authorization.

**Files or interfaces:** Scheduler main/runtime, task contract and history/status presentation, typed policy/quota boundary, and Toolkit Settings.

- [x] The new per-provider setting is off for existing configurations and survives reopening Settings without changing routing preferences.
- [x] For a due task with confirmed source exhaustion, an enabled pause setting and no authorized usable switch, persist `paused` with a quota reason and emit zero prompt dispatches. A duplicate tick adds no duplicate pause event.
- [x] Neither an unrelated provider/account nor unknown or stale attribution gets paused. Turning off the setting suppresses new quota pauses and does not unpause existing tasks.
- [x] A pause never cancels already dispatched work, changes completed or manually paused tasks, or runs a cross-provider preset. Run-now cannot bypass the quota check.
- [x] Verify resume under the approved policy with fake time, including missed recurring runs, one-time tasks and persistence across restart.

### Task 012-03: Verify isolation and document operation

**Dependencies:** `012-02`, `012-04`, `012-05`.

- [x] N/A (superseded by Phase B) — simulated concurrent sessions retain in-flight work with no replay; opt-in account activation is integration-wide for future requests (disclosed in Settings), so the original per-session isolation/global-credential-unchanged criterion no longer applies.
- [x] The switch notice shows the provider, non-secret account alias, and reason without exposing credentials or prompt data.
- [x] Provider support, opt-in, and rollback are documented; disabling the feature restores normal routing.

## Final checkpoint

- [x] Implementation owner: add focused mocked policy, policy persistence, RPC validation and host adapter tests; run `npm test -- tests/provider-usage-settings.test.ts tests/provider-usage.test.ts tests/quota-adapters.test.ts tests/provider-usage-ui-adoption.test.ts tests/reusable-prompts-invocation.test.ts` against existing Settings, quota, and session lifecycle regressions.
- [x] Implementation owner: add mock-dispatch and fake-clock coverage for quota pause and resume; run `npm test -- tests/scheduled-prompts-main.test.ts tests/scheduled-prompts-core.test.ts tests/scheduled-prompts-ui.test.ts`.
- [x] Verification owner after reconciliation: run `npm test`, `npm run typecheck`, and `npm run build:gui`. Mock external integrations; do not place real credentials or prompts in tests.
- [ ] Manual: in an approved isolated setup, save and reopen Settings; exercise switching between same-provider accounts, fallback to an available preset, and an unavailable preset requiring an explicit choice.
- [ ] Manual: enable scheduled pausing for a simulated exhausted account and verify only the affected schedule pauses, displays the reason, and resumes without replaying missed runs under the approved resume policy.
- [x] Record exact commands, outcomes, and exit statuses below. Live validation was not separately authorized and was not run.

**Results / evidence:** Phase B automated verification passed after reconciliation: `npm test` exit 0 (33 files, 421 passed, 1 skipped); `npm run typecheck` exit 0; `npm run build:gui` exit 0; `git diff --check` exit 0. Focused lane runs also passed for failover policy/decision/handlers/prepare, scheduler guard/pause/resume, Settings/UI adoption, scheduled UI, and i18n. Desktop visual/manual validation and any live provider/account validation were not run by the agent. Planning and implementation history is in [history.md](history.md).
