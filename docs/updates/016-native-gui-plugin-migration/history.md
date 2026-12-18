# Update History — 016: Native OpenCode GUI Plugin Migration

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-17 — Native GUI migration identified and scoped

- **Status:** `pending` → `pending`
- **Phase / situation:** Planning completed from official current OpenCode
  documentation and repository inspection. The GUI is emitted in the legacy
  `.cjs` SDK format; full native rewrite and guided local-data import are
  planned. The local Desktop's runtime contract remains unverified.
- **Completed since prior entry:** Confirmed `plugin list` shows the same Git
  revision as repository `HEAD` (`f14eef7`), not a stale package copy. Root
  package version is `0.1.0`; the installed display is a Git revision because
  the configured source is `github:sandroneves/opencode-toolkit#main`.
  Confirmed current official GUI docs explicitly say the old
  `@opencode/plugin/gui` prebuilt `.cjs` export is ignored and require
  `gui/plugin.toml` plus CommonJS JavaScript. Inspected all current GUI domain
  entry points, local stores, server RPCs, data migration spec, design system,
  package metadata and tests. Created the technical plan and stable execution
  checklist.
- **Decisions / blockers:** Owner authorized migrating the full GUI. Owner
  selected a user-run, preview/backup/confirm import approach and approved
  manifest capabilities `process` and `server-write`. Keep local prompt/meeting
  data on the machine; do not route it through remote server RPC. Do not read
  or mutate real data, change global configuration, install, reload, publish,
  commit, or push. Exact Desktop product version/support is not established by
  `opencode --version` or `@opencode/plugin@2.5.1`.
- **Verification:** Read-only repository inspection. `opencode --version` →
  `v2.5.0`; `opencode plugin list` → Toolkit revision `f14eef7`; repository
  `HEAD` → `f14eef7`; root `package.json` and lockfile → `0.1.0`. Official
  references: `https://opencode.ai/docs/build/plugins/gui`,
  `https://opencode.ai/docs/build/plugins`,
  `https://opencode.ai/docs/plugins`, and native API contract reference
  `https://github.com/anomalyco/opencode/blob/dev/packages/desktop/crates/opencode-plugin-spec/docs/api.md`.
  No tests, installation, runtime GUI, or real-data operations run.
- **Next action:** Begin the authorized local implementation according to
  `execution.md`, preserve the current installation and real data, and
  transition this update to `in_progress`.

## 2026-12-17 — Local implementation authorized and started

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Phase 1 implementation begins after the conceptual
  plan, technical plan, stable checklist, and authorization boundary were
  recorded. The data import and native package are treated as safety-critical;
  no real data or installed copy is in scope.
- **Completed since prior entry:** Owner explicitly selected complete GUI
  migration, user-run guided import, and approved GUI capabilities
  `process` and `server-write`. Renamed the dedicated session to
  `Atualização 016 - Migração da GUI nativa - Em andamento`.
- **Decisions / blockers:** Proceed with local implementation and synthetic
  fixtures. Do not execute an import, install/update the active package,
  reload/restart Desktop, publish, commit, or push. Keep Desktop product
  compatibility unknown until user-run validation.
- **Verification:** Plan/checklist reviewed against current official GUI/API
  docs and current repository. `node --version` → `v24.15.0`;
  `node -e "try { require('node:sqlite'); console.log('node:sqlite available') } catch (e) { console.error(e.message); process.exit(1) }"`
  → `node:sqlite available`, exit 0. This confirms only the local Node runtime,
  not compatibility on the owner's Desktop or other supported Node versions.
  `git diff --check` on the planning-record changes passed, exit 0.
- **Next action:** Build and test the native package skeleton, then implement
  independent UI/data lanes without overlapping writes. Reconcile all writers
  before final repository verification.

## 2026-12-17 — Native package skeleton and safety review

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Phase 1 package work is underway. Server-backed UI,
  process/helper behavior, and legacy storage source discovery are separated
  into independent implementation/research lanes.
