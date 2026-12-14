# Execution Checklist — 005: Reusable Prompt Library and Invocation

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 0: Desktop compatibility gate (waived for source-only delivery)

### Task 005-00: Prove the invocation surfaces and profile isolation

**Disposition:** The user explicitly waived this gate and its `G01`–`G03`
criteria for source-only completion on 2026-12-13. The criteria were not run or
passed. This waiver permits completion of the source-only update but does not
establish or permit a Desktop/runtime compatibility claim.

**Original intended scope (not executed):** Use a throwaway Desktop prototype
targeting `2.5.1` and a synthetic in-memory template. Historical launch attempts
and isolation evidence are retained below. Do not launch Desktop under this
source-only delivery.

**Waived criteria (not passed):**

- `G01` — Waived by user for source-only completion; no UI gesture or host insert
  behavior is claimed.
- `G02` — Waived by user for source-only completion; slash collisions, drafts,
  attachments, route behavior, and Home management were not host-tested.
- `G03` — Waived by user for source-only completion; actual Desktop profile and
  prompt-path isolation remain unverified.

**Results / evidence:**

- Not run — plan revision only. The v2.5.1 source and installed SDK declarations
  were reviewed; no Desktop compatibility or runtime outcome has been proven.
- `opencode --version`: `opencode v2.5.0`, exit 0. This CLI version is not the
  Desktop host version.
- Read-only PowerShell process-file inspection: installed `OpenCode.exe` reports
  FileVersion `2.5.1`, ProductVersion `2.5.1.0`; `OPENCODE_DESKTOP_TEST_ROOT`
  was unset. No Desktop was launched.
- Read-only inspection of the installed packaged v2.5.1 host source by the
  explorer subagent found startup protocol registration that remains enabled
  for packaged builds even when `OPENCODE_DESKTOP_TEST_ROOT` is set; startup
  may inspect/remove an Electron shortcut outside that root. The test root is
  therefore insufficient as OS isolation.
- Static inspection of the installed v2.5.1 ASAR confirms the test root maps to
  `<root>\desktop` (`userData`), `<root>\session` (`sessionData`), and XDG
  data/config/cache/state directories before the instance lock. Candidate
  prompt path: `<root>\desktop\opencode-toolkit\prompts`. This mapping has not
  been runtime-verified.
- The installed app is a packaged `prod` build without its debug port/pipe;
  do not assume CDP is available. The suggested `Start-Process` command is only
  for a disposable Windows user/VM and was not executed.
- Gate paused before launch. No product code or user data was changed. Await a
  disposable Windows Sandbox/VM or explicit authorization of the host-level
  protocol/shortcut effects before continuing.
- User declined use of a VM or other environment and said real/fictitious test
  data need not be a concern. This does not itself authorize the distinct
  Windows protocol/shortcut side effects; the current-host launch remains
  paused pending explicit authorization.
- User then explicitly authorized launching the packaged Desktop 2.5.1 on the
  current Windows profile while accepting those protocol/shortcut effects.
  No launch has occurred yet. This does not authorize active plugin
  configuration changes, existing user-data access, or prompt dispatch.
- Launch attempt, with Desktop 2.5.1 and a unique test root: the app created
  `desktop`, `session`, `config`, `data`, `cache`, and `state` directories under
  the root; the main log reported version `2.5.1`. First-run onboarding selected
  a Documents workspace outside the root. The app was quit from its background
  notice before any probe or intentional workspace interaction. Its potential
  workspace access is unverified; do not reuse that route.
- Static inspection confirmed that onboarding's completion function calls
  recursive `makeDirectory` for the logged Documents path before recording
  completion. The first run may therefore have created a default-project
  directory outside the test root; whether it existed already is unknown. Do
  not inspect, open, or delete it. The user was informed. The packaged
  `OPENCODE_TEST_ONBOARDING=1` test path redirects Documents under a generated
  temp root but still runs onboarding.
- The launch inherited OpenCode environment-variable names from the agent
  process (`OPENCODE_CLIENT`, `OPENCODE_SESSION_ID`, `OPENCODE_TERMINAL`, and
  other `OPENCODE_*` variables). No values were printed. A relaunch must clear
  those overrides to prevent an active session/config/database from being
  reused. The first attempt did not load a probe plugin or run an invocation
  test; no source/product code or active plugin configuration was changed.
