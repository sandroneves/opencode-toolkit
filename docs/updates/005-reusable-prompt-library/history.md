# Update History — 005: Reusable Prompt Library and Invocation

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-13 — Plan registered

- **Status:** `None` → `pending`
- **Phase / situation:** Product scope recorded; implementation has not started.
- **Completed since prior entry:** Reserved update ID `005`; created the plan,
  execution checklist, and initial history; added the registry row.
- **Decisions / blockers:** User confirmed a personal, cross-conversation
  library with one `.md` file per prompt, YAML front matter for title/tags,
  required `{{name}}` text fields, multiple free-form tags, alphabetical
  ordering, unique titles, a compact pill menu, `/prompt` picker, and a
  right-side manager. Selecting a prompt inserts into the current composer
  without sending. Before implementation, verify file-path and GUI API support
  against the pinned OpenCode package.
- **Verification:** `python C:\Users\sandr\.config\opencode\skills\tlc-plan\scripts\lessons.py --root . list --status confirmed` — no confirmed lessons, exit 0. Repository records and current source were inspected; no source code was changed.
- **Next action:** Begin Task `005-01` when implementation is requested. Do not alter scheduled-prompt data or send prompts during verification.

## 2026-12-13 — Review recommendations approved and incorporated

- **Status:** `pending` → `pending`
- **Phase / situation:** Revised plan approved; Desktop compatibility is not yet proven.
- **Completed since prior entry:** Read the three update records and reviewed
  the installed `2.5.1` GUI declarations and versioned host sources. Updated
  the plan, checklist, and registry row after user approval.
- **Decisions / blockers:** Added `005-00` before storage work. Cancel on
  route change instead of targeting a background composer. Keep `/prompt` as
  a selected menu entry, document native draft consumption, and test a
  fallback name if there is a collision. Added Settings management outside
  chats, title search and a single tag filter, multiline/literal variables
  and editor hints, isolated Markdown storage, and stale mutation checks.
  Kept favorites, draft-to-template and bulk import/export as follow-up
  candidates. No source work was authorized by this approval.
- **Verification:** Read-only compatibility review; no Desktop runtime,
  build, or implementation tests run.
- **Next action:** Begin Task `005-00` when implementation is requested.

## 2026-12-13 — Authorized execution begins

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Task `005-00`, Desktop compatibility and isolation
  gate; product implementation has not started.
- **Completed since prior entry:** User explicitly requested completing any
  remaining plan work and then initiating implementation. The current session
  title was changed to `Atualização 005 - Biblioteca de prompts reutilizáveis - Em andamento`; the rename operation returned that exact title.
- **Decisions / blockers:** User authorization: “Caso plano teórico. e o
  técnico dela não estejam prontos, conclua na sequência você pode dar iniciar
  a implementação.” The conceptual and technical records are complete, so
  authorized execution begins at the existing mandatory compatibility gate.
  This does not authorize changing active Desktop configuration or using real
  user data. No product implementation may begin until `005-00` is evidenced.
- **Verification:** Session rename returned the required title. Environment
  feasibility research is read-only and pending; no Desktop launched, no
  product code changed, and no user data accessed.
- **Next action:** Verify a safe way to prove Desktop/profile isolation for
  `005-00`; stop before launch if disposable isolation cannot be demonstrated.

## 2026-12-13 — Desktop gate paused for OS-level isolation

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Task `005-00` paused before launch; the packaged
  Desktop host can modify Windows protocol/shortcut state outside the data root.
- **Completed since prior entry:** Confirmed installed `OpenCode.exe`
  FileVersion `2.5.1`, ProductVersion `2.5.1.0`; inspected the host startup
  behavior read-only. No Desktop process was launched by this task.
- **Decisions / blockers:** `OPENCODE_DESKTOP_TEST_ROOT` isolates app data but
  does not prevent packaged startup from registering the `opencode://`
  protocol and possibly inspecting/removing a shortcut outside that root.
  Do not launch on the working Windows profile without separate explicit
  authorization. Safer options are a disposable Windows Sandbox/VM or a
  non-packaged 2.5.1 host with protocol registration disabled and its
  isolation verified. No product code may be changed until `005-00` passes.
- **Verification:** `opencode --version` → `opencode v2.5.0`, exit 0 (CLI,
  not Desktop); PowerShell process executable version inspection → FileVersion
  `2.5.1`, ProductVersion `2.5.1.0`; no process launched. Packaged startup
  behavior came from read-only inspection of the installed v2.5.1 host bundle;
  runtime side effects were not tested.
- **Next action:** Ask the user for a disposable Windows Sandbox/VM or explicit
  authorization of the described host-level side effects; resume `005-00`
  only after isolation/authorization is established.

### Additional gate evidence