- **Completed since prior entry:** Added `gui/plugin.toml`, initial native
  CommonJS window/app entries, persistent store declarations, the native GUI
  package export, package file allowlist, JS contract typecheck config, and a
  focused manifest/package test. Aligned `@opencode/plugin` and
  `@opencode/client` at current registry version `2.6.2`; root package SemVer
  remains `0.1.0`. Updated the lockfile only for root and `@opencode/*`
  package records after npm's first lock refresh changed unrelated transitive
  entries.
- **Decisions / blockers:** Oracle review found that official docs do not
  guarantee `require.resolve`, `__dirname`, a Node executable on PATH, or
  direct file IO to `PluginDataDir`; Process does guarantee fixed program,
  args, stdin and no-shell semantics. The plan now uses a fixed helper loaded
  with relative CommonJS `require`, launched as immutable `node -e` source with
  user data on stdin, only if an isolated test proves Node is launchable;
  otherwise file operations fail closed. Oracle also found that
  `SPEC-scheduled-data-migration.md` requires deriving actual standalone
  plugin DB identity/schema/key rather than guessing. Task import is gated on
  source discovery; imported tasks remain paused and capture disarmed. Native
  Toolkit provider/storage RPCs must explicitly target `server: "local"`.
- **Verification:** `npm run check:gui` → passed, exit 0 (manifest/package
  test and `tsc --noEmit -p gui/tsconfig.json`, with empty initial halves).
  An earlier red test run failed as expected against the legacy
  `dist/gui-experimental.cjs` package export before the export was migrated.
  No UI runtime, Desktop, process-helper runtime, real data, or task DB was
  accessed.
- **Next action:** Reconcile the native window UI and local helper lanes and
  determine the documented/declared legacy storage source without inspecting
  any user database.

## 2026-12-17 — Legacy storage source verified from code

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Native package is underway; integrated legacy store
  source is now mapped from official source and repo declarations. The
  standalone scheduled plugin's source remains unknown.
- **Completed since prior entry:** Read-only Explorer review confirmed that
  legacy GUI `ctx.storage.store` is in Desktop
  `<Electron userData>/drafts.sqlite`, table `state(name,key,value,updated_at)`
  with primary key `(name,key)` and namespace `plugin.<id>`. The Toolkit server
  plugin's `ctx.storage` is a different server KV and is not this migration
  source. Repository source proves plugin ID `opencode-toolkit`, integrated
  task key `scheduled-tasks.v1` with `{tasks:[...]}`, and meeting settings key
  `meeting-capture.settings.v1` with `{settings:...}`.
- **Decisions / blockers:** User-run import will require explicitly selecting
  the actual Desktop DB, validating the exact table and keys, opening it
  read-only, and creating/verifying an online SQLite backup before import.
  The standalone `opencode-scheduled-prompts` implementation is absent; its
  ID/key/schema/payload cannot be inferred. Its import stays unavailable until
  authoritative source or explicit read-only discovery verifies identity.
  Imported task schedules remain paused and capture disarmed.
- **Verification:** Read-only repo and official source inspection only.
  Explorer references: `https://github.com/anomalyco/opencode/blob/v2.5.1/packages/desktop/src/main/plugin/storage.ts#L20-L31`,
  `https://github.com/anomalyco/opencode/blob/v2.5.1/packages/desktop/src/main/storage/schema.ts#L17-L28`,
  `https://github.com/anomalyco/opencode/blob/v2.5.1/packages/desktop/src/main/storage/index.ts#L20-L31`,
  `src/index.ts`, `src/scheduled-prompts/main.ts`,
  `src/scheduled-prompts/contract.ts`, `src/meeting-capture/main.ts`,
  and `src/meeting-capture/contract.ts`. No user database or real local data
  was accessed.
- **Next action:** Finish the synthetic helper implementation and wire its
  preview/backup/confirmation protocol into the native app/UI.

## 2026-12-17 — Review findings resolved and local source scope completed

