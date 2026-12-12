# Execution Checklist — 001: OpenCode Toolkit Plugin Consolidation

This file is the execution record for [plan 001](plan.md). Preserve existing
task IDs and checkbox states. Update acceptance and verification checkboxes
only when evidence supports completion; record meaningful checkpoints and the
next action in [history.md](history.md).

## Phase 1: Shared Runtime

### Task 1: Add server and GUI parts to the Toolkit package

**Description:** Export one OpenCode server part and one Desktop GUI bundle
from `opencode-toolkit`; retain session moving and provide shared setup
boundaries for feature modules.

**Acceptance criteria:**
- [x] The package exports `.` and `./gui-experimental` from the documented
  entry points.
- [x] Server setup, GUI-window setup, and GUI-main setup have appropriate
  lifecycles and clean up their registrations.
- [x] Existing project menu, session header action, command-palette entry,
  and `mod+shift+m` continue to work.

**Verification:**
- [x] Focused runtime and session-moving tests pass.
- [x] `npm run typecheck` and `npm run build` pass.

**Dependencies:** None.

**Files likely touched:**
- `package.json`
- `src/index.ts`
- `src/gui.tsx`
- `vite.config.ts`
- `tests/runtime.test.ts`

**Estimated scope:** Medium.

## Checkpoint: Runtime

- [x] Existing session-move behavior passes tests.
- [x] Server and GUI parts build in one package.
- [x] No standalone plugin or installed configuration has been changed.

## Phase 2: Provider Usage

### Task 2: Port quota adapters and provider catalog

**Description:** Port the 23 provider adapters and response normalization,
retaining missing-data, authentication, and provider-specific behavior.

**Acceptance criteria:**
- [x] All 23 source providers appear in the built-in catalog.
- [x] Missing quota windows and reset values are not invented.
- [x] Credential and cookie handling does not expose secrets.

**Verification:**
- [x] Ported adapter tests pass with mocked fetch/integrations.
- [x] No live provider API calls are made.

**Dependencies:** Task 1.

**Files likely touched:**
- `src/provider-usage/quota-adapters.ts`
- `tests/quota-adapters.test.ts`

**Estimated scope:** Small.

### Task 3: Add provider server RPC and account operations

**Description:** Port provider usage queries, caching, account status,
credential activation, and the typed server-to-GUI RPC contract.

**Acceptance criteria:**
- [x] Quota accounts and OpenAI usage can be read via the Toolkit RPC.
- [x] Account activation and auth/error states match source behavior.
- [x] Errors and logs never include raw credentials.

**Verification:**
- [x] Server logic/RPC tests pass with mocked integrations and fetch.
- [x] `npm run typecheck` passes.

**Dependencies:** Tasks 1-2.

**Files likely touched:**
- `src/index.ts`
- `src/provider-usage/rpc.ts`
- `src/provider-usage/server.ts`
- `tests/provider-usage.test.ts`

**Estimated scope:** Medium.

### Task 4: Add quota dashboard and formatting

**Description:** Port quota cards, account status, refresh actions, display
formatting, and responsive panel styles.

**Acceptance criteria:**
- [ ] Provider quota windows, errors, account state, and refresh status are
  visible in the Toolkit panel.
- [ ] Formatting and summary calculations match source behavior.
- [ ] Unavailable values remain visibly unavailable rather than fabricated.

**Verification:**
- [ ] Formatting and quota-view tests pass with representative provider
  responses.
- [ ] `npm run typecheck` and `npm run build` pass.

**Dependencies:** Tasks 1-3.

**Files likely touched:**
- `src/provider-usage/ui/dashboard.tsx`
- `src/provider-usage/ui/panel.tsx`
- `src/provider-usage/format.ts`
- `src/provider-usage/ui/dashboard.css`
- `tests/provider-usage-format.test.ts`

**Estimated scope:** Medium.

### Task 5: Add quota summary and provider icons

**Description:** Integrate the composer quota summary, provider icons,
resize-aware width handling, and the bottom quota strip into the Toolkit UI.