- **Evidence:** Read-only ASAR inspection reports the Desktop test root redirects
  `userData`, `sessionData`, and XDG paths under the root before the lock, but
  does not prevent packaged OS-level startup behavior. Packaged startup
  registers `opencode://` regardless of the test-root setting and may inspect
  or remove a conflicting Electron shortcut outside it. The installed `prod`
  build does not expose its debug port/pipe, so CDP cannot be assumed.
- **Limitations:** Inspection only; no launch, protocol registration, shortcut
  operation, runtime profile check, or UI test was performed. The exact
  isolated launch command remains unexecuted and is suitable only inside a
  disposable Windows user/VM.
- **Next action:** Obtain the disposable Windows environment or separate
  authorization for the packaged host's named OS-level side effects.

## 2026-12-13 — Isolation findings confirmed

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** `005-00` is paused before launch: the packaged host may change Windows protocol/shortcut state outside the test root.
- **Completed since prior entry:** Confirmed static test-root mapping to
  `<root>\desktop` (`userData`), `<root>\session` (`sessionData`), and XDG
  paths; confirmed the installed app is a packaged `prod` build without a
  debug port/pipe. The required Desktop UI behaviors have not been tested.
- **Decisions / blockers:** `OPENCODE_DESKTOP_TEST_ROOT` is not an OS sandbox.
  The safe next environment is a disposable Windows Sandbox/VM or a verified
  non-packaged host. The working Windows profile must not be used to launch the
  packaged host unless the user separately authorizes its protocol/shortcut
  side effects.
- **Verification:** Explorer's read-only inspection of the installed v2.5.1
  bundle completed with exit 0; no Desktop, CLI, UI, network, or write
  operation was performed by that inspection.
- **Next action:** Provide a disposable Windows Sandbox/VM or authorize the documented host-level side effects before resuming `005-00`; do not start `005-01` yet.

## 2026-12-13 — User declined alternate environment

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** `005-00` is paused before launch while awaiting authorization for the packaged host's possible Windows protocol/shortcut changes.
- **Completed since prior entry:** User clarified that they do not want another VM/environment and that test data may be real or fictitious.
- **Decisions / blockers:** The remaining blocker is not data realism. The packaged Desktop 2.5.1 launch itself can register `opencode://` in the current Windows profile and may inspect/remove an Electron shortcut outside the test root. The user's response does not explicitly authorize those OS-level side effects. Do not launch until they are expressly approved.
- **Verification:** No new command or runtime test. No Desktop launch, file write, user-data access, or product-code change.
- **Next action:** Get explicit authorization to launch Desktop 2.5.1 in the current Windows profile; then complete `005-00` before starting `005-01`.

## 2026-12-13 — Current-host launch authorized

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Current-host launch for `005-00` is explicitly authorized; the isolated UI probe has not yet launched.
- **Completed since prior entry:** User explicitly approved the packaged
  OpenCode Desktop 2.5.1 launch in the current Windows profile after the
  protocol/shortcut effects were explained.
- **Decisions / blockers:** Authorization: “Sim, autorizo” to launching with
  `OPENCODE_DESKTOP_TEST_ROOT`, accepting possible `opencode://` registration
  and inspection/removal of an Electron shortcut outside the temporary root.
  Keep all app data in the temporary root and use synthetic prompt data.
  Authorization does not extend to active plugin configuration, existing user
  data, or prompt dispatch.
- **Verification:** No launch or code change yet.
- **Next action:** Build the temporary UI probe, launch Desktop with the
  isolated root, verify that the app data is confined there, and exercise
  `G01`–`G03` without sending prompts.

## 2026-12-13 — First isolated-profile launch stopped before probe

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** First test-root launch created isolated Desktop data,
  but onboarding selected a Documents workspace outside it; the host was quit
  before any probe.
- **Completed since prior entry:** Launched the installed packaged Desktop
  2.5.1 with a newly created `OPENCODE_DESKTOP_TEST_ROOT`. The app main log
  reported version `2.5.1` and created Desktop/session/config/data/cache/state
  directories under the root. The application was exited using its Quit action.
- **Decisions / blockers:** First-run onboarding chose a default workspace under
  the user's Documents path, outside the test root. Its log also reported
  starting the first-launch draft. It is unknown whether the server accessed
  any workspace files; none were intentionally read by this task. Do not repeat
  that route. The PowerShell launch environment inherited `OPENCODE_*` variables
  from the agent process, including `OPENCODE_CLIENT`, `OPENCODE_SESSION_ID`,
  and `OPENCODE_TERMINAL`; names only were inspected, values were not printed.
  Clear all inherited OpenCode overrides except the test-root variable, and
  launch against an empty workspace under the root before probing the UI.
- **Verification:** The first run confirms the app's own Desktop data and
  session directories were created under the unique test root; the profile
  mapping is not yet sufficient to prove CLI config/database isolation or
  workspace isolation. Desktop 2.5.1 main log and test-root onboarding log
  were inspected. No probe plugin was loaded, no prompt was inserted or sent,
  and no product source or active plugin configuration was changed.
