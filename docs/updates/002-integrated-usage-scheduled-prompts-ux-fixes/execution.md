# Execution Checklist — 002: Integrated Usage and Scheduled Prompts UX Fixes

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Record exact commands, outcomes, and exit status; distinguish
automated checks from manual verification, installation, migration, and cutover.

## Phase 1: Diagnosis and regression checks

### Task 1: Diagnose reported defects and define regression coverage

**Description:** Compare available quota-modal baseline/source, trace nested scrolling, determine the detailed-usage RPC/SQLite failure, and identify settings-only duplicated elements. Establish focused test cases before fixes.

**Dependencies:** None.

**Files or interfaces:** `src/gui.tsx`; `src/provider-usage/{analytics-reader.ts,rpc.ts,server.ts}`; `src/provider-usage/ui/{dashboard.css,analytics-view.tsx}`; `src/scheduled-prompts/ui/{register.tsx,panel.tsx}`; `tests/`.

**Acceptance criteria:**

- [x] The modal sizing baseline is supported by source evidence; scroll ownership is traced to nested scrollable containers.
- [x] The detailed-usage failure has a concrete, evidence-backed root cause; no prompt/message payloads or credentials are exposed.
- [x] Regression cases are identified for each defect and use synthetic data/mocks.

**Verification:**

- [x] Inspect relevant source/tests and run focused reproduction tests once established.
- [x] If runtime/database metadata is needed, use read-only access and report schema/status only.

**Results / evidence:**

- Initial inspection: `.codex-panel-content` and `.codex-body` both allow vertical scrolling in `src/provider-usage/ui/dashboard.css`; `SettingsLayout` plus `ScheduledPromptsPanel` duplicate headings; the toolbar and empty state each render a create button.
- Root cause of detailed-usage failure: the analytics RPC input schema declared a `pattern` constraint on optional `sessionID`; OpenCode 2.5.0's live RPC schema validator returned `RpcError: Patterns may block validation and are disabled` at `schema.properties.sessionID.pattern` before invoking the handler. The handler already validates `sessionID` type, length, and control characters, so the redundant schema pattern was removed. A regression test first failed on the pattern, then passed after removal. The live host still has the old loaded schema, so the endpoint probe remains an expected failure until the host is restarted/reloaded; no install/configuration change was made.
- Prior standalone modal reference: user-provided workspace `C:\Users\sandr\OneDrive\Documentos\GitHub\opencode-provider-usage\dashboard.css` sets the outer composer modal to `width: min(874px, calc(100vw - 56px))`, `max-height: min(820px, calc(100vh - 128px))`, zero padding, and hidden overflow. It retains a 656px inner `.codex-panel` and 620px `.codex-usage`.
- User-visible analytics failure: `Não foi possível carregar o histórico.` The UI uses this fallback when the rejected RPC value is not an `Error`; the schema validator error above is the concrete cause.
- Scheduler design findings: settings should use its `SettingsLayout` title/description; keep one toolbar create action; preserve the panel header where it is not hosted by settings.
- Session-list finding: `register.tsx` passes only `ctx.sessions.current()?.server.id`. In Settings, `ctx.sessions.current()` may be undefined; with no stored tasks, `panel.tsx` then has no server IDs to query. `ctx.servers.list()` is available in the installed `@opencode/plugin` GUI API. The editor's native select has no filter input.
- Session filter cases: match title/ID/server case-insensitively; show a no-match message; preserve the selected server/session composite value after filtering.

## Phase 2: Provider usage fixes

### Task 2: Correct quota modal presentation and detailed usage loading

**Description:** Implement the modal size/scroll correction using the verified baseline, repair the diagnosed analytics failure, use the registered brand/purpose icons, and render concise quotas for selected active accounts across providers without account identity.

**Dependencies:** Task 1.

**Files or interfaces:** `src/provider-usage/ui/dashboard.css`, `src/provider-usage/analytics-reader.ts` and/or `src/provider-usage/server.ts`/`src/gui.tsx`, relevant provider-usage tests.

**Acceptance criteria:**