- **Status:** `in_progress` → `completed`
- **Phase / situation:** Local native GUI and guided-import implementation,
  documentation, and automated verification are complete. Installed Desktop
  behavior and any import using real user data remain unverified.
- **Completed since prior entry:** Closed independent review findings for
  interrupted-import recovery, concurrent Store edits, unknown task and legacy
  Store fields, import-journal metadata, and recovery guidance. Rollback now
  restores only unchanged imported values and retains the pending journal when
  recovery is required. The localized UI allows retry only for the original
  fingerprint. If the original source is unavailable, there is no safe in-app
  reset; users are told to stop and seek maintainer help. Synchronized the
  registry, execution record, plan, migration spec, and user-facing docs.
  The package dry-run is 60,885 compressed bytes smaller than `HEAD`.
  Renamed the dedicated OpenCode session to
  `Atualização 016 - Migração da GUI nativa - Concluída`; the session tool
  returned and verified that exact title.
- **Decisions / blockers:** Complete the local source scope without installing
  or reloading Desktop, committing/pushing/publishing, or reading/writing real
  user data. Keep standalone scheduled-plugin import unavailable until its
  source identity and schema are verified. User-run Desktop/Process compatibility,
  visual/keyboard behavior, and test-copy/real-data import remain unverified.
  The Node path-based filesystem TOCTOU limitation remains documented.
- **Verification:** `npm test` — exit 1 when the default 68-worker fan-out
  caused timeouts in `tests/provider-usage.test.ts` and
  `tests/quota-adapters.test.ts`; both files passed individually. Repeated the
  full suite as `npm test -- --maxWorkers=4` — 68 files passed, 732 tests
  passed, 1 skipped, exit 0. `npm run typecheck` — passed, exit 0.
  `npm run check:gui` — package test 1/1 and GUI TypeScript check passed,
  exit 0. `npm pack --dry-run --json --ignore-scripts` — exit 0; 304,208
  compressed and 1,293,795 unpacked bytes across 65 files versus `HEAD` at
  365,093 / 1,432,946 bytes and 86 files. The native manifest and server entry
  are present; the legacy GUI source and `dist/` are absent. `git diff --check`
  and the full modified/untracked whitespace scan passed after this entry was
  written. No package was created or published.
- **Next action:** Owner may run the Desktop and synthetic/test-copy scenarios
  in `execution.md`; report any compatibility or recovery issue for a separately
  scoped follow-up. No agent-side local work remains for Update 016.

## 2026-12-17 — No-write regression evidence strengthened

- **Status:** `completed` → `completed`
- **Phase / situation:** A final independent review found an evidence gap in
  the unknown-field rejection tests, not an implementation defect. Local source
  scope remains complete; final checks were repeated after strengthening tests.
- **Completed since prior entry:** Unknown task and legacy Store-row tests now
  assert the write log is empty for all native data Stores and the journal
  before rejection. The no-safe-reset recovery limitation remains documented
  and localized; no implementation behavior changed.
- **Verification:** Focused no-write cases — 2 passed, exit 0.
  `npm run typecheck` — passed, exit 0. `npm test -- --maxWorkers=4` — 68 files
  passed, 732 tests passed, 1 skipped, exit 0. Earlier final checks remain valid:
  `npm run check:gui` passed; package comparison is −60,885 compressed bytes
  versus `HEAD`. `git diff --check` and the full modified/untracked whitespace
  scan are rerun after this entry is written.
- **Next action:** Optional owner-run Desktop/test-copy validation; no local
  implementation work remains unless new results require a separately scoped
  follow-up.

## 2026-12-17 — Remove retired GUI artifacts

- **Status:** `completed` (local cleanup follow-up; no status transition)
- **Phase / situation:** The user asked to remove the two remaining legacy GUI
  artifacts. A test audit found seven test files tied to `src/gui.tsx`; the user
  chose cleanup-only rather than expanding this change into a native behavior
  port.