- **Next action:** Determine the supported temp-workspace launch path and
  isolated plugin configuration; clear inherited `OPENCODE_*` values before
  any relaunch. Do not open the default Documents workspace or start `005-01`.

## 2026-12-13 — Test-onboarding path and possible Documents write identified

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** First launch may have created the default project
  folder in real Documents; subsequent probe will use packaged test-onboarding
  mode with generated temp data and an explicit temp config.
- **Completed since prior entry:** Read-only source inspection of the installed
  2.5.1 bundle confirmed that `OPENCODE_TEST_ONBOARDING=1` creates a generated
  temp root, redirects Electron's Documents path into it, and sets the CLI DB
  to `:memory:`. It takes precedence over and ignores
  `OPENCODE_DESKTOP_TEST_ROOT`. Also confirmed that first-run onboarding still
  recursively creates its default project folder under the selected Documents
  path.
- **Decisions / blockers:** The first run's logged Documents path may have been
  created by onboarding; whether it existed already is unknown. Do not inspect,
  open, or delete the path. The user was informed. Future testing uses the
  packaged test-onboarding mode, with a known disposable `OPENCODE_CONFIG_DIR`,
  project config disabled, all inherited OpenCode session/client overrides
  cleared, and provider use denied.
- **Verification:** Explorer statically inspected `app.asar`; exact source
  locations are recorded in its result: `out/main/index.js` local byte 2,827
  for `OPENCODE_TEST_ONBOARDING`, and
  `out/main/desktop-DxLiX7Xy.js` local bytes 178,598–178,865 for Documents
  path and recursive directory creation. No real Documents path was inspected.
  A temporary GUI probe bundle built successfully with Vite 7.3.8, exit 0,
  size 4.54 kB; source scan found no session-prompt or composer-send call.
  A second launch with test-onboarding mode briefly created a window, but no
  logs appeared under `OPENCODE_DESKTOP_TEST_ROOT`; exact generated root and
  runtime outcome remain unverified.
- **Next action:** Resolve the test-onboarding launch's generated root and
  explicit config path, then verify `005-00` without touching the real
  Documents path. Do not start `005-01` until the gate has evidence.

## 2026-12-13 — Test profile confirmed; UI access paused on focus mismatch

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The packaged 2.5.1 test-onboarding profile and its
  Documents location are isolated under generated temp storage. UI probing is
  paused because safe foreground ownership could not be established.
- **Completed since prior entry:** Relaunched after clearing inherited
  `OPENCODE_*` variables and known provider credential variables, setting only
  `OPENCODE_TEST_ONBOARDING=1` and the disposable `OPENCODE_CONFIG_DIR`.
  Desktop logs report `version: 2.5.1` and `onboardingTest: true`; the renderer
  command line uses the generated root's `desktop` directory as `userData`;
  onboarding records the default project under that root's `documents`
  directory. The probe config contains the synthetic plugin, collision
  command, and `provider.use` deny policy. The test workspace has no project
  configuration file; it contains only the deliberate synthetic command
  fixture.
- **Decisions / blockers:** A screen capture was mistakenly taken using
  `CopyFromScreen` before confirming foreground ownership. It recorded the
  visible active profile rather than the test window, so the temporary capture
  was deleted immediately and is not retained. No UI input, prompt insertion,
  prompt dispatch, or active-profile file/config change occurred. The test
  process and renderer are isolated by their temp paths, but Windows refused
  `SetForegroundWindow` and the foreground owner remained another process.
  Do not capture or interact further until the user brings the isolated window
  to the foreground and its PID is verified.
- **Verification:** Desktop main log under the generated temp root reports
  `2.5.1`, `onboardingTest: true`, and the CLI staged under that root;
  onboarding log records a default project inside temp `documents`. Renderer
  process metadata confirms `--user-data-dir` is under the generated root.
  The temporary config file exists and the pinned config schema declares
  `provider.use` with `deny` (local schema lines 59–74). Runtime plugin
  activation, runtime provider-policy enforcement, all UI surfaces, and
  candidate storage-path UI evidence remain unverified. The earlier
  `OPENCODE_CONFIG_PROJECT_DISABLE` setting was not relied on; isolation is
  instead supported by the workspace having no project config file.
- **Next action:** Ask the user to bring the test window (standalone title
  `OpenCode`, distinct from the existing titled session) to the foreground.
  Recheck that the foreground HWND belongs to the isolated test PID before
  taking any screenshot or sending UI input. Do not start `005-01` until
  `005-00` passes.

## 2026-12-13 — Foreground test window exposed account metadata; gate paused

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The test window was safely foregrounded, but rendered
  provider/quota account labels of unknown origin. The isolated app was closed;
  no product implementation has started.
- **Completed since prior entry:** The user brought the standalone test window
  forward. A foreground-owner check confirmed the window belonged to the test
  process, whose renderer still used generated temp `userData`. The correct
  screenshot showed the isolated default project and an empty session, but also
  provider/quota account labels. The screenshot was deleted and the test
  process was closed; a follow-up process check confirmed PID `19508` stopped.