- Stop condition remains: do not open the default workspace or start `005-01`
  until the generated test-onboarding profile, explicit probe config, and
  provider denial are demonstrated at runtime.
- Temporary probe package and GUI bundle were created under a disposable temp
  directory; custom Vite build completed with exit 0 (`vite v7.3.8`, 4.54 kB
  bundle). A source scan confirmed the probe calls neither `session.prompt`
  nor `composer.send`. This is only a probe artifact, not product code or
  Desktop runtime proof.
- A follow-up launch with the test-onboarding flag was attempted after
  sanitizing inherited OpenCode/provider environment variables. It created a
  separate window; the generated root is
  `<TEMP>\opencode-onboarding-<generated-id>`. Its Desktop main log reports
  version `2.5.1` and `onboardingTest: true`; the renderer process command line
  uses that root's `desktop` directory as `--user-data-dir`. The onboarding
  log records its default project under that root's `documents` directory.
  The known disposable config directory points to the temporary probe config;
  runtime plugin loading remains unverified.
- Launch command summary: PowerShell cleared inherited `OPENCODE_*` names and
  listed provider-key variables, then set `OPENCODE_TEST_ONBOARDING=1` and
  `OPENCODE_CONFIG_DIR=<disposable probe config>` before
  `Start-Process -FilePath <packaged OpenCode.exe> -WorkingDirectory <synthetic
  temp workspace> -PassThru`. Shell command exit 0; the Desktop startup and
  onboarding log evidence is above. A process-metadata check confirmed the
  test renderer's `--user-data-dir` points into the generated root.
- A workspace inspection found no `opencode.json` or
  `.opencode/opencode.json[c]`; only the intentional synthetic
  `.opencode/commands/prompt.md` collision fixture is present. The config's
  `provider.use` deny policy matches the pinned v2.5.1 config schema
  (`node_modules/@opencode/schema/dist/config.d.ts`, lines 59–74); runtime
  enforcement has not been exercised. Do not claim an environment variable
  disables project config.
- The test window's owning PID is distinct from the existing app and its
  renderer command line points to generated temp `userData`. A screen capture
  was mistakenly attempted with `CopyFromScreen` before verifying which window
  owned the foreground; it captured the visible active profile rather than
  proving the test window's UI. That temporary image was immediately deleted
  and is not retained. No UI input, prompt insertion, prompt dispatch, or
  active-profile file/config change occurred. `SetForegroundWindow` returned
  false and the foreground owner remained another process, so no more UI
  capture or input is permitted until the user brings the isolated test window
  forward and its owning PID is rechecked.
- `SetForegroundWindow(<test-window-HWND>)` — Windows API returned `False`;
  the PowerShell check exited 0 and verified the foreground owner was not the
  test PID. No keyboard or UI automation input followed. The accidental image
  was removed with `Remove-Item -LiteralPath <temp-profile>\desktop\probe-window.png
  -Force`; a subsequent `Test-Path` check returned `False`.
- Documentation checkpoint: `git diff --check -- docs/updates/README.md
  docs/updates/005-reusable-prompt-library/plan.md
  docs/updates/005-reusable-prompt-library/execution.md
  docs/updates/005-reusable-prompt-library/history.md` — passed, exit 0
  (Git emitted only LF-to-CRLF working-copy warnings).
- Stop condition remains: no `005-01` until service/account isolation is
  demonstrated or the user explicitly authorizes access to the visible account
  metadata, and `G01`–`G03` are evidenced.
- After the user brought the test window forward, the foreground HWND owner was
  verified as the isolated test PID; its renderer command line still pointed
  to generated temp `userData`. A capture made only after that check showed an
  empty default session and the temp Documents project, but the UI also
  displayed provider/quota account labels of unknown origin. No label values
  were recorded, and no UI action, prompt insertion, or send was performed.
  This is evidence that Desktop `userData` isolation alone does not establish
  account/service isolation; G03 is not passed.
- The test-window screenshot was deleted and the isolated test process was
  closed; a follow-up process check confirmed PID `19508` was no longer
  running. Its disposable temp profile remains for evidence. Do not relaunch
  or inspect account data until a distinct local service/config is proven or
  the user gives explicit authorization for that metadata.