- **Completed:** Deleted `src/gui.tsx` and tracked
  `dist/gui-experimental.cjs`; updated the native package test to assert both
  paths remain absent. Removed two entire legacy-only test files and the
  source-coupled assertions from the mixed tests, retaining independent helper,
  localization, and component coverage. Added an assertion for the native
  provider account count and corrected a stale source comment.
- **Decisions / remaining gaps:** No active native-package runtime behavior
  changed; the deleted legacy source and bundle were already outside the
  package allowlist. Source review did not find native equivalents
  for automatic quota failover/session-model routing or reset-event
  snapshot/notifications. The remaining native tests also do not establish
  parity for preset remount/model-catalog loading lifecycle. These remain
  requirements, not waived features, and are recorded in
  `spec/SPEC-provider-usage.md` for separate scoping.
- **Verification:** The new absence test was red before deletion (expected
  `false`, got `true`, exit 1), then
  `npx vitest run --environment node tests/native-gui-package.test.ts --reporter=verbose`
  passed after deletion (2 tests, exit 0). Focused final command:
  `npm test -- tests/provider-usage-panel.test.ts tests/provider-usage-settings.test.ts tests/provider-usage-reset.test.ts tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts tests/native-window-actions.test.ts tests/native-gui-surfaces.test.ts tests/native-gui-prompt-meeting-ui.test.ts tests/native-prompt-invocation.test.ts tests/native-app-setup.test.ts tests/native-gui-package.test.ts`
  — 11 files, 118 passed, exit 0. `npm test -- --maxWorkers=4` — 66 files, 717 passed,
  1 skipped, exit 0. `npm run typecheck` — passed, exit 0.
  `npm run check:gui` — package test 2/2 and GUI TypeScript check passed,
  exit 0. The final package dry-run remained 304,208 compressed bytes /
  1,293,795 unpacked bytes / 65 files, −60,885 compressed and −139,151
  unpacked bytes versus `HEAD`; exit 0. `git diff --check` and the full
  modified/untracked whitespace scan were rerun after this entry was written.
  No install, reload, real-data operation, commit, push, or publish occurred.
- **Next action:** Owner-run Desktop/test-copy validation remains optional;
  scope the provider-usage parity gaps separately before claiming full feature
  parity.

## 2026-12-17 — Reopen Update 016 for complete behavior parity

- **Status:** `completed` → `pending`
- **Phase / situation:** Planning resumed within Update 016 after the owner
  clarified: “eu preciso que a migração seja completa, nenhuma funcionalidade
  deve ser apagada se ainda não tiver sido migrada, mas se já tiver pode apagar,
  mas no fim quero que 100% seja migrado.” The owner confirmed this belongs in
  the current update, not a new numbered update.
- **Decision:** Agree. Update 016's original scope already includes provider
  failover controls and all currently implemented GUI flows; the provider usage
  spec explicitly says the discovered failover/model-routing, preset lifecycle,
  and reset-notification gaps are requirements, not waived features. Keep this
  update pending while the remaining legacy/native behavior inventory and
  checklist are reconciled. Do not retire any implementation or its behavior
  tests until equivalent native behavior and regression coverage are present.
  Update 015's separately gated, not-yet-implemented live-capture capabilities
  remain outside this update.
- **Verification:** Documentation-only status/scope correction; no source
  implementation or tests have run in this checkpoint.
- **Next action:** Complete the parity audit, amend the execution checklist, and
  then resume authorized local implementation in this same Update 016 session.

## 2026-12-18 — Reconcile parity checklist and resume implementation

- **Status:** `pending` → `in_progress`
- **Phase / situation:** The legacy/native behavior inventory is mapped to
  stable tasks. Authorized local parity implementation has resumed in this
  dedicated Update 016 session.