- **Decisions / blockers:** The labels were not transcribed into the record.
  Their source is unknown, so the generated Desktop profile does not prove
  isolation of the local CLI service/config or account metadata. No UI action,
  prompt insertion, prompt dispatch, or change to active files/config occurred.
  The user's approval to launch the host and accept protocol/shortcut effects
  does not authorize access to existing account data. Do not relaunch or
  inspect account data until a separate local service/config is established
  or the user explicitly authorizes access to that metadata.
- **Verification:** Foreground HWND owner PID matched test PID `19508` before
  and after capture; renderer process metadata showed `--user-data-dir` within
  generated temp storage. Screenshot was removed and `Test-Path` returned
  false; test process check returned not running. The runtime origin of the
  account labels and CLI-service isolation remain unverified.
- **Next action:** Read-only inspection of packaged 2.5.1 source and disposable
  logs is underway to determine whether a supported distinct service port
  prevents reuse of the active local CLI. If not, ask the user before any
  further UI access. Do not start `005-01`.

## 2026-12-13 — Default CLI port reuse identified in packaged source

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Test UI remains paused after account/quota labels
  appeared. A separate CLI port may isolate the service, but the write and
  stop scope of its configuration command is not yet proven.
- **Completed since prior entry:** Read-only Explorer inspection of the
  installed Desktop 2.5.1 and bundled CLI source found that `28894` is the
  deterministic Windows default for the `latest` channel. `probed:false`
  identifies the `Service.ensure` path; it does not mean a service was not
  found, because `ensure` can reuse a healthy compatible service registered
  in its service file. The bundled CLI supports `service set port`.
- **Decisions / blockers:** The exact prior service owner is unconfirmed. Do
  not assume the temp app launched a separate server. Do not run `service set
  port` or relaunch until source confirms that both config writes and service
  stop operations are restricted to disposable paths and a distinct port
  cannot connect to the active service.
- **Verification:** Read-only source refs: `app.asar!/out/main/desktop-DxLiX7Xy.js`
  offsets 237848, 237977–238116, 240134, and 202437;
  `app.asar!/out/main/service-Cvpkkwh_.js` offsets 2582 and 6589–7621;
  `resources/opencode-cli.exe` offsets 178176043, 179888512–179888753,
  179892839–179893448, and 179903220. The completed inspection confirms the
  port/default/reuse behavior; exact config and registration-file isolation
  remains under review.
- **Next action:** Verify exact temporary config/state path behavior from the
  packaged sources. Relaunch only if a separate CLI service is provably
  isolated; otherwise seek explicit user authorization before further access
  to the displayed account metadata. Do not start `005-01`.

## 2026-12-13 — Temporary service-port configuration scope confirmed

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** A source-supported isolated service configuration is
  available but has not yet been run. Runtime lock acquisition, port
  availability, and separation remain to be proved before any UI access.
- **Completed since prior entry:** Follow-up read-only inspection confirmed
  `OPENCODE_CONFIG_DIR=C` directs the bundled CLI to write `C\service.json`;
  the separate service registration is
  `<XDG_STATE_HOME>\opencode\service.json`. `service set port` stops only the
  registration resolved from its current state directory, then atomically
  writes the config. Packaged test-onboarding leaves an explicit config-dir
  override intact while creating a fresh generated XDG state root.
- **Decisions / blockers:** The previous displayed account labels remain
  unexplained; no further account metadata may be accessed. A fresh state
  registration path and a distinct configured free port prevent reuse through
  the active registration/default-port mechanism. Source cannot guarantee the
  port will be free or that another packaged Electron process will acquire a
  separate single-instance lock; verify both from safe prelaunch checks and
  temp-only process/log metadata.
- **Verification:** Read-only packaged-source refs: `opencode-cli.exe`
  offsets 177726365–177727473 (config-dir resolution), 179889707 (service
  config and registration paths), 179890087–179890184 (registration lookup),
  179891343 and 179893448 (config write and stop), 179703600–179704669
  (registration identity/PID removal), and 179888512 (channel service
  filename). `app.asar!/out/main/index.js` offsets 4339–4735 confirm generated
  test-onboarding XDG roots and `OPENCODE_DB=:memory:`; source confirms the
  explicit config-dir override is not removed. No CLI command or Desktop
  launch was performed after this inspection.
- **Next action:** Configure a distinct free port only in a new temp config
  with a fresh empty state directory, verify the temp registration is absent,
  then launch the authorized test-onboarding profile. Verify its own CLI
  process and port before resuming `005-00`; do not start `005-01` or access
  the displayed account metadata.

## 2026-12-13 — Disposable CLI port configured

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** A fresh temp config now contains service port
  `43127`; the port is free and the temporary service registration is absent.
  Desktop launch/runtime separation is still unverified.
