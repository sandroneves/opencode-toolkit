# Update History — 002: Integrated Usage and Scheduled Prompts UX Fixes

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-11 — Opened the planned update

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Initial repository analysis; analytics failure and modal baseline are still under investigation.
- **Completed since prior entry:** Reserved permanent update ID `002`; created the plan, execution checklist, and history record.
- **Decisions / blockers:** Keep the work local to repository source/tests and planning records. Do not perform install/cutover, provider calls, real prompts, or database writes. The exact prior modal baseline and the analytics failure cause remain open.
- **Verification:** Read current provider-usage and scheduled-prompts source/specs and `package.json`; confirmed the scheduled-prompts settings heading and empty-state create action are duplicated. No tests or runtime checks run.
- **Next action:** Finish the root-cause and baseline investigation, add regression tests, and implement the requested fixes.

## 2026-12-11 — Confirmed modal baseline and scheduler duplication

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The prior plugin's composer CSS is available; the detailed-usage server/RPC failure remains undiagnosed.
- **Completed since prior entry:** Read-only inspection of the old `opencode-provider-usage` workspace confirmed the composer modal's 874px/viewport width cap, 820px/viewport height cap, zero padding, hidden outer overflow, and the retained 656px inner panel. Traced the duplicated scheduler settings heading to host `SettingsLayout` plus the shared panel header and the duplicate create action to the toolbar plus empty state. The user provided the exact visible analytics message: `Não foi possível carregar o histórico.`
- **Decisions / blockers:** Restore the old modal sizing values and choose a single scroll owner per tab. The analytics message is the UI fallback used for non-`Error` rejections and does not identify the underlying cause; diagnose the RPC/database failure before changing its behavior. Keep the shared panel header for non-settings surfaces.
- **Verification:** Compared source only; no tests, database inspection, or runtime checks run.
- **Next action:** Trace the installed/runtime analytics RPC failure without reading message payloads, then write regression coverage before implementation.

## 2026-12-11 — Added session discovery and filtering to scope

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The scheduler dropdown's no-current-session path is identified in source; detailed-usage RPC failure still needs diagnosis.
- **Completed since prior entry:** Traced session options from Settings through `ctx.sessions.current()`, `ScheduledPromptsPanel.refreshSessions`, and the server-scoped `session.list()` IPC. Confirmed the installed GUI API provides `ctx.servers.list()` and that the editor currently has no search field. Updated update 002 scope, tasks, and acceptance criteria to include server-independent session discovery and searchable options.
- **Decisions / blockers:** Query listed server endpoints rather than relying only on a mounted session; keep existing task server IDs in the query set. Filter loaded options locally by session title, ID, and server while preserving the selected composite identity. The exact runtime state at the screenshot is unknown, but Settings with no current session and no existing task deterministically yields no server IDs to query.
- **Verification:** Read installed `@opencode/plugin` 2.5.1 type declarations and current scheduler source; no tests run.
- **Next action:** Finish analytics RPC diagnosis, then write regression tests before implementing all requested changes.

