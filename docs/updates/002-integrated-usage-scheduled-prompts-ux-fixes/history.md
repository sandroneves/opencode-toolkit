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