- **Completed since prior entry:** Created
  `<TEMP>\opencode-005-isolation-<generated-id>` with fresh config/state/XDG
  directories and copied only the synthetic probe `opencode.json`. Cleared
  inherited `OPENCODE_*` and known provider-key variables. Ran the packaged
  2.5.1 CLI's `service set port 43127` with
  `OPENCODE_CONFIG_DIR=<TEMP>\opencode-005-isolation-<id>\config\opencode`,
  `XDG_STATE_HOME=<TEMP>\opencode-005-isolation-<id>\state`, other XDG homes
  in the same temp root, and `OPENCODE_DB=:memory:`.
- **Verification:** Exact command form:
  `opencode-cli.exe service set port 43127` — exit 0. The disposable
  `config\opencode\service.json` records port `43127`. The fresh
  `state\opencode\service.json` registration was absent before/after; the
  `Get-NetTCPConnection -LocalPort 43127` check returned no rows before/after.
  The CLI did not start a service. No active config/state, provider/account
  data, or existing workspace was inspected or changed.
- **Next action:** Launch Desktop with `OPENCODE_TEST_ONBOARDING=1` and the
  same explicit disposable `OPENCODE_CONFIG_DIR`; verify version, generated
  temp Documents/userData, a distinct CLI PID, the `43127` service URL, and an
  empty service registration in the generated temp state before UI access.
  Do not start `005-01`.

## 2026-12-13 — Desktop ignored the configured disposable service port

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** A test-onboarding Desktop launch was confined to
  generated temp `userData`/Documents, but its service-ready log reported the
  default port instead of the configured temp port. No UI access followed.
- **Completed since prior entry:** Launched packaged Desktop 2.5.1 with
  `OPENCODE_TEST_ONBOARDING=1`, the disposable `OPENCODE_CONFIG_DIR` whose
  `service.json` contains port `43127`, `OPENCODE_DB=:memory:`, cleared
  inherited `OPENCODE_*`/provider-key variables, and the synthetic temp
  workspace. Main log reports `version: 2.5.1`, `onboardingTest: true`, and
  service URL `http://127.0.0.1:28894`; onboarding's default project remained
  under generated temp Documents.
- **Decisions / blockers:** The app did not use configured port `43127`;
  `Get-NetTCPConnection -LocalPort 43127` returned no rows and the expected
  generated-state registration file was absent. The test process might have
  reused another service, but the exact service owner is unconfirmed. No UI
  screenshot, prompt insertion, dispatch, or account-data access occurred.
  The isolated renderer's process command line used generated temp
  `userData`. Do not relaunch until the Desktop service-config resolution is
  understood; no product implementation may start while `005-00` remains
  unpassed.
- **Verification:** Prelaunch `opencode-cli.exe service set port 43127` exited
  0 and wrote the requested value to the disposable config; port `43127` was
  free before and after. Desktop `Start-Process` shell command exited 0.
  `taskkill /PID 19296 /T /F` exited 0 after verifying a child renderer used
  the generated temp profile; a follow-up process search found no remaining
  process referencing that root. No UI capture or input was performed.
- **Next action:** Read-only inspect packaged Desktop's service-config
  resolution and CLI environment handoff to determine why the explicit
  disposable service port was ignored. Do not relaunch or start `005-01` until
  a separate service is proven or the gate is explicitly revised.

## 2026-12-13 — Desktop validation deferred; source implementation authorized

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The user selected the option to defer Desktop
  validation, authorize implementation with automated tests, and keep the
  runtime gate explicitly pending. No further Desktop launch or account/UI
  access will be attempted.
- **Completed since prior entry:** Updated the plan and execution checklist to
  distinguish source implementation authorization from passing `005-00`. The
  prior isolated launch still reported port `28894` instead of disposable
  port `43127`; it was closed without UI access.
- **Decisions / blockers:** User choice: “Adiar validação Desktop” —
  “Autoriza revisar o plano, implementar com testes automatizados e deixar o
  gate runtime explicitamente pendente; não alegarei compatibilidade visual
  validada.” Proceed with local code and automated tests. Keep `G01`–`G03`
  unchecked and required for eventual completion. Do not claim visual/runtime
  compatibility, inspect account labels, access existing prompt/user data, or
  dispatch a prompt.
- **Verification:** Documentation-only plan revision; implementation checks
  have not yet run. No additional Desktop process was launched.
- **Next action:** Implement the parser/store and then UI/invocation in scope;
  validate with focused automated tests, full `npm test`, typecheck, GUI build,
  and a final diff review. Leave update `005` `in_progress` pending later
  isolated runtime evidence.

## 2026-12-13 — Dedicated session title synchronized

- **Status:** Remains `in_progress`.
- **Phase / situation:** Source implementation and initial focused checks are
  complete; a storage-root confinement fix and final review remain.
- **Correction:** Renamed the current dedicated OpenCode session to
  `Atualização 005 - Biblioteca de Prompts - Em andamento`. The session-rename
  operation returned that exact title; the title is also recorded in `plan.md`.