- Read-only Explorer inspection of the installed 2.5.1 bundle confirms that
  `probed:false` is the `Service.ensure` path, not proof that a new server was
  started; `ensure` can reuse a healthy compatible service registered in its
  service file. The logged port `28894` is the deterministic Windows default
  (`latest` channel: `49374` mapped to `28894`). Desktop packaged launch does
  not pass a distinct port, but the bundled CLI has `service set port`. Source
  refs: `app.asar!/out/main/desktop-DxLiX7Xy.js`, byte offsets 237848
  (`probe`/`discover`), 237977–238116 (`ensure` and isolated-only port
  arguments), and 240134 (logged `probed` value); `app.asar!/out/main/service-Cvpkkwh_.js`,
  offsets 2582 (registration path) and 6589–7621 (`discover`/`ensure` reuse);
  `resources/opencode-cli.exe`, offsets 179888512–179888753 (default port),
  179892839–179893448 (`service set port`), and 179903220 (service-mode port
  selection). This establishes a possible separation mechanism, not that the
  prior run reused the active service.
- Exact source review confirms `OPENCODE_CONFIG_DIR=C` makes the setter write
  `C\service.json`; it is separate from the registration file
  `<XDG_STATE_HOME>\opencode\service.json`. `service set port` reads/stops only
  the registration path resolved from its current state directory, then writes
  the config file atomically. `OPENCODE_TEST_ONBOARDING=1` leaves an explicit
  `OPENCODE_CONFIG_DIR` intact while creating a fresh generated XDG state root.
  Therefore a distinct configured port plus the generated fresh state root
  prevents discovery/reuse through the active service-registration file;
  source does not guarantee port availability or that Electron will acquire a
  second single-instance lock.
- Safe sequence: prepared a fresh disposable config directory `C` containing
  only the synthetic probe config and an empty temp state directory `T`; set
  `OPENCODE_CONFIG_DIR=C`, `XDG_STATE_HOME=T`, other XDG homes under `T`, and
  `OPENCODE_DB=:memory:`. Verified port `43127` was unbound and
  `T\opencode\service.json` absent, then ran the bundled
  `opencode-cli.exe service set port 43127`. Command exited 0 and wrote
  `C\service.json` with port `43127`; the state registration remained absent
  and the port remained unbound. Next launch with
  `OPENCODE_TEST_ONBOARDING=1`, the same `OPENCODE_CONFIG_DIR=C`, cleared
  inherited provider/session variables, and provider-use denial; verify from
  the new temp root's logs/process metadata that a separate CLI process owns
  port `43127` before any UI capture or interaction.
- Prelaunch command evidence: PowerShell created
  `<TEMP>\opencode-005-isolation-<generated-id>`, copied the synthetic
  `opencode.json`, cleared inherited `OPENCODE_*` and known provider-key
  variables, then invoked the installed bundled 2.5.1 CLI as
  `opencode-cli.exe service set port 43127` with
  `OPENCODE_CONFIG_DIR=<temp>\config\opencode` and
  `XDG_STATE_HOME=<temp>\state`. The CLI returned exit 0. The saved
  `<temp>\config\opencode\service.json` contains the requested port; the
  state registration was absent before and after; `Get-NetTCPConnection
  -LocalPort 43127` returned no rows before and after. This command did not
  launch a service or touch active config/state.
- Follow-up Desktop launch used `OPENCODE_TEST_ONBOARDING=1`,
  `OPENCODE_CONFIG_DIR=<the same disposable config>`,
  `OPENCODE_DB=:memory:`, and a sanitized inherited environment. Shell launch
  command exited 0. The new Desktop main log reported v2.5.1 and
  `onboardingTest: true`, and onboarding recorded its default project inside
  the generated temp Documents directory. However, the service-ready log
  still reported `http://127.0.0.1:28894`, not configured port `43127`;
  `Get-NetTCPConnection -LocalPort 43127` returned no rows and the generated
  root's expected `state\opencode\service.json` was absent. The app's renderer
  used generated temp `userData`; no UI capture or interaction occurred.
- The test process was terminated only after confirming its renderer command
  line referenced the generated temp root; `taskkill /PID 19296 /T /F` exited
  0, and a process search found no remaining command line referencing that
  root. Service separation remains unproven; do not access the UI or account
  metadata on a relaunch until the Desktop service-config path is understood.
- User selected the deferred-validation option: “Autoriza revisar o plano,
  implementar com testes automatizados e deixar o gate runtime explicitamente
  pendente; não alegarei compatibilidade visual validada.” This authorizes
  local source implementation and automated tests only. The previous Desktop
  service-port failure remains unresolved; there will be no further Desktop
  launch, UI/account inspection, or runtime compatibility claim in this task.