## 2026-12-11 — Implemented requested fixes; runtime cutover remains open

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Local implementation and project checks pass; live analytics verification is blocked because the running OpenCode host still serves its pre-fix RPC schema. Git is unavailable for final diff review.
- **Completed since prior entry:** Removed the analytics `sessionID` JSON Schema pattern after a live RPC response identified it as rejected by OpenCode 2.5.0's pattern-disabled validator; retained equivalent handler validation. Restored the prior quota modal dimensions and made the quota panel rule more specific than the base scroll rule. Added settings-only header suppression, one create action, session enumeration across listed/current/task servers, partial-failure handling, and a localized client-side filter by title/ID/server that preserves server/session identity. Added regression coverage and updated this execution record.
- **Decisions / blockers:** No installation, host reload, global configuration change, or live plugin mutation was performed. The local `opencode api post /api/rpc/provider-usage.usage/analytics` probe still fails with the old schema validator error because it reaches the already-loaded host plugin. The source fix is covered by a schema test and build but must be loaded and manually verified in the host to close the update.
- **Verification:** `npm test -- tests/provider-usage-analytics-rpc.test.ts tests/provider-usage-analytics.test.ts tests/provider-usage-layout.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 5 files / 29 tests. `npm test` — passed, 15 files / 107 tests. `npx tsc --noEmit` — passed, exit 0. `npm run build` — passed, exit 0. A pre-fix schema regression test failed as expected; after removal, focused RPC and analytics tests passed. `git status --short`, `git diff --stat`, `git diff --check` unavailable because `git` is not recognized. No manual GUI check performed.
- **Next action:** Reload/restart the host with the newly built local plugin only after explicit authorization, then verify detailed usage and the session picker in the UI; perform Git diff review when Git is available.

## 2026-12-12 — Fixed screenshot follow-up in the session editor

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Screenshot follow-up exposed a visible create action during editing and a save error despite the required fields appearing filled. Local fix, full suite, typecheck, and build now pass; analytics host reload and Git diff review remain open.
- **Completed since prior entry:** Replaced NUL-delimited session option values with JSON tuple encode/decode for server/session IDs. Hid the toolbar's create action while the editor is open. Added a regression for each screenshot issue; both failed before the corresponding fix and passed afterward.
- **Decisions / blockers:** Preserve the selected server/session pair without relying on a control-character delimiter that HTML form controls may sanitize. The active OpenCode host still serves the old analytics RPC schema; no reload/install was performed because authorization is still pending.
- **Verification:** Focused screenshot regression tests passed: `npm test -- tests/scheduled-prompts-ui.test.ts tests/scheduled-prompt-session-key.test.ts` — 2 files / 8 tests. Final `npm test` — 16 files / 110 tests, exit 0. `npm run typecheck` — exit 0. `npm run build` — exit 0. No manual GUI verification; Git is not installed in the environment.
- **Next action:** After explicit authorization, load/restart the host with the local build to verify analytics and session selection in the UI; review the final diff when Git is available.

## 2026-12-12 — Corrected registered provider and quota icons

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** OpenAI account rows now receive the registered brand icon, while quota UI/title surfaces receive the quota-purpose chart icon. All local checks pass; visual runtime verification still requires loading the new bundle in the host.
- **Completed since prior entry:** Replaced raw `"chatgpt"`/`"quota"` icon strings in `src/gui.tsx` with `ctx.icons.chatgpt` and `ctx.icons.quota`, and typed the composed GUI setup against its declared icon map. Added a regression test that failed with raw names and passes with registered tokens.
- **Decisions / blockers:** Keep distinct icon semantics: OpenAI brand mark for the OpenAI account row; quota chart for the modal title and quota-related surfaces. Host loading/reload and Git diff review remain outstanding; neither was performed.
- **Verification:** `npm test` — 17 files / 112 tests passed, exit 0. `npm run typecheck` — passed, exit 0. `npm run build` — passed, exit 0. No visual host verification.
- **Next action:** After explicit authorization, load/restart the host with the local build and visually verify the OpenAI and quota-purpose icons, analytics, and session picker.

## 2026-12-13 — Added account-pill and scheduler-navigation follow-up

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Account-selection and navigation contracts are identified; the user approved the existing Settings-area Prompts Agendados page as the sidebar alternative and confirmed the top-right Ações menu entry. The live-host reload for earlier analytics verification is still separate and unauthorized.
- **Completed since prior entry:** Clarified that “OpenHolder” means OpenRouter; the user wants a selector for configured OpenRouter accounts with the active account shown in the pill. Confirmed the current GUI API exposes no global app-sidebar slot; user approved using the existing Settings-area entry plus a new Actions-menu item. Expanded the existing update 002 scope and acceptance criteria rather than opening a duplicate update.
- **Decisions / blockers:** Reuse `ctx.credential.activate` for choosing among existing OpenRouter accounts and make the pill prefer/show the active OpenRouter account. Keep OpenCode responsible for credentials and auth configuration. Make the pill adapt to available width and preserve access to its full value at narrow widths. Retain the existing Settings-area entry and add the Actions-menu entry; do not attempt a host/API workaround.
- **Verification:** Read provider-usage and scheduled-prompts specs, update 002 records, implementation in `src/gui.tsx`, `src/provider-usage/ui/dashboard.tsx`, `src/provider-usage/quota-adapters.ts`, and installed GUI slot types. No source edits or new tests have been made for this follow-up yet.
- **Next action:** Add failing focused tests, then implement the approved local behavior.

## 2026-12-13 — Implemented the approved account and Actions-menu behavior

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Source changes and focused regressions pass; final full-suite/typecheck/build and final diff review remain. Prior analytics verification still needs a separately authorized host reload.
- **Completed since prior entry:** Added dynamic viewport-capped composer pill sizing, full-email summary when it fits, active-OpenRouter preference, and explicit activation controls for configured OpenRouter accounts through the existing credential RPC. Added a localized Prompts Agendados item to the session-header Actions menu using the existing side panel. Kept the existing Settings-area page as the user's approved alternative to the unavailable top-level app-sidebar slot.
- **Decisions / blockers:** Reuse `ctx.credential.activate` to activate an existing account only after an explicit UI choice; the plugin does not create, edit, delete, or store credential values. Do not execute an account switch or live provider request in this session. The composer pill's current API has no width property, so the implementation scopes a CSS width override to the host-rendered pill marker and removes its class/style on replacement or cleanup. Manual host visual verification remains unavailable without a separately authorized reload.
- **Verification:** `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 4 files / 49 tests, exit 0 after the corresponding RED run. Full suite, typecheck, build, and final diff review are pending.
- **Next action:** Review the settled diff and run `npm test`, `npm run typecheck`, and `npm run build:gui`; record exact results and any remaining limitations.

