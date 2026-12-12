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

**Description:** Implement the modal size/scroll correction using the verified baseline, repair the diagnosed analytics failure, and use the registered brand/purpose icons in the corresponding UI surfaces with regression coverage.

**Dependencies:** Task 1.

**Files or interfaces:** `src/provider-usage/ui/dashboard.css`, `src/provider-usage/analytics-reader.ts` and/or `src/provider-usage/server.ts`/`src/gui.tsx`, relevant provider-usage tests.

**Acceptance criteria:**

- [x] Quota modal width and height match the established prior plugin presentation as supported by evidence and adapt to viewport constraints.
- [x] The modal has one intended vertical scroll owner; all modal content remains reachable by source-level layout rules.
- [x] The OpenAI account row uses its registered brand mark; the modal title uses the registered quota-purpose icon.
- [ ] Detailed usage successfully loads for the supported local OpenCode database/runtime configuration.
- [x] Read-only database behavior, privacy boundaries, and actionable safe error behavior remain intact.

**Verification:**

- [x] Focused regression tests fail before and pass after the fix.
- [x] Typecheck/build pass after implementation.
- [ ] Manually inspect quota and detailed usage UI if an authorized runtime is available; no live provider calls.

**Results / evidence:**

- `tests/provider-usage-layout.test.ts`: modal dimensions, zero padding, hidden outer overflow, and quota scroll-owner checks pass.
- `tests/provider-usage-analytics-rpc.test.ts`: schema regression fails before the contract edit and passes after; handler validation coverage remains passing.
- `src/provider-usage/server.ts` continues to reject invalid session IDs (including control characters) before delegating to the read-only analytics reader.
- Runtime limitation: a live `opencode api post /api/rpc/provider-usage.usage/analytics` probe with valid JSON still returns the validator error because the host serves its already-loaded pre-fix schema. The local source/build is not installed or loaded into that host.
- The screenshot showed a plus-like fallback beside “OpenAI”; the declared custom icons were being passed by raw name. `src/gui.tsx` now passes `ctx.icons.chatgpt` and `ctx.icons.quota`; focused icon wiring tests failed before the change and pass after it.

## Phase 3: Scheduled-prompts UX and session discovery

### Task 3: Fix scheduled-prompts layout and session selection

**Description:** Make the SettingsLayout the single settings-page heading/subheading, retain one prompt-creation action outside the editor, discover sessions without depending on a mounted current session, and add a keyboard-accessible local filter for large session lists with reliable server/session selection values.

**Dependencies:** Task 1.

**Files or interfaces:** `src/scheduled-prompts/ui/register.tsx`, `src/scheduled-prompts/ui/panel.tsx`, `src/scheduled-prompts/ui/editor.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/i18n.ts`, possibly `src/scheduled-prompts/main.ts`/`contract.ts`, and relevant tests.

**Acceptance criteria:**

- [x] The settings page displays one title and one subtitle.
- [x] The settings page exposes a single create-prompt button, including when no tasks exist.
- [x] The side panel retains an appropriate heading and accessible create flow.
- [x] Creating from Settings loads sessions from available server endpoints even when there is no mounted current session and no existing task.
- [x] The session filter matches title, session ID, and server identity; selection preserves the correct `serverID` and `sessionID`.
- [x] Session option values round-trip server and session IDs without a control-character delimiter.
- [x] The create action is hidden while the editor is open.
- [x] Loading, server failure, no sessions, and no search matches are distinguishable.
- [x] Layout remains usable at narrow widths, with no accidental nested vertical scrolling (toolbar wraps; expanded prompt text no longer has nested scrolling).

**Verification:**

- [x] Focused tests assert settings/side-panel presentation, no-current-session discovery wiring, server/session key round-tripping, filter/no-match wiring, create-action visibility, and responsive-scroll CSS conditions.
- [ ] Manually inspect settings at normal and narrow widths if an authorized runtime is available.

**Results / evidence:**

- `tests/scheduled-prompts-ui.test.ts` and `tests/i18n.test.ts` pass as part of the focused run (17 tests across both files; these assert source-level conditions rather than rendering the Solid UI in a browser).
- Screenshot follow-up: the create CTA remained visible while editing, and saving reported missing required values despite populated fields. Added tests that failed before changes: one for hiding the CTA during editing and one for session-key round-tripping without a control-character delimiter. They pass after wrapping the CTA in the editor-closed condition and using JSON tuple encode/decode for selected server/session IDs.
- Icon follow-up: regression tests failed when custom icons were passed as raw strings, then passed after using the registered icon tokens; `npm run typecheck` also passes with the setup typed from the declared icon map.
- `npx tsc --noEmit` — passed, exit 0; `npm run build` — passed.
- UI was not manually inspected in the host; automated UI checks assert source-level regression conditions.

## Phase 4: Final verification

### Task 4: Run project checks and review final state

**Description:** Reconcile changes, run focused and full checks once at the settled source state, and inspect the final diff.

**Dependencies:** Tasks 2-3.

**Files or interfaces:** All files changed by this update.

**Acceptance criteria:**

- [x] Relevant focused tests pass and full test suite passes.
- [x] `npx tsc --noEmit` passes.
- [x] `npm run build` passes.
- [ ] Final diff contains only requested fixes and their tests/docs (Git is not installed in this environment, so diff/status review could not be performed).
- [x] Manual verification, unavailable checks, and any remaining limitations are recorded accurately.

**Verification:**

- [ ] Record exact commands, outcomes, and exit statuses.
- [ ] Do not install, publish, deploy, migrate, or change live plugin configuration.

**Results / evidence:**

- `npm test` — passed after screenshot follow-up, 16 files / 110 tests, exit 0.
- The icon wiring regression failed before the `ctx.icons` change and passed afterward (2 tests).
- Final `npm test` after the icon fix — passed, 17 files / 112 tests, exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build` — passed, exit 0.
- `git status --short`, `git diff --stat`, and `git diff --check` — unavailable; PowerShell reports `git` is not recognized.
- No manual GUI inspection, plugin installation, host restart/reload, or live configuration change was performed.

## Final checkpoint

- [ ] All required acceptance criteria have evidence (live analytics check remains blocked on host reload).
- [x] Registry, plan, execution, and history are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Local source, tests, planning records, typecheck, and build are complete. Update remains `in_progress` until the rebuilt plugin is loaded into the host and the analytics view is manually verified; no installation/reload operation was authorized or performed.