- [x] Quota modal width and height match the established prior plugin presentation as supported by evidence and adapt to viewport constraints.
- [x] The modal has one intended vertical scroll owner; all modal content remains reachable by source-level layout rules.
- [x] The OpenAI account row uses its registered brand mark; the modal title uses the registered quota-purpose icon.
- [x] The composer pill shows one selected active account per provider, omits account name/email, and does not use the “Crédito” label for OpenRouter.
- [x] The pill indicates additional active providers when its compact label cannot include them all; its accessible name includes all active-provider quotas.
- [x] Inactive duplicate accounts are excluded from the pill; account identity and explicit account selection remain in the quota dashboard.
- [x] Inactive configured OpenRouter accounts can be explicitly selected through the existing credential-activation contract; the plugin changes no credential values and stores none.
- [x] Detailed usage successfully loads for the supported local OpenCode database/runtime configuration (user-reported validation; see U-1).
- [x] Read-only database behavior, privacy boundaries, and actionable safe error behavior remain intact.

**Verification:**

- [x] Focused regression tests fail before and pass after the fix.
- [x] Typecheck/build pass after implementation.
- [x] Manual quota and detailed-usage UI validation is recorded as user-reported; exact steps/environment were not provided (see U-1). No agent-observed host check or live provider call is claimed.

**Results / evidence:**

- `tests/provider-usage-layout.test.ts`: modal dimensions, zero padding, hidden outer overflow, and quota scroll-owner checks pass.
- `tests/provider-usage-analytics-rpc.test.ts`: schema regression fails before the contract edit and passes after; handler validation coverage remains passing.
- `src/provider-usage/server.ts` continues to reject invalid session IDs (including control characters) before delegating to the read-only analytics reader.
- Runtime limitation: a live `opencode api post /api/rpc/provider-usage.usage/analytics` probe with valid JSON still returns the validator error because the host serves its already-loaded pre-fix schema. The local source/build is not installed or loaded into that host.
- The screenshot showed a plus-like fallback beside “OpenAI”; the declared custom icons were being passed by raw name. `src/gui.tsx` now passes `ctx.icons.chatgpt` and `ctx.icons.quota`; focused icon wiring tests failed before the change and pass after it.

## Phase 3: Scheduled-prompts UX and session discovery

### Task 3: Fix scheduled-prompts layout and session selection

**Description:** Make the SettingsLayout the single settings-page heading/subheading, retain one prompt-creation action outside the editor, discover sessions without depending on a mounted current session, add a keyboard-accessible local filter for large session lists with reliable server/session selection values, and feature the existing scheduler command in the command palette.

**Dependencies:** Task 1.

**Files or interfaces:** `src/scheduled-prompts/ui/register.tsx`, `src/scheduled-prompts/ui/panel.tsx`, `src/scheduled-prompts/ui/editor.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/i18n.ts`, possibly `src/scheduled-prompts/main.ts`/`contract.ts`, and relevant tests.

**Acceptance criteria:**

- [x] The settings page displays one title and one subtitle.
- [x] The settings page exposes a single create-prompt button, including when no tasks exist.
- [x] The side panel retains an appropriate heading and accessible create flow.
- [x] The existing Settings-area Prompts Agendados page is retained as the user's approved alternative to a top-level sidebar entry (the plugin API has no global app-sidebar slot).
- [x] The top-right Ações menu includes an accessible Prompts Agendados item that opens the existing scheduler surface.
- [x] The existing Prompts Agendados command is featured in the command palette and keeps its no-session fallback.
- [x] Creating from Settings loads sessions from available server endpoints even when there is no mounted current session and no existing task.
- [x] The session filter matches title, session ID, and server identity; selection preserves the correct `serverID` and `sessionID`.
- [x] Session option values round-trip server and session IDs without a control-character delimiter.
- [x] The create action is hidden while the editor is open.
- [x] Loading, server failure, no sessions, and no search matches are distinguishable.
- [x] Layout remains usable at narrow widths, with no accidental nested vertical scrolling (toolbar wraps; expanded prompt text no longer has nested scrolling).

**Verification:**

- [x] Focused tests assert settings/side-panel presentation, no-current-session discovery wiring, server/session key round-tripping, filter/no-match wiring, create-action visibility, responsive-scroll CSS conditions, and Actions-menu opening.
- [x] Focused source-level regression asserts the session-header Actions item delegates to the existing scheduled-prompts side-panel key.
- [x] Focused regression asserts the command is featured and retains the no-session fallback.
- [x] The existing Settings-area Prompts Agendados page is retained as the user's approved alternative to a top-level sidebar entry; current plugin API exposes no global app-sidebar slot.
- [x] Manual settings validation is covered by the user's overall validation report; exact steps/viewport were not provided (see U-1).