- **Next action:** Reconcile the security fix, run final automated checks, and
  record evidence. Keep `G01`–`G03` pending and do not claim Desktop runtime or
  visual compatibility.

## 2026-12-13 — Prompt storage root confinement hardened

- **Status:** Remains `in_progress`.
- **Phase / situation:** The main-process store now confines its canonical root
  to Desktop `userData` and checks existing ancestors before creating missing
  directories. The UI follow-up and final checks remain.
- **Completed since prior entry:** `src/reusable-prompts/main.ts` passes the
  trusted `app.getPath("userData")` boundary to the store. `store.ts` rejects
  escaping roots and, without a boundary, a symlink at the configured root.
  Temporary-directory tests cover outside-target directory junctions and
  prove a rejected create does not create `prompts/` outside the boundary.
- **Verification:** Red: `npm test -- tests/reusable-prompts-storage.test.ts -t
  "rejects a symlinked root without a boundary and canonical roots escaping a
  trusted boundary"` — exit 1 as expected; the deliberately restored vulnerable
  recursive mkdir created the external `prompts/` directory. The temporary
  mutation was removed. Green: `npm test -- tests/reusable-prompts-storage.test.ts`
  — exit 0, 9 passed, 1 skipped. The file-symlink case is skipped where the
  environment does not permit file symlink creation. Also:
  `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts tests/reusable-prompts-main.test.ts`
  — exit 0, 27 passed, 1 skipped; `npm run typecheck` — exit 0.
- **Decisions / blockers:** The update remains `in_progress`; this hardening
  does not resolve the explicitly deferred Desktop runtime gate.
- **Next action:** Reconcile the UI review fixes, run the full final checks, and
  keep `G01`–`G03` pending.

## 2026-12-13 — Concurrent filesystem mutation scope accepted

- **Status:** Remains `in_progress`.
- **Phase / situation:** UI follow-ups are complete and their focused
  regression tests pass. Final verification remains; Desktop stays deferred.
- **Completed since prior entry:** Independent review confirmed that the store
  rejects static escaping links, but path-based filesystem calls cannot
  eliminate a check/use race if a hostile same-user process concurrently swaps
  a symlink or junction. Oracle review found no portable race-free mitigation
  in the standard Node filesystem APIs; that would require platform-specific
  handle-relative operations.
- **Decisions / blockers:** User selected “Aceitar risco residual”. V1 therefore
  scopes confinement to traversal and pre-existing symlink/junction paths under
  trusted `userData` that is not being modified adversarially during an
  operation. The concurrent same-user path-replacement race is explicitly
  accepted and documented in the spec, user guide, and plan; the implementation
  does not claim race-free confinement. This does not change the deferred
  Desktop gate or authorize access to real user data.
- **Verification:** The UI writer's regression-first run ended with
  `npm test -- tests/reusable-prompts-registration.test.ts tests/reusable-prompts-ui.test.ts tests/i18n.test.ts`
  — exit 0, 3 files and 35 tests passed. Independent static UI review found no
  concrete blocker. No final suite/build has run after the latest edits.
- **Next action:** Run focused and full automated checks, typecheck, GUI build,
  and diff checks on the settled tree. Keep `G01`–`G03` pending and `005`
  `in_progress`.

## 2026-12-13 — Final automated verification recorded

- **Status:** Remains `in_progress`.
- **Phase / situation:** Source implementation and final automated checks are
  complete. The Desktop compatibility gate is still deferred and unpassed.
- **Completed since prior entry:** Reconciled storage scope and UI review
  changes; rebuilt the tracked GUI bundle from the settled source. Updated the
  execution record with final results.
- **Verification:** Focused:
  `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts tests/reusable-prompts-main.test.ts tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts tests/reusable-prompts-invocation.test.ts tests/i18n.test.ts`
  — exit 0, 7 files passed, 69 passed, 1 skipped. Full `npm test` — exit 0,
  23 files passed, 204 passed, 1 skipped. `npm run typecheck` — exit 0.
  `npm run build:gui` — exit 0, Vite 7.3.8 produced
  `dist/gui-experimental.cjs` at 243.76 kB. `git diff --check` — exit 0;
  only line-ending warnings. The only skipped focused test is the file-symlink
  case when the environment does not permit creating one.
- **Decisions / blockers:** No Desktop launch, visual verification, account
  metadata inspection, scheduled-prompt data access, or live prompt dispatch
  occurred during final validation. Keep `G01`–`G03` pending and the update
  `in_progress`. The accepted concurrent same-user path-replacement residual
  is documented in the spec and user guide.
- **Next action:** Await later authorization and an adequately isolated
  Desktop runtime to complete `005-00`; do not claim host compatibility or mark
  update `005` complete before that evidence exists.

## 2026-12-13 — Status temporarily marked cancelled

