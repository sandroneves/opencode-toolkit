# Execution Checklist — 016: Native OpenCode GUI Plugin Migration

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
Cover every approved deliverable with stable task IDs, dependencies,
acceptance criteria, and planned checks. Record actual evidence only during
authorized execution. See the [implementation gate](../README.md#planning-and-implementation-gate).

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 1: Native contract and package skeleton

### Task 016-01: Freeze native contract and feature inventory

**Description:** Map each existing GUI surface, API dependency, data store,
capability and preserved behavior to the official native GUI contract. Record
any feature whose required capability cannot be established.

**Dependencies:** None

**Files or interfaces:** `src/gui.tsx`, `src/*/ui/`, `src/*/main.ts`,
`src/*/contract.ts`, `DESIGN.md`, current official OpenCode GUI docs/API.

**Acceptance criteria:**

- [x] Every existing Toolkit GUI surface in Update 016 scope has a native
  contribution/API mapping and behavior-preservation assertions.
- [x] Server, local app, and window responsibilities are separated; no
  local prompt/meeting data is routed through server RPC.
- [x] The GUI manifest contract, permissions, data roots and compatibility
  uncertainty are explicitly recorded.
- [x] Record the verified integrated legacy source:
  `drafts.sqlite` → `state(name,key,value,updated_at)`,
  `plugin.opencode-toolkit`, keys `scheduled-tasks.v1` and
  `meeting-capture.settings.v1`; record the exact provider preference source
  where supported. The standalone plugin ID/schema/key remains unknown and
  its import must stay disabled until authoritative evidence verifies it.
- [x] Record the documented Process API boundary: fixed program/args/stdin
  without a shell; no guaranteed Node `PATH` entry or plugin install path.
  Validate the fixed Node helper launch in an isolated experiment before
  claiming local filesystem support.

**Verification:**

- [x] Automated: contract/source inventory test or equivalent repo check.
- [x] Review: current official docs and local source declarations inspected.

**User validation cases (manual):**

- [x] N/A — contract and source inventory only; no runtime behavior is claimed.

**Results / evidence:**

- Source/contract inventory and official GUI/API references are recorded in
  `plan.md` and `history.md`; integrated SQLite source identity was verified
  from official Desktop source plus repository declarations. No real DB was
  read. Local synthetic tests run the fixed helper through Node; Desktop
  Process launch/Node PATH/stdin/timeout behavior remains unverified.

### Task 016-02: Replace legacy GUI package entry

**Description:** Add `gui/plugin.toml`, CommonJS window/app entry modules and
native test harness; update package exports/files/scripts so GUI loads from the
manifest rather than `dist/gui-experimental.cjs`.

**Dependencies:** `016-01`

**Files or interfaces:** `package.json`, `package-lock.json`, `vite.config.ts`,
`gui/`, `tests/`.

**Acceptance criteria:**

- [x] `./gui-experimental` resolves to `gui/plugin.toml`; the GUI directory is
  included in the package file allowlist.
- [x] `@opencode/plugin` and `@opencode/client` are aligned to the verified
  native-schema SDK release `2.6.2` in package and lock files.
- [x] Native GUI persistent store names are declared in `plugin.toml`, and
  `gui/tsconfig.json` checks packaged CommonJS files against contract types.
- [x] Manifest uses documented GUI contract `1.21`, valid SemVer `0.1.0`,
  and only owner-approved capabilities `process` and `server-write`.
- [x] No GUI source relies on `@opencode/plugin/gui`, Solid JSX, legacy Style
  contribution or the generated `.cjs` bundle.
- [x] Native GUI files parse and validate without generating a bundle.
- [x] Remove the obsolete legacy entry `src/gui.tsx` and tracked generated
  bundle `dist/gui-experimental.cjs` from the repository; regression test
  verifies neither artifact remains.
- [x] `npm run check:gui` validates the manifest/package contract and checks
  the GUI JavaScript against the current type declarations.
- [x] Server plugin export and test runner continue to work.

**Verification:**

- [x] Automated: manifest/package export and file-list tests.
- [x] Automated: CommonJS syntax validation for every packaged GUI module.
- [x] Automated: existing focused server-plugin tests.

**User validation cases (manual):**

- [x] N/A — no installed Desktop operation in this task.

**Results / evidence:**

- `npm run check:gui` — passed; manifest/package test 1/1 and
  `tsc --noEmit -p gui/tsconfig.json` passed. Package allowlist includes
  native GUI plus required server/runtime source, excludes the legacy GUI
  source and generated `dist/`. The former `src/gui.tsx` entry and tracked
  `dist/gui-experimental.cjs` bundle were removed from the repository; the
  package test asserts both paths are absent.

## Phase 2: Server-backed surfaces and parity

### Task 016-03: Port server-backed Toolkit GUI

**Description:** Rebuild provider quota/analytics/failover, storage monitoring
and settings/operations, and session/project actions with native UI and
contributions while preserving existing server plugin authority.

**Dependencies:** `016-02`

**Files or interfaces:** `gui/`, `src/index.ts`,
`src/provider-usage/{rpc.ts,server.ts}`, `src/storage-usage/{rpc.ts,server.ts}`,
session/project target helpers, their UI tests.

**Acceptance criteria:**

- [x] All existing server-backed surfaces, settings and actions have native
  GUI counterparts with loading/error/stale/empty/disabled/confirmation states.
- [x] Existing provider integrations and credentials remain server-owned.
- [x] Native GUI server calls use the documented RPC API and fail visibly and
  safely when `server-write` is denied or the server is unavailable.
- [x] Provider Settings/analytics and storage RPC calls explicitly target the
  app-local server; session-scoped quota reads/account activation and
  task-directed calls use their validated owning server key.
- [x] No RPC receives prompt/meeting file contents or local absolute storage
  paths.

**Verification:**

- [x] Automated: mocked host service/API tests for reads, mutations, denied
  permission, server errors and payload boundaries.
- [x] Automated: focused provider/storage/session behavior tests.

**User validation cases (manual):**

- [ ] Setup: run the packaged native GUI in a compatible Desktop; grant or
  deny requested capabilities.
  Steps: open the Toolkit menu, quota pill/panel/analytics, storage Settings,
  cleanup/backup dialogs and session/project actions.
  Expected: controls and states match the existing behavior; denied
  capabilities show a recoverable explanation; no action bypasses confirmation.

**Results / evidence:**

- Focused GUI/server behavior cases and full suite passed (final evidence in
  Task `016-06`). Desktop rendering and manual capability-denial validation
  remain unverified; no installation/reload was performed.
- Source review during the later legacy-artifact cleanup found no native
  equivalent for event-driven automatic quota failover/session-model recovery
  or reset-event snapshot/notifications. The remaining native tests also do
  not establish parity for the preset remount/model-catalog loading lifecycle.
  These remain explicit parity gaps in `spec/SPEC-provider-usage.md`; retiring
  tests coupled to removed legacy source does not waive those requirements.
  Complete provider lifecycle/failover parity is tracked in Tasks `016-07`
  and `016-08`; storage schedule controls and server-owned preview gating are
  tracked in Task `016-10`.

### Task 016-07: Restore quota refresh, reset notices, and model-catalog lifecycle

**Description:** Port the legacy periodic and server-event refresh behavior,
persist reset snapshots in the declared native Store and show localized reset
notices. Prove that preset selection survives Settings remounts and that model
options are refreshed/revalidated when the routed session or host model
catalog changes.

**Dependencies:** `016-03`

**Files or interfaces:** `gui/window-ui.js`, `gui/provider-storage-ui.js`,
`gui/plugin.toml`, provider-usage tests.

**Acceptance criteria:**

- [x] Quota surfaces trigger an initial read when first used; requested server
  scopes refresh every 120 seconds. Session idle and successful-execution
  events trigger one coalesced fresh refresh after 1,200 ms, while credential
  switch/update events trigger a fresh refresh. A manual refresh remains
  available from loaded provider Settings.
- [x] Event subscriptions cover connected servers, route each refresh to the
  event's `serverId`, are cleaned up with the window half, and tolerate
  unavailable event streams while periodic/manual refresh remains available;
  repeated manual or event-triggered reads do not overlap.
- [x] Reset snapshots are read/written through
  `provider-usage.reset-snapshot.v1`; reset notices are emitted once per
  detected reset, localized across Toolkit locales, and contain no account
  identity or prompt data. Snapshot keys are scoped by server and account.
- [x] A failed refresh preserves the last good provider data and exposes the
  existing stale/error recovery state.
- [x] Failover model choices load on startup and refresh when the host model
  catalog changes; pending preset mode survives a Settings view remount, and a
  missing destination is never silently substituted.
- [x] Provider refresh/loading state is visible and prevents duplicate
  activation; failover confirmations use localized provider/model display
  names and do not repeat the same preset explanation.

**Verification:**

- [x] Automated: mocked clock and native service signals prove timer cadence,
  event coalescing, cleanup, reset snapshot persistence/deduplication, and
  stale-data retention.
- [x] Automated: remount and model-catalog-change tests prove pending preset
  state and exact destination revalidation.

**User validation cases (manual):**

- [ ] Setup: use a test profile with synthetic provider accounts/model catalog.
  Steps: observe initial/manual/periodic refresh, emit or wait for server
  activity, and configure then cancel a preset selection while the Settings
  page remounts.
  Expected: refresh and reset feedback are localized; last-good data remains
  visible on failure; the exact saved model is retained only while available.

**Results / evidence:**

- Focused verification passed after implementation: `npm test -- tests/native-window-actions.test.ts tests/native-gui-surfaces.test.ts tests/native-window-integration.test.ts tests/native-gui-provider-storage-ui.test.ts`
  — 4 files, 37 tests passed, exit 0. The settings lane also passed
  `npm test -- tests/native-gui-provider-storage-ui.test.ts` — 19 tests passed,
  exit 0. The tests cover local and remote session-server refresh, 1,200 ms
  event coalescing, 120-second polling, credential updates/switches, no
  overlapping reads, disposal cleanup, cross-server reset-snapshot retention,
  notice de-duplication/privacy, failed-refresh stale data, loaded-settings
  manual refresh, pending preset view remount, and exact model-catalog
  revalidation. Desktop visual/runtime validation remains unverified.

### Task 016-08: Restore automatic failover and manual session-model recovery

**Description:** Connect the existing provider failover decision/policy logic
to native server events and session/model services. Restore opt-in same-provider
account activation and exact preset/ask fallback for subsequent requests, plus
the manual account/model recovery action from an exhausted account.

**Dependencies:** `016-07`

**Files or interfaces:** `gui/window-ui.js`, `gui/provider-storage-ui.js`,
`gui/runtime/provider-usage/rpc.js`, `src/provider-usage/failover-decision.ts`,
provider-usage tests.

**Acceptance criteria:**

- [x] Confirmed provider quota exhaustion applies the saved policy at most once
  per account/session exhaustion episode; unknown quota and generic `429`
  signals cause no routing or account changes.
- [x] Same-provider account activation remains explicit opt-in and affects
  future requests only; no in-flight work or failed turn is replayed.
- [x] Preset and ask choices use an exact `{providerID, modelID}` available in
  the current routed session's catalog; a stale route, changed session, missing
  model, dismissed dialog, or unavailable capability does not switch a
  different/global model.
- [x] Manual recovery offers only the policy-approved account or model
  choices, confirms a preset before applying it, and provides localized reason
  feedback when recovery is unavailable.
- [x] Existing scheduled-prompt quota attribution/pause semantics remain
  unchanged and unknown attribution never pauses or activates an account.

**Verification:**

- [x] Automated: deterministic decision/runtime tests for exhausted/available/
  unknown quotas, generic 429, one-action episode guards, stale session/catalog,
  cancellation, unavailable host capabilities, and no replay/global-default
  changes.
- [x] Automated: native UI tests verify manual recovery labels, confirmation,
  busy/error states, and absence of credential/prompt content from RPC payloads.

**User validation cases (manual):**

- [ ] Setup: synthetic provider accounts and a test session only; do not
  connect accounts or call live providers.
  Steps: exercise each saved stop/ask/preset/account-switch policy and cancel
  one-time dialogs.
  Expected: only future requests use the selected route; current failed work is
  never replayed; unsupported or ambiguous states remain unchanged.

**Results / evidence:**

- `npm test -- tests/native-window-actions.test.ts
  tests/provider-failover-decision.test.ts tests/provider-usage.test.ts` —
  3 files, 60 tests passed, exit 0. Coverage includes opt-in and saved policies,
  unknown/stale/auth-failed/unsuccessful signals, once-per-episode guards,
  changed routes, exact model revalidation, dismissed dialogs, manual account
  and model recovery, busy/error feedback, content-free RPC inputs, and
  unchanged scheduled-task attribution/pause behavior. Provider action
  localization is required and checked in all nine native JSON catalogs.
  Desktop interaction and real-provider behavior remain unverified; no live
  provider was contacted.

## Phase 3: Local data and guided import

### Task 016-04: Implement restricted local storage and import

**Description:** Use an app-local fixed JavaScript helper invoked by the native
Process service for local prompt/meeting CRUD and guided import. Import existing
prompt and meeting files plus verified applicable legacy task/settings
records into Toolkit-owned native storage.

**Dependencies:** `016-01`, `016-02`

**Files or interfaces:** `gui/storage-helper.js`, `gui/app-setup.js`,
`gui/prompt-meeting-ui.js`, native prompt/meeting stores, and
`spec/SPEC-scheduled-data-migration.md`, `tests/`.

**Acceptance criteria:**

- [x] The helper is immutable package code; the Process call invokes only
  `node` with fixed args and sends user data over stdin. If `node` cannot start,
  local file operations fail closed with an unavailable result. No shell,
  user-supplied executable, or evaluated user data is used.
- [x] Distinguish local synthetic helper/Process-mock evidence from an isolated
  host runtime experiment. Do not claim the exact Desktop Process launch,
  Node availability, stdin exchange, timeout, or error behavior verified
  without runtime evidence.
- [x] Every source and target is selected/derived through the UI, validated,
  confined to allowed roots and checked against symlink/path escapes.
- [x] Default action is read-only preview; write requires a verified backup
  destination and explicit confirmation.
- [x] For integrated legacy task/settings import, the user explicitly selects
  the Desktop database; the helper validates the exact `state` schema and
  namespace/key, opens it read-only, and uses SQLite online backup to the
  selected destination. It never writes to or deletes from the source DB.
- [x] Standalone scheduled-plugin import is reported unavailable until its
  source identity/schema/key/payload are verified; no package-name-derived
  namespace is attempted.
- [x] Source files/records are retained; destination conflicts are refused;
  repeated import is idempotent; interrupted operations are safe to retry.
- [x] Before native Store writes, persist a content-free pending journal with
  source fingerprint and import timestamp. On restart, accept only exact
  normalized task records and matching source metadata, plus exact imported
  settings/preferences; reject modified or ambiguous pending state. The
  completion marker is written last.
- [x] Reject unknown task/nested-task and legacy Store-record wrapper fields
  instead of silently normalizing them away; preserve unknown meeting-settings
  payload and import-journal wrapper fields.
- [x] Prompt IDs, tags, body, revisions and use history; meeting records and
  relative artifact references; scheduled task IDs/references/history and
  meeting settings are preserved where schemas validate.
- [x] Standalone task source import remains unavailable unless its actual
  plugin identity, DB source/key/schema and payload are verified; unknown
  schema never falls back to an empty task list or guessed namespace.
- [x] Imported tasks remain paused and capture remains disarmed; imported
  helper paths are treated as metadata and are never executed automatically.
- [x] Unsupported or ambiguous source paths/schema/helper availability fail
  closed without partial imports; error messages do not expose prompt contents.
- [x] No real data is read or written by agent verification.

**Verification:**

- [x] Automated: synthetic temp-directory tests for preview, copy, backup
  validation, symlink/path escape, conflict, idempotency and interrupted copy.
- [x] Automated: synthetic SQLite tests for source schema/key validation and
  task/settings preservation, backup verification and conflicts; no live DB
  path.
- [x] Automated: native app tests cover restart recovery from partial Store
  writes, rejection of changed imported records, and caught-write rollback.
- [x] Automated: unknown imported task/Store-record fields fail before any
  native Store `Set`; journal wrapper metadata and settings payload fields
  survive a successful import.
- [x] Automated: preview/confirmation disclose that backups include the full
  selected database plus copies of selected Toolkit prompt/meeting files, and
  that meeting files may contain transcripts.
- [x] Automated: process mock confirms fixed executable/arguments, no shell,
  and only validated source/Toolkit target roots.
- [x] Security review: local file operations and process permission boundary.

**User validation cases (manual):**

- [ ] Setup: make a separate test copy of the old prompt/meeting directories
  and a synthetic/approved test database; never start with the live source.
  Steps: choose source and backup, run preview, review counts, import once,
  repeat preview/import.
  Expected: no writes before confirmation; preview lists counts without
  contents; backup includes the full selected database and the chosen Toolkit
  prompt/meeting files; backup succeeds; records appear once; source remains
  unchanged; repeat is reported as already imported.

**Results / evidence:**

- Synthetic SQLite/filesystem tests, app orchestration tests and UI disclosure
  tests passed in the final suite. Recovery checks cover cross-host restart,
  partial Store application, edited destinations, rollback failure, and
  concurrent preference edits. Unknown task/Store fields fail closed and
  unknown journal wrapper metadata is preserved. Read-only Explorer review
  findings were addressed; see history. If the original source cannot be
  recovered, no in-app abandon/reset route exists; the UI advises stopping and
  seeking maintainer help. Real-data import and Desktop Process launch remain
  unverified.

## Phase 4: Prompt and capture surfaces

### Task 016-05: Port scheduled, saved-prompt and meeting UI

**Description:** Rebuild the prompt manager/editor, scheduled prompt panel,
Saved Prompts picker/invocation, capture Settings and Reuniões panel using
native contributions and the local storage helper.

**Dependencies:** `016-02`, `016-04`

**Files or interfaces:** `gui/`, prompt/scheduled/capture domain modules,
`src/i18n.ts`, corresponding `tests/`, `DESIGN.md`.

**Acceptance criteria:**

- [x] Scheduled prompt list/editor, filters, scheduling behavior, execution
  history, saved-prompt references and retry states remain available at the
  baseline level; full editor/reference/variable/run-event parity is tracked
  in Task `016-09`.
- [x] Saved Prompt manager and picker preserve search/tag filtering, CRUD,
  use history, variable substitution and chat insertion behavior at the
  baseline level; canonical count/disclosure/empty-state parity is tracked in
  Task `016-09`.
- [x] Meeting Settings and Reuniões project panel preserve current implemented
  local records, saved-prompt references and project metadata at the baseline
  level; existing controller actions, helper health and egress disclosure are
  tracked in Task `016-11`.
- [x] Update 015 unimplemented live-capture capabilities remain gated; the
  migration does not imply they work.
- [x] UI uses native semantic theme/components and preserves `DESIGN.md`
  responsive, keyboard, focus, localization and state requirements.

**Verification:**

- [x] Automated: per-surface behavior-contract tests with synthetic data and
  mocked native services.
- [x] Automated: no legacy imports, style registrations, Solid GUI mounts or
  `.cjs` GUI build references remain in active package entry/docs.
- [x] Automated: `npm run typecheck` and prompt/capture focused test files.

**User validation cases (manual):**

- [ ] Setup: install only after separate approval; use a compatible Desktop
  and a test profile.
  Steps: validate scheduled and saved prompt create/edit/search/filter/use;
  picker variables; capture settings and project panel; test empty, retry,
  failure and denied-capability states.
  Expected: existing supported behavior and design hierarchy are retained;
  no capture starts unless its separate Update 015 gates are met.

**Results / evidence:**

- `npm test` and `npm run typecheck` passed; Desktop visual, keyboard/focus,
  theme and runtime behavior remain unverified and require owner-run validation.

### Task 016-09: Restore scheduled and saved-prompt lifecycle parity

**Description:** Complete the scheduled-prompt editor/list and Saved Prompt
manager/picker behaviors identified in the parity audit: required references
for new schedules, persisted per-task variables, legacy conversion/repair,
execution-event refresh and history context, plus the canonical Saved Prompt
count, disclosure and empty-state hierarchy.

**Dependencies:** `016-04`, `016-05`

**Files or interfaces:** `gui/prompt-meeting-ui.js`,
`gui/prompt-invocation-ui.js`, `gui/app-setup.js`,
`gui/runtime/scheduled-prompts/`, `gui/plugin.toml`, prompt UI tests.

**Acceptance criteria:**

- [x] New scheduled tasks require a valid Saved Prompt reference; existing
  legacy embedded-prompt tasks remain editable and can be converted without
  losing IDs, tags, schedule or history.
- [x] Editing a task preloads its saved-prompt reference and variable values;
  the editor renders every required variable, rejects blank required values,
  and persists the exact values under `promptRef.variables`.
- [x] A missing/dangling saved-prompt reference is named as unavailable and can
  be repaired by selecting a valid replacement or using the supported legacy
  conversion path; it is never silently replaced.
- [x] Scheduled run events trigger a coalesced panel reload and show persisted
  history with localized status/reason, time, destination session, and
  available prompt/revision context. The cross-half event contains no prompt
  body or transcript and the durable task history remains the source of truth.
- [x] The panel distinguishes total tasks from filtered results and no-match
  from empty-library state; refreshes do not overlap and history stays
  keyboard-operable and collapsed initially.
- [x] Switching between New and Edit keeps keyboard focus predictable and
  clearly communicates the changed form mode without stealing focus from
  unrelated controls.
- [x] Saved Prompt cards show a readable excerpt with a keyboard-operable
  disclosure for the full body, and the manager distinguishes total/filtered
  counts and empty/no-match states while retaining tag filtering, CRUD, use
  history, variable insertion and delete confirmation.

**Verification:**

- [x] Automated: native editor tests cover required prompt references, legacy
  embedded prompts, dangling-reference repair, variable prefill/validation/
  persistence and failed writes.
- [x] Automated: app/window event bridge tests prove run events invalidate the
  panel, stored history is reloaded, repeated events coalesce, and event data
  excludes prompt bodies/transcripts.
- [x] Automated: Saved Prompt tests cover total/filtered counts, excerpt and
  disclosure, no-match/empty states, localization and keyboard action semantics.

**User validation cases (manual):**

- [ ] Setup: use only synthetic schedules and Saved Prompts.
  Steps: create/edit a task with multiple variables, convert a legacy task,
  repair a missing reference, observe a run/history refresh, then filter and
  expand/collapse prompt cards.
  Expected: variables survive reload; invalid references are visible; run
  history updates without reopening the panel; counts, empty states and full
  body disclosure remain clear and localized.

**Results / evidence:**

- `npm test -- tests/native-gui-prompt-meeting-ui.test.ts
  tests/native-prompt-invocation.test.ts tests/native-scheduled-runtime.test.ts
  tests/native-app-setup.test.ts` — 4 files, 56 tests passed, exit 0. Tests
  cover required references and variable persistence/validation, legacy
  conversion and explicit dangling-reference repair, failed writes, persisted
  run history/context and coalesced event reload without prompt bodies or
  transcripts, collapsed/pressed history disclosure, Saved Prompt totals,
  filtered/empty states, excerpt/full-body disclosure and localized labels.
  Native labels are required in all nine locale JSON catalogs. Desktop keyboard
  focus/rendering remains unverified.

### Task 016-10: Restore safe automatic-cleanup schedule controls

**Description:** Restore the legacy report/auto schedule selector and per-
category opt-ins in native Storage Settings while retaining Update 013's
manual-preview gate, safe defaults, category eligibility, age floors and
per-run limits. Make the server own its preview-history gate so a client cannot
forge it through `scheduleWrite`.

**Dependencies:** `016-03`

**Files or interfaces:** `gui/provider-storage-ui.js`,
`src/storage-usage/{schedule.ts,server.ts,rpc.ts}`, storage UI/server tests.

**Acceptance criteria:**

- [x] Default schedule remains disabled/report-only with every category off.
- [x] Users can select report or auto mode and can enable/disable the weekly
  schedule; no cleanup executes directly from a Settings change.
- [x] Each category switch is labeled and exposes its selected state; it
  remains disabled with a localized reason until that category appears in a
  manual preview (`previewSeen[category]`).
- [x] Existing automatic schedules can be reviewed and edited instead of
  becoming permanently locked; unpreviewed categories stay ineligible.
- [x] `scheduleWrite` preserves server-owned `previewSeen` and `lastRunAt`
  from prior server state; only the manual preview handler can mark categories
  as previewed. A forged client `previewSeen: true` cannot opt in a category.
- [x] The server still enforces opted-in category, manual-preview history,
  stricter scheduled orphan floor, 20-item/2-GB caps, and report-only no-delete
  behavior. No new confirmation changes the already-approved Update 013
  category opt-in flow.

**Verification:**

- [x] Automated: native UI tests cover report/auto selection, enable/disable,
  category opt-ins, unpreviewed disabled state, persistence failure and
  loading/busy feedback.
- [x] Automated: storage schedule tests prove Settings changes do not execute
  cleanup; a forged preview flag is rejected/preserved; and the existing
  preview/floor/cap protections remain effective.

**User validation cases (manual):**

- [ ] Setup: test profile with synthetic storage data; do not run cleanup.
  Steps: review schedule defaults, perform a read-only preview, enable an
  eligible category and inspect the automatic-mode schedule.
  Expected: no real data is deleted; only previewed categories can be opted in;
  the scheduled run timing and selected categories are visible.

**Results / evidence:**

- `npm test -- tests/native-gui-provider-storage-ui.test.ts
  tests/storage-usage-server.test.ts tests/storage-schedule.test.ts` — 3 files,
  45 tests passed, exit 0. This covers safe defaults, editable report/auto
  schedules, weekly enable/disable, category preview gating, existing automatic
  schedules, no cleanup from Settings writes, preserved server-owned
  `previewSeen`/`lastRunAt`, forged/stale writes, report-only behavior, orphan
  floor and run caps. The UI lane's pre-fix run had 3 failing and 18 passing
  tests (exit 1); after the fix its focused command passed 22 tests (exit 0).
  Desktop rendering/manual behavior remains unverified.

### Task 016-11: Restore existing meeting settings and controller UI

**Description:** Port the existing arm/state, pause/stop/discard, helper-health,
transcript-egress and project-panel behavior through a native app-owned
MeetingCapture contract. Keep live-capture helpers and any dispatch not
implemented by Update 015 gated. The controller contract is a dependency on
the separately dedicated Update 015 work; do not duplicate its state machine
or edit Update 015 records in this session.

**Dependencies:** `016-04`, `016-05`, and a stable app-local controller
contract from the separately dedicated Update 015 session.

**Files or interfaces:** `gui/app-setup.js`, `gui/prompt-meeting-ui.js`,
`src/meeting-capture/contract.ts` only for interface reference,
meeting UI/app tests.

**Acceptance criteria:**

- [ ] The native Settings surface displays current capture/supervisor state and
  an armed/disarmed control wired to the controller's `setArmed` operation.
- [ ] Pause, stop and discard are wired only to the existing supervisor
  operations and remain disabled unless the controller reports the legacy
  recording/paused state; copy does not claim that these actions start capture
  or delete media.
- [ ] Helper health is displayed with a clear unavailable/pending/error state;
  imported helper paths are not executed during import or app startup, and
  this task does not broaden the fixed Process-helper boundary.
- [ ] The Settings surface includes the localized provider-egress disclosure
  and states that actual generation may remain unavailable when the existing
  dispatch seam reports `NOT_WIRED`.
- [ ] Editing any capture setting clears stale “saved” feedback; bulk speaker
  confirmation names the number of affected meetings and requires an explicit
  confirmation before applying to all of them.
- [ ] Helper-health display refreshes when the panel state is refreshed and
  does not imply that saving a path proves the helper is available.
- [ ] Existing project context, daily-register, meeting metadata and speaker-
  confirmation callbacks remain available; the legacy “Open” action is not
  described as a meeting viewer.
- [ ] The new native bridge does not start a UIA watcher, audio recorder, frame
  sampler, STT helper, or provider dispatch. The Update 015 live-capture gate
  remains explicit.

**Verification:**

- [ ] Automated: mocked controller contract tests cover settings/state reads,
  arm/pause/stop/discard transitions, busy/disabled states, helper-health
  pending/error and no helper execution on import/startup.
- [ ] Automated: meeting UI tests cover localized egress disclosure, panel
  project/register/meeting actions, and truthful “Open” behavior.

**User validation cases (manual):**

- [ ] Setup: test profile, mock/synthetic controller state; do not configure
  or run real helpers or capture devices.
  Steps: review armed and disarmed states, inspect the action enablement for
  idle/recording/paused states, review helper-health and provider disclosures,
  and use project metadata actions.
  Expected: only existing controller state is changed; no audio/screen capture
  or helper launch starts from this validation.

**Results / evidence:**

- Blocked on the separately dedicated Update 015 controller contract; no native
  bridge or live-capture helper is claimed until that dependency is reconciled.

### Task 016-12: Restore direct session-panel shortcuts

**Description:** Add direct native session-panel menu items for Scheduled
Prompts and Saved Prompts, distinct from the composer insertion command.

**Dependencies:** `016-05`

**Files or interfaces:** `gui/window-ui.js`, `gui/prompt-meeting-ui.js`,
session action tests and locale catalogs.

**Acceptance criteria:**

- [x] The session panel exposes localized shortcuts to the Scheduled Prompts
  panel and Saved Prompts manager with distinct labels/icons and stable order.
- [x] Saved Prompt insertion remains a separate command and is not substituted
  for opening its manager.
- [x] The menu items route the current session context where supported and do
  not alter existing Toolkit/provider/storage actions.

**Verification:**

- [x] Automated: native session-menu tests assert both destinations, ordering,
  localized titles, and no duplicate contribution/command IDs.

**User validation cases (manual):**

- [ ] Setup: compatible Desktop test profile.
  Steps: open the session action menu and select each prompt shortcut.
  Expected: the corresponding panel opens; the Saved Prompt insertion command
  remains separate.

**Results / evidence:**

- `npm test -- tests/native-window-actions.test.ts` — 1 file, 25 tests passed,
  exit 0. The session-menu regression asserts distinct IDs, stable ordering,
  localized catalog labels, icons and both panel destinations with the session
  context. It also checks that the Saved Prompt manager action is separate from
  insertion and does not duplicate a command ID. All nine catalogs define both
  new labels. Desktop menu behavior remains unverified.

## Phase 5: Reconciliation and delivery evidence

### Task 016-06: Reconcile docs, tests, and compatibility evidence

**Description:** Reconcile implementation with this plan, update user docs,
run the final repository checks after all writers finish, review package files
and diff, and record unverified Desktop/data conditions.

**Dependencies:** `016-03`–`016-05`, `016-07`–`016-12`

**Files or interfaces:** `README.md`, `docs/installation.md`,
`docs/development.md`, `docs/reusable-prompts.md`, `docs/meeting-capture.md`,
`DESIGN.md`, `tests/`, package files, `docs/updates/016-*`.

**Acceptance criteria:**

- [x] User docs explain the new GUI manifest, required capability consent,
  data import and local data location, Git hash versus SemVer, and unsupported
  or unverified Desktop versions accurately, and document the completed parity
  behaviors and limits.
- [x] Focused and full automated checks pass for the current reconciled local
  state; repeat them after blocked Task `016-11` is implemented.
- [x] Package dry-run/file list contains native GUI files and no ignored
  generated bundle dependency.
- [x] Final diff contains no unrelated changes or real user data.
- [x] No install, reload, publish, push, commit or live-data operation occurred.

**Verification:**

- [x] Automated: `npm test -- --maxWorkers=4`.
- [x] Automated: `npm run typecheck`.
- [x] Automated: native manifest/package validation replacing
  `npm run build:gui`.
- [x] Automated: `git diff --check`; inspect full final diff and `npm pack --dry-run`
  output without publishing.

**User validation cases (manual):**

- [ ] Setup: use a compatible installed Desktop only after separate
  installation/reload authorization; use a test profile and synthetic/copied
  data, never the live source.
  Steps: verify plugin appears active; accept/deny capabilities; review each
  migrated surface and Guided import; test supported sources, then confirm
  standalone task import reports unavailable.
  Expected: manifest loads; native surfaces render and preserve supported
  behavior; import is preview-first and sources remain intact.

**Results / evidence:**

- Final focused command:
  `npm test -- tests/native-window-actions.test.ts
  tests/provider-failover-decision.test.ts tests/provider-usage.test.ts
  tests/native-gui-prompt-meeting-ui.test.ts tests/native-prompt-invocation.test.ts
  tests/native-scheduled-runtime.test.ts tests/native-app-setup.test.ts
  tests/native-gui-provider-storage-ui.test.ts tests/storage-usage-server.test.ts
  tests/storage-schedule.test.ts tests/native-gui-surfaces.test.ts
  tests/native-window-integration.test.ts` — 12 files, 169 tests passed, exit 0.
  `npm test -- --maxWorkers=4` — 66 files passed, 753 passed, 1 skipped, exit 0.
  `npm run typecheck` — passed, exit 0. `npm run check:gui` — package test 2/2
  and GUI TypeScript check passed, exit 0. The final
  `npm pack --dry-run --json --ignore-scripts` check passed, exit 0: 66 files,
  including 28 GUI files, `gui/plugin.toml`, and `gui/window-ui.js`; neither
  obsolete GUI artifact is present. Dry-run package size: 323,054 compressed
  bytes / 1,362,342 unpacked bytes. No package was created or published.
  `git diff --check` — passed, exit 0. A trailing-whitespace scan of all 83
  modified/untracked paths passed, exit 0. The final diff/status inventory was
  reviewed; every changed path belongs to Update 016, and no real user data is
  included. Repeat final checks after blocked Task `016-11`.
- Desktop UI/rendering, actual host Process/Node behavior, and a real-data
  import were not run; remain user validation items. The standalone scheduler
  source remains intentionally unsupported. An unrecoverable pending source
  requires maintainer-assisted recovery; there is no in-app reset. No install,
  reload, commit, push, publish, or live-data operation occurred.

## Phase checkpoint: Native package and baseline migration

- [x] Native package entry, all in-scope surfaces, local import path and docs
  meet their original baseline acceptance criteria.

**Evidence and remaining work:**

- Native package/UI/local-helper changes are complete for local source.
  Desktop manifest
  loading, visual/runtime compatibility, host Process launch, and any
  real-data import remain user-run and unverified; standalone task import is
  intentionally unavailable pending source verification. The parity audit
  reopened Update 016. Tasks `016-07`–`016-10` and `016-12` now have local
  implementation evidence; `016-11` remains blocked on the Update 015
  controller contract.

## Final checkpoint

- [ ] All local-source acceptance criteria have evidence; manual Desktop
  checks remain explicitly unverified. Task `016-11` is the remaining local
  implementation gap.
- [x] Relevant documentation and update records are synchronized for the
  implemented tasks.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Current local-source evidence is recorded above, but Update 016 is not
  complete: Task `016-11` awaits the stable controller contract from Update
  015. After that task, repeat the final checks and update this checkpoint.
  Installed Desktop compatibility, visual/manual behavior, host Process
  launch, standalone source identity, and real-data import remain unverified
  and require owner-run validation. Provider refresh/reset/failover,
  scheduled-prompt variable/run events, automatic-cleanup Settings controls
  and preview-gate enforcement, Saved Prompt hierarchy, and session shortcuts
  have local implementation evidence. No active-package cutover was performed.