- Gate disposition: `005-00` is **deferred, not passed**. Keep `G01`–`G03`
  unchecked and required for eventual update completion. This explicit user
  decision permits Tasks `005-01`–`005-04` source work to proceed in this
  checkout; it does not waive later host validation or authorize installation,
  user-data access, or live prompt dispatch.
- Subsequent disposition (2026-12-13): the user explicitly waived `005-00`,
  `G01`–`G03`, and Desktop runtime evidence for source-only completion. This
  later decision supersedes the earlier requirement above. The gate remains
  unrun/unpassed, and no host compatibility claim is made.

## Phase 1: Markdown store and template rules

### Task 005-01: Implement the isolated prompt file store and template core

**Description:** Create a per-user Toolkit-managed Markdown library, front-matter
codec, validation, placeholder extraction and literal substitution. Serialize
library mutations and protect against stale edits and deletes.

**Dependencies:** Source implementation was authorized while Desktop
validation was deferred. The user later waived `005-00` for source-only
completion. No Desktop compatibility claim is made.

**Files or interfaces:** `src/reusable-prompts/core.ts`,
`src/reusable-prompts/main.ts`, `src/reusable-prompts/contract.ts`,
`tests/reusable-prompts-core.test.ts`, `tests/reusable-prompts-storage.test.ts`

**Acceptance criteria:**

- [x] `S01` — Temporary-store round trip, fresh-store reopen, UTF-8 Markdown and stable identity on rename.
- [x] `S02` — Validation of empty fields, normalized duplicate titles and concurrent duplicate creation.
- [x] `S03` — Per-file partial failure and static managed-root confinement against traversal and pre-existing symlinks/junctions where supported. Concurrent hostile same-user path replacement is an accepted residual, not a tested guarantee.
- [x] `S04` — Failed replacement retains original bytes; stale edit and delete reject without changing the newer revision.
- [x] `S05` — Repeated, escaped, invalid and case-sensitive markers; multiline and marker-like values.
- [x] `S06` — Source/tests confirm prompt bodies and values are not logged or persisted separately; invocation leaves template files unchanged.

**Verification:**

- [x] Focused reusable-prompt tests (see Task `005-04` for the exact final command).
- [x] Temporary directories and mocked filesystem failures; do not read or
  write the real user-data directory.

**Results / evidence:**

- Final focused command:
  `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts tests/reusable-prompts-main.test.ts tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts tests/reusable-prompts-invocation.test.ts tests/i18n.test.ts`
  — exit 0, 7 files passed, 69 tests passed, 1 skipped. The file-symlink
  case is skipped where the environment does not permit file-symlink creation.
- The isolated root-boundary regression was also run RED against a temporary
  vulnerable mkdir mutation (expected exit 1 because the external directory
  was created), then GREEN after restoring the hardened implementation:
  `npm test -- tests/reusable-prompts-storage.test.ts` — exit 0, 9 passed,
  1 skipped. No temporary mutation remains.

## Phase 2: Library management

### Task 005-02: Build the right-side prompt library panel

**Description:** Share the library editor between the right-side panel and
Settings. Add title search, a single tag filter, editor variable hints, and
loading, empty, no-results, failure, and confirmation behavior.

**Dependencies:** `005-01`

**Files or interfaces:** `src/reusable-prompts/ui/`,
`src/reusable-prompts/contract.ts`, `src/gui.tsx`,
`tests/reusable-prompts-ui.test.ts`

**Acceptance criteria:**

- [x] `M01` — Source registers the shared manager for the side panel and Settings and provides create/edit/delete actions; host availability and Home behavior are not asserted.
- [x] `M02` — Pure tests cover sorting and filters; source includes distinct loading, empty, no-results, and failure states.
- [x] `M03` — Source detects variables in first-occurrence order and preserves editor state after failed saves; source-contract tests cover these paths.
- [x] `M04` — Source routes deletion through confirmation and current-revision deletion; host dialog behavior is not asserted.

**Verification:**

- [x] UI/source-contract coverage is included in the final focused command under Task `005-04`.
- [x] Assert implementation structure and pure behavior through source tests, with
  mocked IPC and temporary files.

**Results / evidence:**