- **Status:** `in_progress` → `cancelled`.
- **Phase / situation:** Source implementation and automated checks are
  complete. The assistant misinterpreted the user's “Ok, então continue sem a
  necessidade desse ambiente” as authorization to close the update; that
  interpretation was later challenged by the user.
- **Completed since prior entry:** The status was temporarily changed to
  `cancelled`, and the session was renamed to
  `Atualização 005 - Biblioteca de Prompts - Cancelada`. The operation returned
  that exact title.
- **Decisions / blockers:** `G01`–`G03`, Desktop runtime compatibility, visual
  behavior, and actual profile-path isolation were not validated. No source
  code was removed. The accepted concurrent same-user path-replacement
  residual remains documented.
- **Verification:** No code or tests changed in this status update. The
  previously recorded final focused and full test runs, typecheck, GUI build,
  and diff check remain the available evidence. No Desktop was launched and no
  user or scheduled-prompt data was accessed.
- **Next action at the time:** Await clarification of whether the Desktop
  criteria were to remain open or be formally waived for source-only delivery.

## 2026-12-13 — Cancellation interpretation corrected

- **Status:** `cancelled` → `in_progress`.
- **Phase / situation:** Source-only implementation remains complete. The
  user questioned the cancellation; the previous response had overread
  “continue without this environment” as explicit authorization to close the
  update. The status and session title have been restored to `in_progress`.
- **Completed since prior entry:** Renamed the dedicated session to
  `Atualização 005 - Biblioteca de Prompts - Em andamento`; the operation
  returned that exact title. Synchronized the plan, registry, and execution
  record. No source code was removed.
- **Decisions / blockers:** Keep `005` in progress until the user confirms
  whether `G01`–`G03` remain deferred open criteria or are formally waived for
  source-only delivery. Do not launch Desktop or claim host compatibility.
- **Verification:** Documentation/status correction only; no code or tests
  changed. The prior automated test, typecheck, build, and diff-check evidence
  remains unchanged.
- **Next action:** Ask the user to choose whether to retain or formally waive
  the Desktop criteria; then synchronize the update's completion boundary.

## 2026-12-13 — Desktop gate waived; source-only update completed

- **Status:** `in_progress` → `completed`.
- **Phase / situation:** Source-only implementation is complete. Desktop
  runtime and visual compatibility remain unverified and are not claimed.
- **Completed since prior entry:** The user explicitly authorized: “Sim, eu
  quero. Pode dar continuidade à implementação e conclua sem este critério de
  entrega que você citou”. Updated the plan, execution checklist, registry,
  feature spec, and user guide to waive `G01`–`G03` and runtime evidence for
  this source-only delivery. Reframed the remaining management/invocation
  criteria as source-contract criteria, marked them against the existing test
  and static-review evidence, and renamed the dedicated session to
  `Atualização 005 - Biblioteca de Prompts - Concluída`; the operation
  returned that exact title.
- **Decisions / blockers:** `005-00` and `G01`–`G03` are waived for this
  delivery, not passed. Desktop UI, actual profile-path isolation, slash
  collision behavior, host focus, draft/attachment merge, restart in Desktop,
  and coexistence with other host UI remain unverified. Do not claim Desktop
  compatibility. The accepted concurrent same-user path-replacement residual
  remains documented.
- **Verification:** After the source-only scope edits, reran `npm test` — exit
  0, 23 files passed, 204 passed, 1 skipped; `npm run typecheck` — exit 0;
  `npm run build:gui` — exit 0, Vite 7.3.8 produced the 243.76 kB GUI bundle.
  The focused suite remains 7 files passed, 69 passed, 1 skipped. After the
  final bundle build, `git diff --check` — exit 0, with only LF-to-CRLF
  working-copy warnings. No source changes were made after the focused run.
- **Next action:** None for update `005` source-only scope. A future Desktop
  compatibility claim requires a separate authorized runtime validation.

## 2026-12-13 — User reports command invocation success and modal duplication

- **Status:** `completed` → `in_progress`.
- **Phase / situation:** The user reports that prompt creation and invocation
  through the command-bar shortcut succeeded. Their screenshot shows the
  dialog title and description repeated by the embedded picker.
- **Completed since prior entry:** Renamed the dedicated session to
  `Atualização 005 - Biblioteca de Prompts - Em andamento`; the rename
  operation returned that exact title. Added follow-up task `005-05` / `U01`
  to remove the duplicate while preserving the modal heading.
- **Decisions / blockers:** Record the successful command invocation as
  user-reported manual validation, not as an agent-run Desktop test. `G01`–`G03`
  remain waived for the source-only update. Do not claim host-wide visual or
  runtime compatibility from this single path.
- **Verification:** No fix or regression test has run yet.
- **Next action:** Add the duplicate-heading regression assertion, confirm RED,
  implement the minimal picker-header suppression for modal use, and verify.