- **Completed since prior entry:** Reconciled the read-only Designer and
  Explorer audits into plan and checklist Tasks `016-07`–`016-12`: provider
  refresh/reset/model-catalog lifecycle; automatic and manual failover; prompt
  references, variables, run events and Saved Prompt hierarchy; report/auto
  storage controls; existing meeting controller UI; and prompt session-menu
  shortcuts. Added a specific server-side `previewSeen` integrity criterion
  after source inspection found that `scheduleWrite` preserves `lastRunAt` but
  currently trusts the client-supplied preview flags. The plan now records the
  no-forged-preview requirement and test. Clarified that live capture remains
  part of the broader objective but is handled in the separate Update 015 chat.
- **Decisions / blockers:** Keep Update 016 `in_progress` while unblocked
  parity tasks proceed. Do not combine 015 and 016 or duplicate capture logic.
  Task `016-11` waits on the separate 015 app-local controller contract;
  unrelated tasks continue. Preserve Update 013's safe defaults and category
  opt-in flow while hardening preview-state ownership. No install/reload,
  real-data operation, commit, push or publish.
- **Verification:** Read-only source/API/design review and plan/checklist
  reconciliation. No implementation tests run in this planning checkpoint.
  The actual session title was renamed to
  `Atualização 016 - Migração da GUI nativa - Pendente` on reopening and then
  to `Atualização 016 - Migração da GUI nativa - Em andamento` when execution
  resumed; the rename tool returned both exact titles. The registry, plan and
  history now record the in-progress state.
- **Next action:** Start with provider refresh/reset/preset lifecycle and
  storage preview-gate integrity, then continue other unblocked parity tasks.

## 2026-12-18 — Restore native provider refresh and reset lifecycle

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Task `016-07` is implemented in the native window and
  provider Settings modules. Remaining parity tasks are still open; Update 016
  has not reached final verification.
- **Completed since prior entry:** Added per-server quota refresh polling,
  coalesced session-activity refreshes, immediate credential-change refresh,
  lifecycle cleanup, persisted reset snapshots scoped by server/account,
  localized reset notices, a manual refresh control in loaded provider
  Settings, and exact host-catalog model revalidation across Settings view
  remounts. Added synthetic tests for stale-data retention, refresh timing,
  no-overlap behavior, cross-server snapshot retention, notice privacy and
  model-catalog changes. Updated the README and Task `016-07` evidence.
- **Decision:** The owner resolved the conflict between the 016-03 app-local
  wording and existing session-scoped provider behavior in favor of preserving
  the owning session server for quota reads and credential activation.
  Provider Settings/analytics and storage operations remain explicitly local;
  event-driven quota refreshes use the event's server key. The plan and
  checklist now reflect this split.
- **Verification:** `npm test -- tests/native-window-actions.test.ts
  tests/native-gui-surfaces.test.ts tests/native-window-integration.test.ts
  tests/native-gui-provider-storage-ui.test.ts` — 4 files, 37 tests passed,
  exit 0. The settings lane separately passed
  `npm test -- tests/native-gui-provider-storage-ui.test.ts` — 19 tests
  passed, exit 0. Full-suite/type/package checks are still pending after the
  remaining implementation. No Desktop/runtime validation, install, reload,
  real-data operation, commit, push, or publish was performed.
- **Next action:** Implement Task `016-08` automatic failover and manual
  session-model recovery, then continue the unblocked prompt, cleanup and
  shortcut tasks. Keep `016-11` dependent on the separate Update 015 controller
  contract.

## 2026-12-18 — Restore safe cleanup controls; parity lanes under review

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Task `016-10` is implemented and has focused UI/server
  regression evidence. Tasks `016-08` and `016-09` have implementation tests
  passing, but reviewer follow-up is correcting untranslated native strings in
  the JSON catalogs. Task `016-12` remains unimplemented; `016-11` remains
  dependent on the separate Update 015 controller contract.
- **Completed since prior entry:** Restored report/automatic schedule mode,
  weekly enablement and per-category opt-in controls in Storage Settings. The
  UI keeps safe defaults, gates category choices on server-owned manual-preview
  history, and does not execute cleanup on Settings writes. Server schedule
  writes retain authoritative `previewSeen` and `lastRunAt`; forged/stale
  client values remain rejected or ignored. Existing policy limits were not
  changed.