- Covered by the final focused command recorded under Task `005-01`: all
  reusable-prompt UI, registration, localization, store, and invocation tests
  pass. The UI-specific regression command also passed separately with 3 files
  and 35 tests.

## Phase 3: Invocation surfaces

### Task 005-03: Add Actions, `/prompt`, and shared variable flow

**Description:** Register the Actions-menu item, Toolkit slash-menu command,
and panel Use action. Share variable completion and insertion without sending.
The user's later request superseded the composer pill; do not register one.
Bind each invocation to its originating routing visit.

**Dependencies:** `005-01`, `005-02`

**Files or interfaces:** `src/reusable-prompts/ui/`,
`src/gui.tsx`, `tests/reusable-prompts-invocation.test.ts`

**Acceptance criteria:**

- [x] `I01` — The original pill requirement was superseded by the user's later request; source registers no reusable-prompts composer pill.
- [x] `I02` — Source registers the `/prompt` command and searchable picker; host slash selection, collisions, and raw Enter behavior are waived and unverified.
- [x] `I03` — Pure helpers/source contracts cover distinct required fields, whitespace validation, multiline values, and no-variable insertion.
- [x] `I04` — Source cancellation paths do not insert; successful insertion calls composer insertion/focus APIs. Host focus restoration is not asserted.
- [x] `I05` — Source uses the composer insertion API and contains no send/dispatch call on supported paths. Host text/attachment merge behavior is not asserted.
- [x] `I06` — Pure route guards and source contracts cover A→B, A→B→A, unsupported composer contexts, and cancellation without insertion.
- [x] `I07` — The existing Actions menu has a localized Saved prompts item that runs the existing `reusable-prompts-open` command; source registers no composer pill.

**Verification:**

- [x] Invocation/source-contract coverage is included in the final focused command under Task `005-04`.
- [x] Mock composer insertion and assert no session-send API is called for
  any invocation surface.

**Results / evidence:**

- Covered by the final focused command recorded under Task `005-01`: invocation
  and registration tests pass. Independent static UI review found no concrete
  blocker. Desktop behavior remains unverified.

## Phase 4: Integration and release evidence

### Task 005-04: Localize, document, and verify the feature

**Description:** Add complete localized copy, a durable feature spec, focused
and full automated checks. Desktop verification is waived for source-only
delivery and must not be represented as completed.

**Dependencies:** `005-01`, `005-02`, `005-03`

**Files or interfaces:** `src/i18n.ts`, `spec/SPEC-reusable-prompts.md`,
`spec/capability-map.md`, relevant tests and update records

**Acceptance criteria:**

- [x] `V01` — Locale coverage, durable spec, capability map, and user guide are present and tested/reviewed.
- [x] `V02` — Focused checks, full test suite, typecheck, and GUI build pass on the settled source. Desktop behavior, restart-in-host, visuals, and coexistence are explicitly unverified and waived.

**Verification:**

- [x] `npm test`
- [x] `npm run typecheck`
- [x] `npm run build:gui`
- [x] Desktop verification disposition recorded as user-waived, not performed or passed.

**Results / evidence:**

- `npm test` — exit 0, 23 files passed, 207 tests passed, 1 skipped.
- `npm run typecheck` — exit 0.
- `npm run build:gui` — exit 0; Vite 7.3.8 built
  `dist/gui-experimental.cjs` (241.14 kB) after the Actions-menu and modal
  accessibility follow-ups.
- After the source-only scope and documentation updates,
  `git diff --check` — exit 0; only LF-to-CRLF working-copy warnings.
- Desktop/runtime and visual verification was not run. The user explicitly
  waived `005-00` and `G01`–`G03` for source-only completion; they remain
  unverified and are not recorded as passed.

## Phase 5: Modal heading follow-up

### Task 005-05: Remove the duplicate picker heading

**Description:** Keep the host dialog's accessible title and description, but
hide the repeated picker heading from the dialog content.

**Dependencies:** `005-03`

**Files or interfaces:** `src/reusable-prompts/ui/invocation.tsx`,
`src/reusable-prompts/ui/register.tsx`, `tests/reusable-prompts-registration.test.ts`

**Acceptance criteria:**

- [x] `U01` — The `/prompt` dialog uses the host modal title/description once; the picker content omits its duplicate heading.

**Verification / evidence:**

- Regression test first failed before the implementation (`npm test --
  tests/reusable-prompts-registration.test.ts tests/reusable-prompts-ui.test.ts`
  — exit 1, expected the picker to suppress its heading).