## 2026-12-13 — Remove the composer pill; add the Actions menu entry

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Modal title duplication is fixed in source. The user
  additionally reported that clicking the Saved prompts pill did nothing,
  asked for Saved prompts in the Actions button, then explicitly directed:
  “tira essa pílula [...] Se o atalho ficar no botão ação, já é suficiente.”
- **Completed since prior entry:** Removed the reusable-prompts `ComposerPill`
  and compact picker. Added a localized **Saved prompts** item to the existing
  session-header Actions menu; it dispatches the already registered
  `reusable-prompts-open` command. Updated every locale, user guide, feature
  specification, plan, registry, and execution record for the changed entry
  points. Added regression coverage for absence of the pill, Actions-menu
  dispatch, localization, and the nonduplicated modal heading.
- **User-reported validation:** The user reported successfully creating and
  invoking a prompt through the command-bar shortcut on an earlier build. The
  user also reported that the composer pill did nothing. These reports are not
  agent-run Desktop evidence; the newly added Actions-menu route has not been
  tested by the user or agent.
- **Verification:** TDD RED — `npm test -- tests/reusable-prompts-registration.test.ts
  tests/i18n.test.ts` exited 1 with the expected two failures (missing menu
  entry and translation). GREEN — the same command exited 0: 2 files, 26 tests
  passed. The header regression's earlier focused check passed 2 files, 20
  tests. Full suite, typecheck, GUI build, and final diff check remain pending
  after documentation synchronization.
- **Decisions / blockers:** The user explicitly chose removal rather than
  repair of the pill. Keep `/prompt` and the manager's Use action. Do not claim
  the latest Actions-menu build works in Desktop; no install/reload or Desktop
  launch is authorized or planned.
- **Next action:** Run the focused reusable-prompts suite, full tests,
  typecheck, GUI build, and `git diff --check`; then synchronize completion
  status and preserve all Desktop limitations.

## 2026-12-13 — Actions-menu follow-up verified; update completed

- **Status:** `in_progress` → `completed`.
- **Phase / situation:** Source-only implementation and both UI follow-ups are
  complete. The reusable-prompts composer pill and compact picker are removed;
  the existing Actions menu opens the saved-prompts command; the picker modal
  no longer repeats its visible or inner accessible heading.
- **Completed since prior entry:** Synchronized the plan, registry, execution
  record, feature spec, and user guide. Renamed the dedicated session to
  `Atualização 005 - Biblioteca de Prompts - Concluída`; the rename operation
  returned that exact title.
- **User-reported validation:** The user reported successful prompt creation
  and invocation through the command-bar shortcut on an earlier build. They
  also reported that the composer pill did nothing. The new Actions-menu path
  has not been validated in Desktop; these reports do not establish host-wide
  compatibility.
- **Verification:** `npm test -- tests/reusable-prompts-core.test.ts
  tests/reusable-prompts-storage.test.ts tests/reusable-prompts-main.test.ts
  tests/reusable-prompts-ui.test.ts tests/reusable-prompts-invocation.test.ts
  tests/reusable-prompts-registration.test.ts tests/i18n.test.ts` — exit 0,
  7 files, 72 passed, 1 skipped. `npm test` — exit 0, 23 files, 207 passed,
  1 skipped. `npm run typecheck` — exit 0. `npm run build:gui` — exit 0,
  Vite 7.3.8 emitted `dist/gui-experimental.cjs` (241.14 kB). Final
  `git diff --check` — exit 0, with only LF-to-CRLF working-copy warnings.
- **Decisions / limitations:** Desktop runtime, visual behavior, actual profile
  isolation, and the newly added Actions-menu route remain unverified. The user
  previously waived `G01`–`G03` and Desktop runtime criteria for this
  source-only completion. No Desktop compatibility claim is made; no install,
  reload, launch, publication, or deployment occurred.
- **Next action:** None for local source scope. Any additional host validation
  is a separate user-run step.

## 2026-12-13 — User reports manual scenarios passed

- **Status:** `completed` → `completed`.
- **Phase / situation:** The user reports testing all manual scenarios listed
  in the delivery response and says the updated build worked.
- **Completed since prior entry:** Recorded the user's validation in this
  execution record, plan, registry, feature spec, and user guide.
- **User-reported validation:** The reusable-prompts pill is absent; Actions
  opens the picker with one visible title and description; filling a
  synthetic variable prompt inserts it into the draft without sending; `/prompt`
  and the side-panel Use action still open the picker.
- **Verification:** No source code changed. This turn updated documentation
  only; no automated tests were rerun. `git diff --check` passed with only
  LF-to-CRLF working-copy warnings. The earlier automated test, typecheck, and
  GUI build evidence remains valid.
- **Decisions / limitations:** The report confirms only those manual scenarios.
  It does not establish the waived `G01`–`G03`, actual profile-path isolation,
  slash-collision handling, focus restoration, or broad visual/host
  compatibility. Preserve it as user-reported evidence, not agent-run testing.
- **Next action:** None for update `005`.