**Acceptance criteria:**
- [x] The composer summary reflects quota availability and the most
  constrained window.
- [x] Provider icons are included in the built GUI bundle.
- [x] Summary text adapts to the available pill width, and the bottom strip
  orders providers by lowest known quota without inventing missing values.
- [x] Refresh timers, observers, and event subscriptions clean up on unload.

**Verification:**
- [x] Summary calculation and registration tests pass.

**Dependencies:** Tasks 1, 3-4.

**Files likely touched:**
- `src/gui.tsx`
- `src/provider-usage/chatgpt.svg`
- `src/provider-usage/quota.svg`
- `src/provider-usage/ui/dashboard.css`
- `tests/provider-usage-summary.test.ts`

**Estimated scope:** Small.

### Task 6: Add reset alerts and localization

**Description:** Port quota reset snapshots/notifications, then move
provider-usage strings into the Toolkit locale catalog.

#### Task 6A: Add reset snapshots and notifications

**Acceptance criteria:**
- [x] Reset detection and notifications match source behavior.
- [x] Stored snapshots contain only account IDs and reported reset times;
  no credentials, cookies, prompts, or transcripts are persisted.

**Verification:**
- [x] Reset-event tests cover first read, unchanged/future resets, failed
  accounts, unavailable windows, and actual reset notifications.

**Dependencies:** Tasks 1, 3-5.

**Files likely touched:**
- `src/provider-usage/reset-events.ts`
- `src/gui.tsx`
- `tests/provider-usage-reset.test.ts`

**Estimated scope:** Small.

#### Task 6B: Localize provider-usage strings

**Acceptance criteria:**
- [ ] Provider-usage UI and reset strings use the Toolkit locale catalog.
- [ ] Every supported locale catalog includes the new provider-usage
  strings with region fallback behavior preserved.

**Verification:**
- [ ] Locale tests cover every distinct catalog and regional fallback.

**Dependencies:** Tasks 1, 3-5.

**Files likely touched:**
- `src/i18n.ts`
- `src/provider-usage/format.ts`
- `tests/i18n.test.ts`

**Estimated scope:** Medium.

### Task 7: Add read-only usage analytics

**Description:** Port usage aggregation and local OpenCode SQLite reads,
including time ranges and session/subagent context.

**Acceptance criteria:**
- [x] Aggregation includes input, output, reasoning, cache tokens, costs,
  activity, sessions, and model totals.
- [ ] SQLite access is read-only and honors the verified database path.
- [x] Session filters include descendants and exclude unrelated sessions.

**Verification:**
- [x] Analytics tests pass with fixtures and a temporary SQLite database.
- [x] Tests prove the reader performs no writes.

**Dependencies:** Task 1.

**Files likely touched:**
- `src/provider-usage/analytics.ts`
- `src/provider-usage/analytics-reader.ts`
- `tests/provider-usage-analytics.test.ts`

**Estimated scope:** Medium.

### Task 8: Add analytics UI and filters

**Description:** Port analytics tabs, metrics, activity/model breakdowns,
and time/provider/session filters.

**Acceptance criteria:**
- [ ] All source ranges and provider/session filters are available.
- [ ] Cost, token, activity, model, and session views consume the local
  analytics results.
- [ ] Analytics data is requested through the Toolkit RPC and read only
  from the local OpenCode database.
- [ ] UI copy follows every supported Toolkit locale.

**Verification:**
- [ ] Analytics view/format tests pass.
- [ ] `npm run typecheck` and `npm run build` pass.

**Dependencies:** Tasks 4, 6-7.

**Files likely touched:**
- `src/provider-usage/ui/analytics-view.tsx`
- `src/provider-usage/ui/dashboard.tsx`
- `src/provider-usage/rpc.ts`
- `src/provider-usage/server.ts`
- `src/i18n.ts`
- `tests/provider-usage-analytics-view.test.ts`

**Estimated scope:** Medium.

## Checkpoint: Provider Usage