## 2026-12-13 — Reconciled review findings and completed local verification

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Follow-up source and packaging checks pass. The original analytics runtime criterion remains blocked on a separately authorized host reload.
- **Completed since prior entry:** Preserved non-email credential labels in account identity display, including the OpenRouter selector and quota pill. Strengthened the full-email sizing regression to include quota windows and assert a compact fallback at narrow width. Updated the tracked package entry bundle after the GUI build.
- **Review findings:** Independent review identified that non-email OpenRouter labels were replaced by a generic missing-email string and that the full-email sizing test bypassed width-based candidates because it had no quota windows. Both findings were addressed with focused coverage.
- **Verification:** RED identity regression: `npm test -- tests/provider-usage-format.test.ts` — failed as expected before implementation, 1 failing / 18 passing, exit 1. Focused GREEN: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 4 files / 50 tests, exit 0. `npm test` — 17 files / 134 tests, exit 0. `npm run typecheck` — exit 0. `npm run build:gui` — exit 0. `git diff --check` — exit 0. Final diff review found only the requested code, tests, tracked bundle, and update records.
- **Limitations:** No live credential activation, provider request, installation, or host reload occurred. Analytics UI still requires host reload and manual verification; no authorization for that external operation was given.
- **Next action:** Obtain separate authorization before loading/restarting the host to verify analytics. Keep update 002 `in_progress` until the remaining runtime criterion has evidence.