**Results / evidence:**

- `tests/scheduled-prompts-ui.test.ts` and `tests/i18n.test.ts` pass as part of the focused run (17 tests across both files; these assert source-level conditions rather than rendering the Solid UI in a browser).
- Screenshot follow-up: the create CTA remained visible while editing, and saving reported missing required values despite populated fields. Added tests that failed before changes: one for hiding the CTA during editing and one for session-key round-tripping without a control-character delimiter. They pass after wrapping the CTA in the editor-closed condition and using JSON tuple encode/decode for selected server/session IDs.
- Icon follow-up: regression tests failed when custom icons were passed as raw strings, then passed after using the registered icon tokens; `npm run typecheck` also passes with the setup typed from the declared icon map.
- `npx tsc --noEmit` — passed, exit 0; `npm run build` — passed.
- UI was not manually inspected in the host; automated UI checks assert source-level regression conditions.

### 2026-12-13 command-palette follow-up

- The user approved featuring the existing scheduler command in the command palette as the supported alternative to Home's quick-action list.
- Marked `scheduled-prompts-open` as `featured: true`, so it appears when the command palette opens without a query; it continues to open the existing scheduler panel when a session exists and keeps the informative no-session fallback.
- RED: `npm test -- tests/scheduled-prompts-ui.test.ts` — failed as expected, 1 failing / 10 passing tests, exit 1.
- GREEN: same command — passed, 1 file / 11 tests, exit 0.
- `opencode plugin list` reports the installed package is `opencode-toolkit` version `38150d2` from GitHub, while this checkout is commit `82decf1`. `opencode reload` would reload the installed package, not this local bundle. The user declined the temporary global plugin-reference change required to load the local source; no global reference or installed copy was changed, and no host reload was performed.

#### Final verification after the command-palette follow-up

- `npm test` — passed, 17 files / 134 tests, exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0; refreshed `dist/gui-experimental.cjs` (176.73 kB, gzip 49.88 kB).
- `git diff --check` — passed, exit 0. Final scoped diff review covered the scheduled-prompts registration/test, generated bundle, and Update 002 records; concurrent changes to `AGENTS.md`, Update 007, and `docs/updates/_template/plan.md` were preserved and left out of this implementation.

## Phase 4: Final verification

### Task 4: Run project checks and review final state

**Description:** Reconcile changes, run focused and full checks once at the settled source state, and inspect the final diff.

**Dependencies:** Tasks 2-3.

**Files or interfaces:** All files changed by this update.

**Acceptance criteria:**

- [x] Relevant focused tests and full test suite pass for the multi-provider pill and featured-command follow-ups.
- [x] `npm run typecheck` passes for the current source.
- [x] `npm run build:gui` passes for the current source.
- [x] Final review covers the implementation and this follow-up's Update 002, response-guidance, and template changes; unrelated in-flight working-tree changes are preserved.
- [x] Manual verification, unavailable checks, and any remaining limitations are recorded accurately.
- [x] The final response guidance and default update templates distinguish automated test evidence from user-run manual validation cases; no automated tests were changed for this documentation request.

**Verification:**

- [x] Record exact commands, outcomes, and exit statuses.
- [x] Do not install, publish, deploy, migrate, or change live plugin configuration.

**Results / evidence:**

- Historical checkpoint: `npm test` — passed after screenshot follow-up, 16 files / 110 tests, exit 0.
- The icon wiring regression failed before the `ctx.icons` change and passed afterward (2 tests).
- Historical checkpoint: final `npm test` after the icon fix — passed, 17 files / 112 tests, exit 0.
- Historical checkpoint: `npm run typecheck` — passed, exit 0.
- Historical checkpoint: `npm run build` — passed, exit 0.
- Git was unavailable at earlier checkpoints; it is available now and used for the final diff review.
- No manual GUI inspection, plugin installation, host restart/reload, or live configuration change was performed.

### 2026-12-13 follow-up verification