- **Verification:** The cleanup UI lane's RED
  `npm test -- tests/native-gui-provider-storage-ui.test.ts` had 3 failing and
  18 passing tests (exit 1); after implementation the same command passed 22
  tests (exit 0). Parent integrated verification
  `npm test -- tests/native-gui-provider-storage-ui.test.ts
  tests/storage-usage-server.test.ts tests/storage-schedule.test.ts` passed 3
  files / 45 tests, exit 0, covering safe defaults, preview gating, forged and
  stale schedule writes, report-only behavior, the orphan floor and run caps.
  Desktop rendering/manual behavior remains unverified. No cleanup, install,
  reload, real-data operation, commit, push or publish occurred.
- **Review finding:** Prompt and provider-account UI tests exposed missing
  localized keys in the nine native JSON catalogs. The affected implementation
  lanes are correcting those catalog gaps and adding catalog assertions before
  their behavior tasks are considered reconciled.
- **Next action:** Complete the locale-catalog follow-ups in the existing
  `016-08` and `016-09` lanes, rerun their focused tests, then implement
  `016-12`. Preserve the `016-11` dependency on Update 015.

## 2026-12-18 — Reconcile failover, prompt parity, and session shortcuts

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Tasks `016-07`–`016-10` and `016-12` have local
  implementation evidence and focused tests. Task `016-11` remains blocked on
  the stable controller contract in the separate Update 015 session; repeat
  final checks after it is implemented.
- **Completed since prior entry:** Added provider-account action feedback and
  the supplemental prompt lifecycle strings to all nine native locale JSON
  catalogs without changing `src/i18n.ts`. Added localized Scheduled Prompts
  and Saved Prompts manager shortcuts to the native session action menu; the
  Saved Prompt insertion command remains distinct. Updated the README and
  task records. Independent read-only review of Task `016-12` reported no
  findings.
- **Verification:** The final focused command
  `npm test -- tests/native-window-actions.test.ts
  tests/provider-failover-decision.test.ts tests/provider-usage.test.ts
  tests/native-gui-prompt-meeting-ui.test.ts
  tests/native-prompt-invocation.test.ts
  tests/native-scheduled-runtime.test.ts tests/native-app-setup.test.ts
  tests/native-gui-provider-storage-ui.test.ts
  tests/storage-usage-server.test.ts tests/storage-schedule.test.ts
  tests/native-gui-surfaces.test.ts tests/native-window-integration.test.ts`
  passed 12 files / 169 tests, exit 0. The first integrated attempt exposed
   obsolete test expectations for the new menu count, a test fixture that passed
   a session ID without mocking the corresponding session, and request ordering
   after the failover-policy read; only fixtures/assertions were corrected. The
   final full suite
  `npm test -- --maxWorkers=4` passed 66 files / 753 tests with 1 skipped,
  exit 0. Its first run found a stale static-source assertion in
  `tests/provider-usage-summary.test.ts`; the assertion was updated to include
  the current routed-session argument, and the focused file passed 6 tests,
  exit 0. `npm run typecheck` passed, exit 0; `npm run check:gui` passed
  (package test 2/2 plus GUI TypeScript check), exit 0. The package dry-run
  passed, exit 0: 66 files including 28 GUI files, manifest and native window;
  neither obsolete GUI artifact is included. `git diff --check` and a
  whitespace scan of 83 modified/untracked paths passed, exit 0. No package
  was created or published.
- **Limitations / authorization:** Task `016-11` remains unimplemented pending
  Update 015. Desktop rendering/keyboard behavior, host Process/Node behavior,
  and real-data import remain unverified. No installation, reload, live
  provider call, real-data operation, commit, push or publish occurred.
- **Next action:** Reconcile the Update 015 controller boundary, implement
  Task `016-11` in this session only after that contract exists, then repeat
  Task `016-06` final checks. Keep Desktop and real-data validation explicitly
  owner-run and unverified.