## 2026-12-13 — Preserved long credential labels in narrow pill summaries

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Review found a remaining narrow-width identity edge case. Candidate ordering was corrected; focused/full tests, typecheck, and GUI build pass. Final diff review remains; the analytics host reload remains separately authorized.
- **Completed since prior entry:** Prioritized an identity-bearing summary with one quota window ahead of summaries that omit identity when space is constrained. Added a regression for the `Personal account` OpenRouter credential label at 300px and updated the existing narrow-width expectation to retain identity.
- **Verification:** RED: `npm test -- tests/provider-usage-format.test.ts` — 1 failing / 19 passing, exit 1. GREEN: same command — 1 file / 20 tests, exit 0. Focused suite — `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 4 files / 51 tests, exit 0. Full suite — `npm test` — 17 files / 135 tests, exit 0. `npm run typecheck` and `npm run build:gui` — exit 0.
- **Next action:** Review the settled final diff and record the final whitespace/status check. Do not reload/install without separate authorization; keep update 002 `in_progress` until detailed usage is verified in the host.

## 2026-12-13 — Completed final diff review

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Local acceptance checks are complete. Detailed usage remains unverified in the live host pending separate authorization for reload/restart.
- **Completed since prior entry:** Reviewed the final source, tests, generated package entry, and update records after the narrow-width identity refinement. The final working tree contains only the scoped implementation, regressions, generated package entry, and update documentation.
- **Verification:** `git diff --check` — exit 0. `git status --short` and `git diff --stat` reviewed; no unrelated files or whitespace errors found. The independent reviewer confirmed the narrow-width identity fix and reported no new findings.
- **Next action:** After separate authorization, load/restart the host and manually verify detailed usage; no install, reload, credential activation, or provider request has occurred.

## 2026-12-13 — Removed account identity from the quota pill

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The user clarified that the composer pill should show provider and quota/token percentages only, without account identity. Local source and test checks pass; final diff review and the command-palette alternative decision remain.
- **Completed since prior entry:** Removed account names/emails from the composer pill summary and accessible name. Removed the unsupported host-DOM width override and retained a concise viewport-aware summary; OpenRouter account selection and identity remain in the quota dashboard. Inspected the installed GUI API and confirmed the Home quick-action list has no plugin extension point.
- **Decisions / blockers:** The closest supported Home-adjacent option is a featured/suggested command-palette entry to the scheduler Settings page; await the user's choice before adding this different surface. Analytics still needs a separately authorized host reload for runtime verification.
- **Verification:** RED: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — failed as expected before implementation, 2 files / 6 failing / 19 passing, exit 1. GREEN: same command — 2 files / 25 tests, exit 0. Expanded focused tests — `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 4 files / 50 tests, exit 0. Final `npm test` — 17 files / 134 tests, exit 0. `npm run typecheck` — exit 0 after removing a stale test import. `npm run build:gui` — exit 0, regenerated the tracked bundle. Final diff/whitespace review remains pending.
- **Next action:** Review the settled diff, ask whether the user wants the scheduler command in the featured/suggested command palette, and retain the separate host-reload authorization boundary.

## 2026-12-13 — Reviewed account-free pill follow-up

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** Local implementation and final diff review are complete. The exact Home quick-action list is not extensible through the installed plugin GUI API; user choice on the command-palette alternative is open. Analytics runtime verification remains blocked on separate host-reload authorization.
- **Completed since prior entry:** Reviewed the settled implementation, tests, generated bundle, and update records; the working tree contains only the scoped pill changes and their evidence.
- **Verification:** `git diff --check` — passed, exit 0. `git status --short` and `git diff --stat` reviewed; no unrelated files found.
- **Next action:** Ask whether to add the scheduler command as a featured/suggested command-palette entry. Separately obtain authorization before reloading the host for analytics verification.