- [ ] All quota adapter, privacy, analytics, formatting, reset, and locale
  tests pass.
- [ ] Quota and analytics views are part of the one Toolkit GUI bundle.
- [ ] No live credential or provider behavior is claimed from mocks.

## Phase 3: Scheduled Prompts

### Task 9: Port scheduling rules and eligibility checks

**Description:** Port pure task validation, schedule calculations,
recovery, dispatch selection, history handling, and safe activity checks.

**Acceptance criteria:**
- [x] One-time and interval bounds, missed-run recovery, and pause rules
  match the source.
- [x] Target, persistent-child, and new-child destinations behave as
  specified.
- [x] Busy-session checks fail closed and history excludes prompts and
  transcripts.

**Verification:**
- [x] Ported schedule and eligibility test cases pass under Vitest.

**Dependencies:** Task 1.

**Files likely touched:**
- `src/scheduled-prompts/core.ts`
- `src/scheduled-prompts/types.ts`
- `tests/scheduled-prompts-core.test.ts`

**Estimated scope:** Medium.

### Task 10: Add scheduler storage, IPC, and main-process lifecycle

**Description:** Add task persistence, validated GUI/main IPC, periodic
execution, concurrency guards, notifications, and cleanup.

**Acceptance criteria:**
- [ ] Task changes persist in Toolkit-owned storage and are exposed through
  the validated IPC contract.
- [ ] Each task is bound to its selected session's server endpoint; legacy
  tasks imported later default to the primary local endpoint.
- [ ] Timer and execution state prevent overlapping duplicate runs and
  dispose on unload.
- [ ] Queued/failed/completed events and bounded history match source
  behavior.

**Verification:**
- [ ] Backend/IPC/timer tests pass with mocked OpenCode services and fake
  time.
- [ ] No real session prompts are sent.

**Dependencies:** Tasks 1 and 9.

**Files likely touched:**
- `src/scheduled-prompts/contract.ts`
- `src/scheduled-prompts/main.ts`
- `src/gui.tsx`
- `tests/scheduled-prompts-main.test.ts`

**Estimated scope:** Medium.

### Task 11: Add scheduler panel, editor, commands, and localization

**Description:** Port task listing and editing, settings page, command
palette/slash command, confirmations, status controls, notifications, and
localized copy.

**Acceptance criteria:**
- [ ] Users can create, edit, pause/resume, run now, and delete tasks.
- [ ] UI displays destinations, schedules, next due time, status, and run
  history.
- [ ] All strings use the Toolkit locale catalog.

**Verification:**
- [ ] UI/contract tests cover creation, editing, validation, and actions.
- [ ] `npm run typecheck` and `npm run build` pass.

**Dependencies:** Tasks 1, 9, and 10.

**Files likely touched:**
- `src/scheduled-prompts/ui/panel.tsx`
- `src/scheduled-prompts/ui/editor.tsx`
- `src/scheduled-prompts/ui/register.tsx`
- `src/i18n.ts`
- `tests/scheduled-prompts-ui.test.tsx`

**Estimated scope:** Medium.

## Checkpoint: Scheduled Prompts

- [ ] Ported recovery, dispatch, eligibility, concurrency, history, UI,
  and localization tests pass.
- [ ] Use a disposable session for manual Desktop testing only after
  explicit approval.
- [ ] Do not run the old and integrated scheduler for the same tasks.

## Phase 4: Scheduled-Task Data Migration

### Task 12: Verify installed database schema and storage keys

**Description:** After obtaining explicit approval, inspect only the
user-approved local database path and identify the installed OpenCode
version, schema, source namespace/key, and Toolkit destination namespace/key.

**Acceptance criteria:**
- [ ] Database path and schema are verified without writing data.
- [ ] Source and target records are identified without displaying prompt
  contents or other task data.
- [ ] Unsupported or ambiguous schema stops the migration work.

**Verification:**
- [ ] Read-only queries or schema inspection complete successfully.
- [ ] No database writes occur.

**Dependencies:** Tasks 1 and 10.