- After the fix, the same focused command passed: 2 files, 20 tests.
- Latest focused run after the modal accessible-name adjustment:
  `npm test -- tests/reusable-prompts-registration.test.ts` — exit 0, 1 file,
  9 tests passed.
- Latest reusable-prompt and localization focused run:
  `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts
  tests/reusable-prompts-main.test.ts tests/reusable-prompts-ui.test.ts
  tests/reusable-prompts-invocation.test.ts tests/reusable-prompts-registration.test.ts
  tests/i18n.test.ts` — exit 0, 7 files, 72 passed, 1 skipped.
- `git diff --check` after the completion/status/history updates — exit 0; only
  LF-to-CRLF working-copy warnings.

## Phase 6: Actions menu and pill removal

### Task 005-06: Replace the saved-prompts pill with an Actions entry

**Description:** Remove the nonworking saved-prompts composer pill and its
compact picker. Add a localized Saved prompts item to the existing Actions
menu and have it dispatch the existing reusable-prompts command.

**Dependencies:** `005-03`, `005-05`

**Files or interfaces:** `src/gui.tsx`, `src/i18n.ts`,
`src/reusable-prompts/ui/register.tsx`, `src/reusable-prompts/ui/invocation.tsx`,
`src/reusable-prompts/ui/invocation.css`,
`tests/reusable-prompts-registration.test.ts`, `tests/i18n.test.ts`

**Acceptance criteria:**

- [x] `I01` — No saved-prompts composer pill is registered.
- [x] `I07` — Actions-menu item dispatches the existing command, with localized labels.

**Verification / evidence:**

- The regression tests failed before implementation (`npm test --
  tests/reusable-prompts-registration.test.ts tests/i18n.test.ts` — exit 1,
  2 expected failures: missing Actions-menu entry and untranslated label).
- After implementation, `npm test -- tests/reusable-prompts-registration.test.ts
  tests/i18n.test.ts` — exit 0, 2 files and 26 tests passed.
- Final focused run — exit 0, 7 files, 72 passed, 1 skipped.
- Final `npm test` — exit 0, 23 files, 207 passed, 1 skipped.
- Final `npm run typecheck` — exit 0.
- Final `npm run build:gui` — exit 0; Vite 7.3.8 emitted
  `dist/gui-experimental.cjs` (241.14 kB).
- Final `git diff --check` — exit 0; only LF-to-CRLF working-copy warnings.
- Desktop behavior for this latest Actions-menu build was not tested. The
  user's successful earlier command-bar invocation is user-reported only and
  does not validate this new menu path.
- Subsequent user report (2026-12-13): the user says all manual scenarios in
  the delivery response passed on the updated build: the reusable-prompt pill
  is absent; Actions opens the picker with one visible title and description;
  selecting a synthetic variable prompt inserts into the draft without
  sending; `/prompt` and side-panel Use still open the picker. This is
  user-reported validation, not an agent-run check. It does not establish the
  waived `G01`–`G03`, actual profile isolation, or broad visual/host
  compatibility.

## Phase checkpoint: Local library and invocation

- [x] `005-00` / `G01`–`G03` are explicitly waived for this source-only delivery; no host result is claimed.
- [x] Tasks `005-01` through `005-03` source criteria have evidence and focused tests pass.
- [x] The library is separate from the scheduled-prompts store and confines
  static filesystem paths to its Toolkit-managed user directory; the accepted
  concurrent path-replacement residual is documented.
- [x] Each source invocation route calls composer insertion only when its route guard passes and has no prompt-send call; host insertion behavior is unverified.

**Evidence and remaining work:**

- Source-only checkpoint is complete. `005-00` and `G01`–`G03` were waived by
  the user and were not run or passed; Desktop runtime behavior is unverified.
- Automated evidence: final focused run — 7 files, 72 passed, 1 skipped;
  full `npm test` — 23 files, 207 passed, 1 skipped; typecheck and GUI build
  passed. See Task `005-04` and follow-up tasks for exact commands and outcomes.

## Final checkpoint

- [x] All source-only required acceptance criteria have evidence.
- [x] Follow-up tasks `005-05` and `005-06` have source-contract evidence.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Source-only scope is complete. By explicit user decision, Desktop criteria
  `G01`–`G03` are waived for this delivery; they remain unverified and were not
  passed. Do not claim Desktop host or visual compatibility.
