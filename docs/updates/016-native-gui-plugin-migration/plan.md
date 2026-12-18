# Update Plan — 016: Native OpenCode GUI Plugin Migration

## Update status

- **ID:** `016`
- **Status:** `in_progress`
- **Created:** `2026-12-17`
- **Last updated:** `2026-12-18`
- **Situation:** Tasks `016-07`–`016-10` and `016-12` have implementation and
  focused regression evidence, including locale-catalog corrections for
  provider-account actions, prompt surfaces and session-menu labels. Task
  `016-11` remains blocked on the stable controller contract from the separate
  Update 015 session. Desktop Process/GUI compatibility and real-data import
  remain unverified.
- **Next action:** Reconcile the Update 015 controller boundary and implement
  `016-11`; then complete final Task `016-06` checks and record remaining
  Desktop/data limitations.
- **Dedicated session title:** `Atualização 016 - Migração da GUI nativa - Em andamento`
  (use the [label for the current status](../README.md#dedicated-session-title))
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Update 015 — Teams Meeting Capture and Daily
  Project Panel](../015-teams-meeting-capture/plan.md);
  [Scheduled-Task Database Migration spec](../../spec/SPEC-scheduled-data-migration.md);
  [GUI design system](../../DESIGN.md)

**Status rule:** Keep the update `pending` throughout planning, including
discovery, feasibility analysis, drafting, review, and plan approval. Use
**Situation** to describe the current planning activity. Move to `in_progress`
only when authorized execution work actually begins, not when the plan is
created or approved. Synchronize the registry, plan, and history when the
status changes.

Follow the [implementation gate](../README.md#planning-and-implementation-gate):
finish the conceptual plan before completing the technical plan and the linked
checklist. Keep implementation blocked until those records are complete for
the approved scope and the owner explicitly authorizes implementation.

## 1. Request, proposal, and scope

### Request and context

The owner asked whether the Toolkit GUI is emitted in an obsolete format and
authorized migrating the **entire GUI** if so. The owner also asked why the
installed-plugin listing shows a short hash such as `f14eef7` rather than a
Semantic Version.

After reviewing the current official GUI contract and the repository, the owner
selected the complete native GUI migration and confirmed:

- Existing local data must be handled by a guided, non-destructive import with
  preview, backup, and user confirmation; the agent must not execute it against
  real data.
- The GUI manifest may request the `process` capability for a fixed local
  helper, without a shell, to preserve local file storage and import existing
  data.
- The GUI manifest may request `server-write` to call Toolkit server RPCs,
  including reads. The OpenCode host remains responsible for presenting its
  permission/consent boundary.

`opencode plugin list` reports `opencode-toolkit f14eef7` from
`github:sandroneves/opencode-toolkit#main`; the repository `HEAD` is also
`f14eef7`. This identifies a Git revision, not an older package copy. Root
`package.json` and `package-lock.json` declare package version `0.1.0`.
Current official docs say the prior `@opencode/plugin/gui` API and prebuilt
`.cjs` GUI export are no longer loaded. The repository uses precisely that
legacy GUI API and emits `dist/gui-experimental.cjs`; therefore, this is a
full API/UI migration, not a packaging-path edit. The short hash is the Git
revision display for a Git-branch installation; it is not the SemVer field.
The GUI manifest's `version` and `contract` are separate fields. The current
npm registry reports `2.6.2` for both OpenCode SDK packages; the plugin release
includes the native GUI schema/types. Align `@opencode/plugin` and
`@opencode/client` at `2.6.2` as the development baseline; the actual GUI
runtime remains supplied by Desktop.

### Objective

Make the Toolkit's GUI load through the current native OpenCode GUI plugin
contract, while retaining the existing server plugin and the current visible
features and data semantics. Provide an explicit user-run import flow for
existing local files and persisted GUI state so migration never silently
defaults, strands, overwrites, or deletes prior data.

Live meeting capture remains part of the broader Toolkit GUI objective and is
tracked by Update 015 in its own dedicated session. Update 016 migrates only
the meeting UI and controller behavior that already exists; its separately
gated capture implementation is not duplicated here.

### Scope

- Included:
  - Replace the legacy Solid/`@opencode/plugin/gui` contribution/runtime
    implementation and generated `.cjs` artifact with the documented native
    GUI package layout (`gui/plugin.toml`, CommonJS JavaScript window/app
    halves, native `ui.*` nodes, and supported host services).
  - Preserve all existing Toolkit GUI surfaces and flows: session/project
    actions, provider usage and analytics, failover controls, storage
    settings/cleanup/backup, scheduled prompts, Saved Prompts, meeting
    Settings/panel, localization, empty/loading/error/retry states, and
    existing feature gates.
  - Retain server-side integrations/RPCs and route them through the new
    `Server.RpcAsync` API where applicable.
  - Declare only the explicitly approved `server-write` and `process`
    capabilities. Keep local storage operations in the app process and never
    send local prompt or meeting data to a configured remote server.
  - Add an explicit, user-run import flow for old Saved Prompts/meeting files
    and verified persisted Toolkit GUI state. It must default to preview,
    require a validated backup and explicit confirmation before copying,
    retain source data, and be idempotent. Imported active schedules remain
    paused and imported capture remains disarmed. The standalone
    `opencode-scheduled-prompts` source remains unavailable until its identity
    and schema are verified; do not guess its namespace or key.
  - Preserve root package version `0.1.0`; use a matching SemVer version in the
    GUI manifest unless repository evidence requires a coordinated version
    decision. Target the currently documented GUI contract `1.21`; do not
    equate this contract with the OpenCode product release number.
  - Update README and installation/development guidance, `DESIGN.md` where
    native UI patterns/exceptions change, and update records.
- Excluded:
  - Installing or replacing the configured GitHub plugin, changing global
    OpenCode configuration, reloading/restarting Desktop, publishing,
    committing, pushing, or deploying.
  - Reading, backing up, migrating, modifying, or deleting real user data as
    part of agent verification. Automated data tests use synthetic temporary
    files/databases only.
  - Implementing the still-gated live meeting capture helpers (UIA watcher,
    audio recorder, frame sampler, or live transcription route) in this
    Update 016 session. The owner chose to handle live capture in a separate
    Update 015 session; this update may migrate only the existing meeting UI
    and state/controller behavior, without starting capture or claiming that
    the gated helpers work.
  - Bumping the root package's version to `3.0.9` or changing the install
    source from GitHub branch to a SemVer package release.

## 2. Procedure, conditions, and authorization

- Required approvals: Owner authorized the local native GUI rewrite and
  explicitly approved manifest capabilities `process` and `server-write`.
  The owner selected a user-run, preview/backup/confirmation import strategy.
- Implementation gate: Conceptual plan, technical plan, and checklist are
  complete. Local implementation is authorized by the owner's requests to
  migrate the GUI and answers to the storage/capability questions; this
  authorization is recorded in `history.md`. No separate permission is
  required for each local source change or synthetic test.
- Operations explicitly covered by the request: local source, test, package
  metadata, UI manifest, documentation, and import-tool changes within this
  update.
- Operations requiring separate approval: execute the import against the
  owner's real files/database; back up real data; edit global OpenCode
  configuration; replace/update the installed plugin; reload/restart Desktop;
  publish or deploy; commit or push.
- Preconditions, environments, and rollback constraints:
  - Keep the currently configured installation unchanged and continue to
    distinguish local source checks from Desktop runtime proof.
  - Use the current official GUI docs and API reference. The API reference
    documents GUI contract `1.21`; official docs define matching contract
    major compatibility but do not map it to the locally installed Desktop
    product version.
  - Preserve both source directories and the original persisted state.
    Import must reject ambiguous paths, unsupported database schemas,
    symlink/path escapes, and conflicting non-empty destinations.
  - The app-side helper must be fixed, shipped JavaScript; invoke it through
    the approved Process service with fixed executable/arguments and no shell.
    Load a fixed helper module with the documented relative CommonJS
    `require("./...")`, then invoke a fixed `node` command from `PATH` using
    `Process.RunAsync` without a shell. The helper source must be immutable
    package code; user data is passed as JSON on stdin, never as executable
    source or process arguments. The contract does not guarantee `node` on
    PATH or a plugin-directory path, so check `node` availability at point of
    use and disable local file operations with an actionable reason if the
    required runtime cannot be launched. Limit operations to paths selected by
    the user and the Toolkit's own `PluginDataDir`. Do not execute user paths
    or file contents as code.
  - Provider Settings/analytics and storage RPCs target `server: "local"`
    explicitly. Session-scoped quota reads and credential activation target the
    owning session's validated server key; scheduled-task endpoints use their
    validated task server key. Never let the current window server silently
    choose authority.
  - Imported helper executable paths are data only; never invoke them during
    import/startup. Imported schedules remain paused and meeting capture
    disarmed until explicit user actions.

The local OpenCode CLI reported `v2.5.0`; this is not evidence of the
Desktop-embedded host version. No Desktop loader/runtime inspection or
installation is authorized or claimed in this update. User-run migration and
Desktop validation are separate from local implementation.

## 3. Analysis and decisions

### Current state and affected contracts

| Area | Current source evidence | Migration consequence |
|---|---|---|
| Package and build | `package.json:5-8` exports `./gui-experimental` to `dist/gui-experimental.cjs`; `vite.config.ts` uses the legacy GUI bundler; `dist/` is ignored; SDK packages are pinned at `2.5.1`. | Export `./gui/plugin.toml`, include `gui/` in the package, align the SDK packages at `2.6.2`, and remove the assumption that a Vite `.cjs` bundle is the Desktop GUI artifact. |
| GUI API | `src/gui.tsx` and registration modules use `@opencode/plugin/gui`, Solid JSX, legacy `Style`, `Plugin.define`, and legacy Main IPC. | Rebuild the window/app halves in native CommonJS and use declarative host UI/contributions/services. This is a whole-GUI rewrite. |
| Server plugin | `src/index.ts` composes provider and storage server setups; provider RPC already owns integration and credential operations. | Retain server-side code and RPC behavior; call it through native GUI Server RPC with the approved `server-write` capability. |
| Scheduled tasks | `src/scheduled-prompts/main.ts` stores `scheduled-tasks.v1` in legacy GUI storage and runs while the old GUI main process lives. | Keep scheduler lifetime app-bound; explicitly import/validate the legacy task record rather than defaulting to an empty task list. Do not run parallel schedulers. |
| Standalone scheduled plugin | The implementation and its authoritative package identity/schema are absent from this repository; the installed plugin ID, storage namespace, DB schema, key, and payload are not verified. | Keep standalone task import visibly unavailable. Do not infer an ID or namespace from the package name; enable import only after authoritative source or explicit read-only discovery verifies the complete source contract. |
| Legacy Desktop plugin store | Official OpenCode v2.5.1 source stores legacy GUI `ctx.storage.store` values in `<Electron userData>/drafts.sqlite`, table `state(name,key,value,updated_at)`, primary key `(name,key)`. Repository source proves plugin ID `opencode-toolkit`, task key `scheduled-tasks.v1` with `{tasks:[...]}`, and meeting settings key `meeting-capture.settings.v1` with `{settings:...}`. | Let the user explicitly select the old Desktop database; validate its schema and exact namespace/key; use SQLite read-only access and an online backup, never write/delete source. Native Store writes happen only after preview, verified backup and confirmation. |
| Saved Prompts | `src/reusable-prompts/main.ts` and `src/reusable-prompts/store.ts` use Electron `userData` and Node filesystem APIs; current root is `userData/opencode-toolkit/prompts`. | Use an app-local helper for ongoing CRUD and a preview/backup/confirm import; preserve prompt IDs/revisions and schedule references. Never route prompt contents to a remote server. |
| Meeting Capture | `src/meeting-capture/main.ts` and `store.ts` use Node filesystem APIs and `userData/opencode-toolkit/meetings`; `meeting-capture.settings.v1` lives in legacy main storage. | Keep filesystem/media coordination in the local app half. Import settings/records without enabling unimplemented live capture. Preserve existing capability gates and the source tree. |
| Native GUI local services | Official current GUI docs define `App.PluginDataDir`, Store, Workspace APIs confined to the active workspace, and Process. They do not document general arbitrary file IO for `PluginDataDir`, guarantee `node` on PATH, or provide the plugin install path. The guide demonstrates relative CommonJS `require`; Process accepts program/args/stdin without a shell. | Load a fixed helper module by relative CommonJS require, pass its immutable source to fixed `node -e` as an argument, and stream data separately on stdin. This is a no-shell process launch, not dynamically evaluated user code. Validate the runtime at point of use and fail closed if absent. `App.PluginDataDir` is the destination. This fallback is conditional on Desktop accepting the documented Process API and the host environment having Node. |
| Data import | `spec/SPEC-scheduled-data-migration.md` requires preserving supported data with explicit source, preview, verified backup, conflict/idempotency checks and synthetic tests. Explorer verified the integrated Desktop table/namespace/key/payload from official v2.5.1 source and repository code. The standalone implementation is absent, so its source remains unknown. | Enable integrated task/settings/provider-preference import only for the verified `state` schema + `plugin.opencode-toolkit` + exact keys. A read-only app-internal preflight validates task records; a content-free pending journal and source fingerprint support safe restart recovery, while mismatched state still fails closed. Keep standalone task import unavailable and report the reason until authoritative source or explicit read-only discovery verifies it. Reuse safety invariants for prompt/meeting files. Agent tests use synthetic DB/files only. Import never resumes schedules or arms capture; the user must explicitly enable them. |
| Version display | Root package and lockfile say `0.1.0`; `plugin list` says revision `f14eef7` from Git branch `#main`. | Keep product SemVer separate from Git revision and GUI contract. No arbitrary version bump. |

Official references:

- [Current OpenCode GUI plugin guide](https://opencode.ai/docs/build/plugins/gui)
  says a GUI part is `plugin.toml` plus CommonJS JavaScript, has no compile
  step, and old `@opencode/plugin/gui` `.cjs` bundles are ignored.
- [Current plugin packaging guide](https://opencode.ai/docs/build/plugins)
  documents `./gui-experimental` pointing to `gui/plugin.toml`.
- [Current plugin API reference](https://github.com/anomalyco/opencode/blob/dev/packages/desktop/crates/opencode-plugin-spec/docs/api.md)
  documents GUI contract `1.21`, `App.PluginDataDir`, `Store`,
  `Workspace`-confined filesystem APIs, `Process`, and default-deny
  capabilities.
- [Plugin configuration and versions](https://opencode.ai/docs/plugins)
  explains Git branches/revisions versus versioned package specs.

The GUI contract is current-doc evidence, not runtime proof for this machine.
The repository's `@opencode/plugin@2.5.1` exports only the legacy GUI SDK
entry points. The current npm registry's `@opencode/plugin@2.6.2` exposes the
native GUI schema and type declarations; those do not prove that the installed
Desktop runtime implements the contract.

### Scope clarification — 2026-12-17

After the initial local migration and legacy-artifact cleanup, the owner
clarified that this remains Update 016: all behavior already in its scope must
be migrated and verified before its old implementation/tests are retired. The
plan already includes provider failover controls and explicitly says the
discovered gaps are requirements, not waived features. The owner also chose to
handle live capture in a separate chat dedicated to Update 015 rather than
combining the two update IDs in this session. Update 016 therefore migrates the
currently implemented meeting UI/controller behavior but does not implement
the still-gated UIA watcher, audio recorder, frame sampler, or live
transcription route.

### Parity audit reconciliation — 2026-12-17

The read-only legacy-to-native audit (legacy source inspected from `HEAD`)
confirmed the following remaining work. These behaviors were not waived by
retiring `src/gui.tsx`; implementation and regression evidence belong in this
update before the corresponding claims can be checked off.

| Surface | Legacy behavior / current gap | Planned reconciliation |
|---|---|---|
| Provider usage | Periodic and server-event refresh; persisted reset snapshots and localized reset notices; automatic same-provider activation and manual/session-model recovery; preset choice survives Settings remount and revalidates against the current model catalog. | Restore the refresh/reset lifecycle and failover runtime using native Server, Store, Sessions, Composer, Models and Dialog services; test event coalescing, reset persistence, model-catalog changes, route guards, and no-replay boundaries. |
| Scheduled prompts | New tasks require a Saved Prompt reference; per-task prompt variables persist; legacy embedded or dangling references can be converted/repaired; run events refresh task state/history. | Restore the editor and repair paths, carry the run event to the window with an app-shared ephemeral signal, and prove persisted task history updates without sending prompt text through the event. |
| Saved Prompts | The legacy manager distinguishes total from filtered counts, offers a prompt-body disclosure, and distinguishes an empty library from a no-match result. | Preserve CRUD, search/tag filtering, use history and variable invocation while restoring the canonical count, excerpt/disclosure and empty-state hierarchy in `DESIGN.md`. |
| Storage cleanup | The legacy UI allowed report/automatic mode and per-category opt-in after a manual preview; the native UI blocks auto mode and leaves category rows read-only. | Restore the prior opt-in controls without changing safe defaults or server-side preview/category/cap rules. |
| Meetings | Existing UI exposes armed state, supervisor pause/stop/discard actions, helper health, a transcript-egress disclosure, and project-panel callbacks. The native app currently exposes no MeetingCapture controller contract. | Migrate those existing UI/state operations only, after the separate Update 015 session settles the controller boundary. Do not start or implement the still-gated capture helpers in Update 016. |
| Session navigation | The session menu lacks direct actions for Scheduled Prompts and Saved Prompts. | Add localized native session-panel shortcuts, distinct from the Saved Prompt insertion command. |

The native host declarations provide `Server.OnEvent`, shared `Store.Value`
and `Store.Memory`, `Contracts.Provide/Use`, routed-session/composer services,
and a model catalog change signal. Those declarations support the planned
provider and scheduled-run event paths but do not prove Desktop runtime
behavior. The native MeetingCapture bridge is a dependency to establish with
the separately dedicated Update 015 work; do not replace it with a second
capture implementation in this session.

### Provider server-routing reconciliation — 2026-12-18

The initial 016-03 checklist wording treated all provider RPCs as app-local.
Implementation review found that the native composer quota pill, quota menu,
provider panel and account activation already select the owning session's
`serverId`; existing tests explicitly assert this for remote sessions. The
owner chose to preserve that behavior rather than force session quota reads
and account activation to the local server. Therefore session-scoped quota
reads/activation use the validated owning session server, provider Settings
and analytics plus storage operations remain explicitly app-local, and
window refresh subscriptions cover connected servers and route refreshes by
the event's `serverId`. Polling only starts for server scopes whose quota data
has been requested. This decision resolves the earlier checklist conflict and
does not permit prompt/meeting content through server RPC.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Migrate to the native GUI API | Only change the package export; keep old GUI bundle; defer all GUI changes | Official docs explicitly say the old bundle is ignored; path-only packaging cannot translate the old UI API. Requires rewriting all UI surfaces. |
| Preserve local prompt/meeting files using a local helper | Move files to server RPC; use Workspace APIs outside active workspace; drop those features | Server RPC may execute on a remote server; Workspace is confined; dropping features conflicts with owner's full-GUI request. Use the approved Process capability, explicit import, and Toolkit-owned data directory; keep operations local and narrowly scoped. |
| Import instead of silently defaulting or moving data | Start with empty native stores; auto-migrate on startup; copy source automatically without preview | Owner chose guided import. Default is no write; preview and backup precede an explicit user action; retain source, detect conflict, and make repeated import safe. |
| Keep server plugin and existing domain RPCs | Move provider/credential logic into GUI; call provider APIs directly from GUI | Server already owns authenticated provider/account functionality. Keep authority in server and call it through native RPC; declare `server-write` as the host contract requires. |
| Use separate SemVer and GUI contract fields | Treat Git hash as version; set `3.0.9`; equate contract `1.21` with product `2.5.x` | Actual package version is `0.1.0`; `f14eef7` is a revision from Git `#main`; `contract` is a compatibility field. No release request justifies a SemVer bump. |
| Keep source/manual operations separate | Install or reload the new code as part of validation | Avoid unapproved changes to the active installation. Complete source verification and document runtime/manual limitations. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Desktop API contract/version mismatch | Native plugin may not load on the owner's installed Desktop. | Target documented `1.21`; validate manifest and source. Desktop runtime remains unverified until owner runs the approved local build or explicitly authorizes a test install. |
| Full declarative UI conversion changes interaction/layout | Existing flows could be lost or rendered differently. | Inventory surfaces, preserve `DESIGN.md`, write behavior-contract tests per surface, and request user-run Desktop validation. |
| `process` permission is broad | A compromised or defective helper could run local processes or touch user files. | Fixed helper program and arguments; no shell; allowlisted source/target roots; path/symlink validation; dry-run by default; synthetic tests; host consent; no agent execution against real data. |
| Concurrent local path replacement can race filesystem validation | Another local process could replace an ancestor between path validation and a path-based file operation. The current Node filesystem API does not provide the directory-handle-relative operations needed to eliminate this TOCTOU risk portably. | Static symlinks/path escapes are rejected and file access is revalidated; do not claim race-free containment. Document that users must select trusted, stable paths and avoid concurrent changes. Eliminating the residual requires a stronger host/OS filesystem API. |
| `server-write` is required even for `RpcAsync` reads | User must grant a broad capability; GUI may not run until consent. | Request it explicitly in `plugin.toml`; show rationale in docs; test denied-capability states and clear recovery; never bypass host consent. |
| Full backup includes unrelated data and meeting transcripts | A selected database backup may contain other OpenCode/plugin state; selected prompt/meeting file copies can contain private transcripts. | Keep the backup recoverable, disclose its complete contents in preview and confirmation, advise secure storage, and import only verified Toolkit rows/files. |
| Existing scheduler/settings state may be stranded | Tasks could disappear or execute twice after update. | Integrated legacy table, plugin namespace, keys and record shapes are verified; select the DB explicitly, backup online, preserve IDs/state/settings/source and require preview/confirmation; ensure one scheduler at a time. Keep unsupported schemas untouched. |
| Abrupt interruption during import | Native Store writes could survive without a completion marker, making a retry look like a destination conflict. | Persist a content-free pending journal before Store writes; tie the task Store write to the source fingerprint and import timestamp, then resume only exact normalized tasks and matching settings/preferences. Keep file copies idempotent, write completion last, and fail closed on mismatches. Synthetic restart/recovery tests cover matching and edited states. |
| Pending import's original source is unavailable | A different source cannot safely resume the journal; an override could mix data or discard partial state. | Show a localized block and require the same fingerprint; there is no in-app abandon/reset. If the original source cannot be recovered, stop and seek maintainer help rather than editing the Store manually. |
| Standalone scheduler source may be mistaken for the integrated Toolkit namespace | Legacy tasks would be omitted or imported from an incorrect key. | Standalone source identity and payload are not in this repository and cannot be inferred from the package name. Do not import that namespace until authoritative source or read-only schema discovery verifies it. |
| Prompt/meeting migration may be partial or ambiguous | References could break and artifacts could be orphaned. | Import with source manifest, hash/identity checks, idempotency, conflict refusal and rollback/retain-source behavior; test every interrupted-copy state synthetically. |
| Node/helper or SQLite availability differs by host | Import or filesystem operations may fail. | Load the fixed helper through relative CommonJS require; call only fixed `node` with immutable source and data on stdin, no shell. Test supported Node runtime; fail closed with actionable error. Desktop execution remains user-verified. |
| New import target changes data root | Other tooling may expect the old `userData` path. | Preserve file contents and identifiers, state new location clearly, provide export/open-folder action if supported, and update data-path documentation. |
| Server may be remote | Prompt/meeting data could leave the local machine if routed through RPC. | All such operations go through the app-local helper; RPC payloads contain only server-backed feature data. Add a test/assertion that file content never enters RPC calls. |
| Existing update 015 is still in progress | GUI migration and meeting capture scope can drift. | Update 016 migrates currently implemented UI and preserves 015 gates; it does not implement the pending capture spikes or close Update 015. Meeting controller UI work is individually dependent on the separate 015 app-local contract; unrelated parity tasks proceed meanwhile. |
| Parity gaps were hidden by retiring the legacy GUI source | Native feature claims could be marked complete without equivalent behavior or tests. | Tasks `016-07`–`016-12` explicitly cover every audit group. Keep Update 016 open until those local criteria have evidence; do not remove behavior tests before native regressions exist. |
| Automatic cleanup is destructive | Enabling a restored Settings control could delete eligible regenerable cache data on a later weekly run. | Preserve Update 013's defaults (`enabled: false`, `mode: report`, categories off); enable per-category only after that category has a manual preview; keep server-side eligibility floors and per-run caps. Do not add a new confirmation that changes the already-approved Update 013 opt-in flow. |
| A native client can forge the storage schedule's preview gate | An automatic scheduled run could delete a category that has not received the required manual preview if the schedule RPC accepts client-supplied `previewSeen` values. | Preserve `previewSeen` and `lastRunAt` from server-owned schedule state on `scheduleWrite`; only the manual preview handler can mark categories seen. Add a server regression proving forged `true` values cannot unlock categories. Keep the already-approved Update 013 defaults and opt-in flow. |
| Native meeting controller is not currently provided to the window half | A UI-only port could present actions that cannot reach the existing state machine, or duplicate capture logic. | Treat the app-local controller contract from the separately dedicated Update 015 work as a dependency for `016-11`. Port only the existing arm/state/action/health behavior through that contract; keep watcher/recorder/frame sampling and any arbitrary helper execution outside this task. |

### Open questions

- Integrated task/settings source is verified from official v2.5.1 Desktop
  source and repository declarations: `<Electron userData>/drafts.sqlite`,
  table `state(name,key,value,updated_at)`, namespace
  `plugin.opencode-toolkit`, keys `scheduled-tasks.v1` and
  `meeting-capture.settings.v1`. The actual database path still must be
  explicitly selected and checked by the user-run import; no real DB was read.
- Standalone `opencode-scheduled-prompts` ID/schema/key/payload remains
  unknown. Keep that source unavailable unless authoritative plugin source or
  explicit read-only discovery verifies it; do not guess a namespace/key.
- The documented Process contract permits `program`, `args`, and `stdin`
  without a shell but does not guarantee Node on `PATH` or a plugin install
  directory. Synthetic tests execute the immutable helper with the local Node
  `-e` runner, but the Desktop Process bridge, PATH resolution, stdin exchange,
  timeout, and error behavior remain unverified.
- Exact Desktop product/runtime compatibility and real-data import behavior
  remain unverified and require owner-run validation; neither will be inferred
  from local CLI or SDK versions.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Native contract and package skeleton | `016-01`–`016-02` | Native manifest/API contract, capability declarations, package layout, SemVer distinction, and local verification harness are established without replacing the active installation. |
| 2. Server-backed baseline and parity | `016-03`, `016-07`, `016-08`, `016-10` | Baseline server-backed surfaces remain available; provider refresh/reset/failover and storage auto-cleanup configuration preserve their approved behavior through native services, with source-backed safety rules and regression evidence. |
| 3. Local data and import | `016-04` | Local file helper is fixed and restricted; prompt, meeting and verified integrated Toolkit-state import is explicit, preview-first, backed up, idempotent, conflict-safe, non-destructive, local-only, and proven on synthetic data. Standalone task import remains unavailable pending verified source identity/schema/key. |
| 4. Prompt/capture surfaces and navigation | `016-05`, `016-09`, `016-11`, `016-12` | Scheduled/Saved Prompt lifecycle, existing meeting UI/controller behavior, and session-menu navigation are native and regression-tested. Meeting controller wiring depends on the separately dedicated Update 015 contract; live capture helpers remain gated and unimplemented here. |
| 5. Reconciliation and delivery evidence | `016-06` | All tasks `016-03`–`016-05` and `016-07`–`016-12` have evidence; tests/typecheck/package checks, docs, security review, diff review and manual validation matrix are complete. Desktop/runtime and real-data checks may remain explicitly unverified. No installation/reload/publication/commit or real-data operation occurs. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `gui/plugin.toml`, `gui/init.js`, `gui/app.js`, `gui/*.js`, `gui/tsconfig.json`, locales/icons | Add native GUI manifest, window half and app half with native declarative UI contributions/services; declare persistent Store names used by the app. | Current official GUI API; contract `1.21`; CommonJS; permission declarations `server-write`, `process`; check JS against the contract declarations when available. |
| `package.json`, `package-lock.json`, `vite.config.ts` | Point `./gui-experimental` at `gui/plugin.toml`; include GUI files; align `@opencode/plugin` and `@opencode/client` at `2.6.2`; remove GUI-bundle build assumption while retaining the server package and test runner. | Keep root version `0.1.0`; preserve unrelated lockfile resolution; do not remove dependencies still used for tests/server code until confirmed. |
| `src/index.ts`, `src/provider-usage/server.ts`, `src/storage-usage/server.ts`, RPC contracts | Preserve existing server-side authority and extend/adjust explicit RPC only where current payloads cannot support native UI. | Keep integrations/credentials on server. All app GUI RPC calls require `server-write`. |
| GUI domain modules under `src/*/ui/`, `src/gui.tsx` | Replace Solid/legacy contribution code with native node factories/components; retain shared visual and interaction requirements. | No old host-wide Style injection; use native semantic theme tokens and `ui.*`. |
| `gui/window-ui.js`, `gui/provider-storage-ui.js`, provider Store/RPC | Restore the legacy quota refresh lifecycle, reset snapshots/notices, automatic failover, manual session-model recovery, and preset/model-catalog lifecycle in the native GUI. | Use only declared native services; session-scoped quota reads/activation target the owning session's validated server; provider Settings/analytics and storage operations target the local server; refresh events use their server key. Preserve Update 012 opt-in, no-replay, no-global-default and current-session guards. Keep account/provider data local and out of logs. |
| `gui/app-setup.js`, scheduled runtime/contract, `gui/prompt-meeting-ui.js` | Require Saved Prompt references for new schedules, persist per-task variables, repair/convert legacy tasks, and refresh run history from app-to-window events; restore Saved Prompt manager hierarchy. | Use the shared ephemeral native Store signal for run-event invalidation; task schedule/history remains in its declared persistent Store. Events contain no prompt text. |
| `gui/provider-storage-ui.js`, `src/storage-usage/server.ts`, storage RPC/tests | Restore the report/auto schedule mode and category opt-ins in Settings; keep manual-preview history server-owned. | Do not change Update 013 defaults; category opt-in remains disabled until manual preview; schedule RPC preserves server-owned `previewSeen` and `lastRunAt`; planner continues enforcing category, age, item and byte limits. |
| `gui/app-setup.js`, meeting UI contract and `gui/prompt-meeting-ui.js` | Add a native app-owned bridge for existing MeetingCapture settings/state/actions and restore helper-health/egress UI. | Depends on the state/controller boundary settled in the separate Update 015 session. Do not start live-capture helpers here; imported helper paths are never executed on import/startup, and the fixed-helper Process boundary remains in force. |
| `gui/window-ui.js`, `gui/prompt-meeting-ui.js` | Add direct session-panel shortcuts for Scheduled Prompts and Saved Prompts. | Keep Saved Prompt insertion as a separate command; titles and accessible names are localized. |
| `gui/storage-helper.js`, existing stores | Add fixed local helper for file CRUD and import to `App.PluginDataDir`; reject static path/symlink escapes and use atomic file writes. | Process capability + local Node prerequisite; user-selected source; no shell; all operations local. Filesystem path checks are not race-free against concurrent ancestor replacement. |
| Old persisted records: integrated `scheduled-tasks.v1`, `meeting-capture.settings.v1`, provider preferences, prompt files, meeting files | Add user-run guided import with preview, verified schema/source identity, backup, idempotency, conflict refusal, source retention and explicit confirmation. Import tasks paused and capture disarmed. The standalone scheduler source is reported unavailable until verified. | Reuse `SPEC-scheduled-data-migration.md` source verification/safety constraints; only synthetic source DB/files are used in tests. |
| `tests/` | Replace legacy source-only checks with per-surface manifest/API/behavior contract tests, helper filesystem tests, and import safety tests. | Vitest; mocks for host RPC/process; temp synthetic filesystem/SQLite; no live credentials/data. |
| `README.md`, `docs/installation.md`, `docs/development.md`, `docs/reusable-prompts.md`, `docs/meeting-capture.md`, `DESIGN.md` | Describe native GUI package, version/hash distinction, capabilities and consent, local data root/import, and current compatibility/manual validation limits. | Do not claim an installed or visually validated result. |

### Implementation readiness

Conceptual requirements, dependencies, compatibility, security boundary, scope,
phases, acceptance criteria and verification are documented above and linked to
stable checklist tasks. The owner authorized local implementation by asking for
complete GUI migration and directing that no in-scope behavior be retired before
its native equivalent is verified; guided import and manifest capabilities
remain explicitly approved. The added parity tasks and separate Update 015
dependency are recorded in `history.md`. Real-data import, active Desktop
installation/reload, and live-capture helper implementation in this session
remain excluded.

## 6. Completion boundary

- Required criteria:
  - Package exports the native GUI manifest; no legacy GUI bundle is required
    or referenced as the active GUI entry point.
  - All currently implemented GUI flows have native contributions and retain
    their supported behavior, including the audited provider, scheduled-prompt,
    storage-cleanup, meeting UI/controller, Saved Prompt hierarchy and session
    navigation behaviors. Update 015 live-capture gates remain intact.
  - Existing supported data is never silently discarded/defaulted:
    preview-first import preserves source, IDs/revisions/references, settings,
    task schedules and histories; no duplicate scheduler starts. An unverified
    standalone source remains visibly unavailable rather than being guessed.
  - Process helper is fixed, local-only, no-shell, path-confined and gated by
    host permission; disclose that path checks are not race-free against a
    concurrent local path replacement. RPCs are gated by host `server-write`.
  - Correct SemVer/package versus Git-revision and GUI-contract distinctions
    are documented.
- Required verification:
  - Automated: focused regression tests for provider refresh/reset/failover and
    model catalog/preset lifecycle; scheduled prompt references/variables/run
    events; Saved Prompt counts/disclosure/empty states; storage schedule
    mode/category opt-ins and server-owned preview gates; meeting controller UI
    states; and session shortcuts. Also run native manifest/API tests,
    import/helper tests against synthetic fixtures, `npm test`,
    `npm run typecheck`, native package/layout validation replacing the legacy
    GUI bundle build, `git diff --check`, and an `npm pack --dry-run`
    package-size/file-list comparison against `HEAD`.
  - User-run manual: installed Desktop reports the native GUI plugin active;
    accept/deny capabilities; inspect each major panel/dialog/settings flow;
    verify provider refresh/reset/failover controls, scheduled/Saved Prompt
    lifecycle, report/auto storage controls on a synthetic/test profile,
    existing meeting state controls, session shortcuts, and supported
    integrated-state preview, backup, confirmation, import and idempotency on
    an explicitly chosen test copy; confirm standalone task import reports
    unavailable; verify no writes before confirmation and source retained
    after success. Do not use real user data or run a cleanup operation during
    this validation.
  - Manual Desktop checks are distinct from automated/source checks. They may
    remain unverified for local-source completion if reported explicitly.
- Documentation to update: `README.md`, `docs/installation.md`,
  `docs/development.md`, `docs/reusable-prompts.md`,
  `docs/meeting-capture.md`, `DESIGN.md`, and Update 016 records.
- Rollback or cutover boundary: leave old source files and imported source data
  intact. No live cutover is performed by the agent. User can retain the old
  installed revision; migration is not complete until user confirms new GUI
  compatibility and data import.
- Conditions for `completed`: every local acceptance criterion has evidence,
  the migration never touches real data during agent tests, docs/records are
  synchronized, and Desktop/data-import checks are either user-reported or
  explicitly marked unverified. Do not call the result fully verified without
  direct Desktop/runtime evidence.