**Files likely touched:** None; this is a gated local inspection.

**Estimated scope:** Small.

### Task 13: Build guarded migration CLI and synthetic tests

**Description:** Implement the dry-run-first local migration utility with
backup verification, transactional apply, idempotency, and conflict refusal.

**Acceptance criteria:**
- [ ] Dry-run is default; apply requires explicit flags and a verified
  backup.
- [ ] Valid tasks/history are copied without deleting source data or
  overwriting a different non-empty destination; legacy tasks without a
  server ID receive the approved primary-local endpoint during import.
- [ ] Repeated apply is safe and reports already-migrated state.

**Verification:**
- [ ] Synthetic SQLite tests cover preview, malformed records, backup,
  apply, rollback, idempotency, and conflict cases.
- [ ] `npm test`, `npm run typecheck`, and `npm run build` pass.

**Dependencies:** Tasks 9-12.

**Files likely touched:**
- `scripts/migrate-scheduled-prompts.ts`
- `src/scheduled-prompts/migration.ts`
- `package.json`
- `tests/scheduled-data-migration.test.ts`

**Estimated scope:** Medium.

### Task 14: Preview the real data migration

**Description:** After the migration utility is tested, run a
user-approved read-only preview and review counts and conflicts.

**Acceptance criteria:**
- [ ] Preview matches the verified source and target namespaces.
- [ ] The preview reports task counts and conflicts without exposing
  prompts or changing the database.
- [ ] User reviews and confirms the preview before apply is considered.

**Verification:**
- [ ] Preview report contains counts/status only, never prompt contents.

**Dependencies:** Task 13.

**Files likely touched:** None; gated local database operation.

**Estimated scope:** Small.

### Task 15: Apply the approved data migration

**Description:** After separate confirmation of the exact database path,
preview, and backup path, apply the migration transactionally.

**Acceptance criteria:**
- [ ] A recoverable backup exists and is verified before any write.
- [ ] Imported records and run history are validated in the Toolkit
  scheduler; source data remains intact.
- [ ] The operation aborts on a changed preview, unsupported schema, or
  destination conflict.

**Verification:**
- [ ] Post-apply comparison confirms task IDs and key fields are preserved.
- [ ] No real prompts are executed by migration or verification.

**Dependencies:** Task 14.

**Files likely touched:** None; gated local database operation.

**Estimated scope:** Small.

## Phase 5: Documentation and Cutover

### Task 16: Document integrated features and migration

**Description:** Update the README for the full feature set, installation,
external provider prerequisites, data migration, and safe cutover sequence.

**Acceptance criteria:**
- [ ] README explains the Toolkit replaces the two standalone plugins.
- [ ] Provider configuration and privacy limits are documented without
  exposing secret values.
- [ ] Migration and cutover are described as gated steps.

**Verification:**
- [ ] Review documented commands against package scripts.
- [ ] `git diff --check` passes.

**Dependencies:** Tasks 1-15.

**Files likely touched:**
- `README.md`

**Estimated scope:** Small.

### Task 17: Confirm and perform plugin cutover

**Description:** Only after full parity and migration verification, obtain
the user's explicit confirmation of the target OpenCode configuration and
then replace/remove the standalone plugin entries.

**Acceptance criteria:**
- [ ] User confirms exact config/account and the plugins to remove.
- [ ] Integrated Toolkit is loaded and verified before standalone entries
  are removed.
- [ ] Rollback path is retained and the old repositories/data remain
  available.

**Verification:**
- [ ] Inspect effective plugin list and verify each integrated feature.
- [ ] Confirm no duplicate scheduler remains active.

**Dependencies:** Tasks 1-16.

**Files likely touched:** User's explicitly approved OpenCode config only.

**Estimated scope:** Small; requires a separate approval at cutover.

## Checkpoint: Complete

- [ ] All source behaviors and tests are mapped to implemented Toolkit
  features.
- [ ] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [ ] Migration is verified and cutover is confirmed before standalone
  plugin removal.