## 2026-12-13 — Included every provider's selected account in the pill

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The pill now summarizes active accounts per provider, omits account identities and OpenRouter's “Crédito” label, and exposes all selected-provider details accessibly. Focused/full tests, typecheck, GUI build, and scoped final diff review pass.
- **Completed since prior entry:** Replaced the global OpenRouter preference with selection of one active account per provider ID. The label shows each provider's remaining percentages when space allows, uses `+N` for additional active providers, and the accessible name includes the complete account-free summary. OpenRouter's credit window label is omitted; the dashboard still lists accounts for choosing/inspection.
- **Decisions / blockers:** The host marks a credential active per integration, so multiple providers can each have an active credential. Do not include inactive accounts in the pill or combine percentages across accounts/providers. Preserve all account rows and identity in the existing dashboard. The host reload for analytics remains separately authorized; the Home action alternative is still undecided.
- **Verification:** RED: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — 2 files / 6 failing / 19 passing, exit 1 before implementation. An intermediate run exposed two outdated single-provider expectations; updated them to the new requirements. GREEN: same focused command — 2 files / 25 tests, exit 0. Expanded focused command — `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 4 files / 49 tests, exit 0. Full `npm test` — 17 files / 133 tests, exit 0. `npm run typecheck` — exit 0. `npm run build:gui` — exit 0; regenerated the tracked bundle (176.72 kB, gzip 49.88 kB). `git diff --check` — exit 0. Final scoped review covered the implementation, tests, bundle, and Update 002 records; pre-existing Update 005/006 workspace changes were preserved untouched.
- **Next action:** Ask whether the user wants the featured/suggested command-palette alternative and, separately, explicit authorization to reload the host for detailed-usage runtime verification.

## 2026-12-13 — Featured Prompts Agendados in the command palette

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The user approved the command-palette alternative and said yes to reloading the host. The command is now featured; focused/full tests, typecheck, and GUI build pass. Runtime verification is blocked because the installed plugin is sourced from GitHub at `38150d2`, not from this local checkout.
- **Implementation gate:** The existing conceptual plan, technical plan, and Task 3 checklist scoped the featured palette command and its no-session behavior. The user explicitly approved this local implementation with “sim”; the local source work began under that scope. The separate host-reload authorization does not include changing the global plugin reference or installed package.
- **Completed since prior entry:** Added `featured: true` to the existing `scheduled-prompts-open` command. It appears in the command palette with no query and retains its existing behavior: open the scheduler panel with a current session, otherwise show the existing no-session toast.
- **Decisions / blockers:** The user's “sim” authorized featuring the command and reloading OpenCode. `opencode plugin list` identifies the installed package as GitHub version `38150d2`; this checkout is `82decf1`. `opencode reload` would reload that installed package, not `dist/gui-experimental.cjs` from this working tree. Do not alter the global plugin reference or installed copy without separate authorization.
- **Verification:** RED: `npm test -- tests/scheduled-prompts-ui.test.ts` — 1 failing / 10 passing tests, exit 1. GREEN: same command — 1 file / 11 tests, exit 0. `npm test` — 17 files / 134 tests, exit 0. `npm run typecheck` — exit 0. `npm run build:gui` — exit 0; regenerated bundle (176.73 kB, gzip 49.88 kB). Final `git diff --check` and scoped diff review pass; concurrent `AGENTS.md`, Update 007, and template edits were preserved.
- **Next action:** Request separate authorization to point the host at the local plugin/build before reloading for detailed-usage runtime verification.

## 2026-12-13 — Kept the installed GitHub plugin active

- **Status:** `in_progress` (unchanged)
- **Phase / situation:** The user declined temporarily changing the global plugin reference from GitHub to the local checkout. The active installation remains unchanged; no host reload was performed because it would not load the code under test.
- **Decision:** Preserve `github:sandroneves/opencode-toolkit#main` (`38150d2`) in the global config. Do not substitute the local checkout or claim detailed-usage runtime verification. The user may authorize that operation later if desired.
- **Next action:** Keep the global installation unchanged. Runtime verification remains pending until the local build is explicitly authorized for loading.

## 2026-12-13 — User validation and update completion

- **Status:** `completed`
- **Phase / situation:** The user reports validating the result in the host, agrees with the changes, and requested that the validation be logged and Update 002 be closed.
- **User-reported evidence:** The user said they validated the delivered result in the host. Exact screens, steps, viewport, host/plugin revision, and whether the local build was loaded were not specified. This is not agent-observed runtime evidence; the agent did not change the global plugin reference, install the local build, or reload the host.
- **Documentation changes:** Updated `AGENTS.md` and the default plan/execution templates so final-response “Testes e casos de teste” are actionable manual scenarios for the user, separate from automated test evidence. Automated tests were not changed or duplicated for this request.
- **Verification:** Existing automated evidence remains recorded in `execution.md`. Final documentation-state `git diff --check` — passed, exit 0; no automated tests were rerun because this follow-up changed documentation only.
- **Next action:** None.

## 2026-12-13 — Completed compact bottom-quota-strip follow-up

- **Status:** Remains `completed`; the user-requested supplementary UI adjustment is complete.
- **Request:** Shorten full duration words in the bottom quota strip, showing compact labels such as `5h` and `7d`.
- **Implementation:** Added a compact duration formatter used only by the bottom strip; left detailed dashboard labels and non-duration provider labels unchanged. Added formatter and wiring regressions.
- **Verification:** Focused tests passed (26); full suite passed (149 across 17 files); typecheck, GUI build, and `git diff --check` passed. Exact commands and exit statuses are recorded in `execution.md`.
- **Commit / release evidence:** Commit `4b81bf5bead58246559ae2fe4fc388b27a09e203` is at GitHub `main`; Desktop `plugin list` and `plugin check` report `4b81bf5` active/current.
- **Manual evidence:** The user replied “feito” after being given the manual check for the bottom-strip labels. This is user-reported; exact UI details were not supplied and the agent did not visually inspect the host.
- **Next action:** None for this follow-up.