- RED: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — failed as expected before implementation, 4 files / 7 failing tests / 39 passing tests, exit 1. Missing OpenRouter selection/activation helpers, pill sizing, Actions-menu wiring, and translation were observed.
- An intermediate focused run exposed one preserved-summary regression at a narrow width; the candidate ordering was corrected to retain the existing compact summary behavior.
- Review follow-up: the account selector displayed a generic missing-email label instead of non-email OpenRouter credential labels, and the full-email pill test lacked quota windows. A new identity regression failed before the helper was added; the width test now includes two known quota windows and checks both the full identity and compact fallback.
- `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 4 files / 50 tests, exit 0.
- `npm test` — passed, 17 files / 134 tests, exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0; refreshed the tracked `dist/gui-experimental.cjs` package entry.
- `git diff --check` — passed, exit 0. Final `git status --short`, `git diff --stat`, and source/test/bundle/docs diff review found only the requested implementation, regressions, generated package entry, and update records.
- No manual host GUI verification, plugin installation, host restart/reload, live credential activation, or provider request was performed.

### 2026-12-13 narrow-width identity follow-up

- Independent review found that a narrow pill could drop a long non-email credential label when provider plus both quota windows fit. The candidate order now prefers provider+identity+one window, then identity+one window, before candidates that omit identity.
- RED: `npm test -- tests/provider-usage-format.test.ts` — failed as expected, 1 failing / 19 passing tests, exit 1.
- `npm test -- tests/provider-usage-format.test.ts` — passed, 1 file / 20 tests, exit 0.
- `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 4 files / 51 tests, exit 0.
- `npm test` — passed, 17 files / 135 tests, exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0; refreshed `dist/gui-experimental.cjs`.
- `git diff --check` — passed, exit 0. Final status/stat and source/test/bundle/docs review found only the requested implementation and its evidence; no unrelated changes were present.
- No host reload or live UI verification was performed.

### 2026-12-13 account-free pill follow-up

- The user clarified that the pill should show only provider and quota/token percentages, with no account name/email. The UI still allows choosing configured OpenRouter accounts in the quota dashboard.
- Removed account identity from `quotaPillSummary` and the pill's accessible title; removed the DOM width override because the host API owns pill width and documents that long labels truncate. The summary now budgets for a concise provider/quota string and updates its width budget on viewport resize.
- RED: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — failed before implementation, 2 files / 6 failing / 19 passing, exit 1.
- GREEN: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — passed, 2 files / 25 tests, exit 0.
- `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 4 files / 50 tests, exit 0.
- Home quick-action API inspection found no supported GUI extension point for the exact list in the screenshot; featured/suggested command-palette entry is the closest supported alternative. User choice on that alternative is pending.

### Final verification after account-free pill follow-up

- `npm test` — passed, 17 files / 134 tests, exit 0.
- `npm run typecheck` — passed, exit 0. An initial final run found a stale `compactAccountName` test import after the helper was removed; the unused import was deleted, then typecheck passed.
- `npm run build:gui` — passed, exit 0; refreshed the tracked `dist/gui-experimental.cjs` bundle (175.98 kB, gzip 49.67 kB).
- `git diff --check` — passed, exit 0. Final status and diff review found only the pill implementation, related tests, generated bundle, and update records.
- No manual host UI verification, account activation, provider request, plugin installation, or host reload was performed.

### 2026-12-13 active multi-provider pill follow-up

- The user clarified that the pill should show only each provider's selected active account, not all configured/inactive accounts, and that OpenRouter should not display the word “Crédito”.
- The current account model marks active credentials per integration; it is normal for OpenAI and OpenRouter to both have a selected account. The former `selectComposerPillAccount` preferred OpenRouter globally, which caused the screenshot behavior.
- Added per-provider active-account selection, compact summaries with remaining percentages, and a complete account-free accessible summary. OpenRouter's own quota-window label is omitted. When the host-owned pill width cannot fit all provider summaries, the visible text uses `+N`; the accessible name and existing dashboard provide the complete detail.
- RED: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — failed as expected before implementation, 2 files / 6 failing / 19 passing, exit 1.
- An intermediate focused run had 2 failures because the prior single-provider fallback expectation and source assertion no longer matched the new active-per-provider behavior; updated those expectations rather than weakening the new behavior.
- GREEN: `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — passed, 2 files / 25 tests, exit 0. Coverage includes per-provider selection, inactive duplicate exclusion, multiple providers, OpenRouter label omission, overflow count, and full accessible details.
- `npm test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — passed, 4 files / 49 tests, exit 0.
- `npm test` — passed, 17 files / 133 tests, exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0; refreshed `dist/gui-experimental.cjs` (176.72 kB, gzip 49.88 kB).
- `git diff --check` — passed, exit 0. Reviewed the source/test diff, generated bundle, and Update 002 records. The existing Update 005/006 untracked folders and their registry entries were not edited by this follow-up.

### 2026-12-13 user-reported validation and documentation follow-up

- **U-1 — Manual host validation (user-reported):** The user said they validated the delivered result in the host and agrees with the changes. The exact scenarios, screens, viewport, host/plugin revision, and whether the local build was loaded were not specified. This is user-reported evidence only; the agent did not independently inspect the running UI, change the global plugin reference, install the local build, or reload the host.
- The user asked to mark Update 002 completed and clarified that “Testes e casos de teste” in the final response must give actionable manual scenarios for the user, not list automated checks already executed. The user also asked that the default update plan/checklist reflect this distinction.
- Updated `AGENTS.md` and the default plan/execution templates to separate automated checks from user-run manual validation cases and identify who performed manual validation. No automated test code was changed for this documentation follow-up.
- User-reported validation closes the remaining manual UI criteria. Automated evidence remains as recorded above; no further host operation was performed.
- Final documentation-state check: `git diff --check` — passed, exit 0. Automated tests, typecheck, and GUI build were not rerun because this follow-up changed documentation only; their latest results remain recorded above.

### 2026-12-13 compact bottom-quota-strip follow-up — completed

- [x] **Scope:** Shorten full duration words in the bottom strip, e.g. show `5h` and `7d`, without changing the detailed quota dashboard or provider-defined custom labels.
- Added `compactUsageWindowLabel` for recognizable hour/day durations and wired it only to the bottom strip. Added formatter regressions and a source-level assertion that the detailed dashboard retains `usageWindowLabel`.
- **RED:** `npm.cmd test -- tests/provider-usage-format.test.ts tests/provider-usage-summary.test.ts` — failed as expected before implementation: missing formatter export and bottom-strip wiring, 2 failing tests, exit 1.
- **GREEN:** Same focused command — 2 files / 26 tests passed, exit 0.
- **Final checks:** `npm.cmd test` — 17 files / 149 tests passed, exit 0. `npm.cmd run typecheck`, `npm.cmd run build:gui`, and `git -c core.safecrlf=false diff --check` — passed, exit 0. Build refreshed `dist/gui-experimental.cjs`.
- **Commit and active revision:** The user reports the commit was made. Read-only inspection confirmed `4b81bf5bead58246559ae2fe4fc388b27a09e203` (`fix: abbreviate bottom quota window labels`); `git ls-remote https://github.com/sandroneves/opencode-toolkit.git refs/heads/main` returned the same SHA. Desktop `opencode plugin list` showed `opencode-toolkit 4b81bf5`; `opencode plugin check 'github:sandroneves/opencode-toolkit#main'` reported `4b81bf5 (current)`. All these commands exited 0.
- **Manual check (user-reported):** After receiving the requested manual scenario for checking `5h`/`7d` in the bottom strip and preserving detailed labels, the user replied “feito”. Exact provider/account/viewport details were not specified; the agent did not visually inspect the host.

## Final checkpoint

- [x] All required acceptance criteria have evidence, including user-reported manual validation (U-1); independent agent runtime verification was not performed.
- [x] Registry, plan, execution, and history are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.
- [x] User-requested compact bottom-quota-strip follow-up is committed, published, active, and user-reported as checked.

**Completion evidence:**

- Local source, tests, typecheck, GUI build, and diff review are complete as evidenced above. The user reports validating the result in the host and accepts the changes. Exact manual scenarios and host/plugin revision were not specified, and the agent did not change the active GitHub package at `38150d2`, load the local checkout, or reload the host. Update 002 is `completed` at the user's request with that evidence boundary recorded.
