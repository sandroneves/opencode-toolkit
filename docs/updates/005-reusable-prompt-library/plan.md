# Update Plan — 005: Reusable Prompt Library and Invocation

**Approved**: 2026-12-13 - user: "De acordo para todas as sugestões de alteração, tá? Pode atualizar o plano integralmente"

## Update status

- **ID:** `005`
- **Status:** `completed`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Dedicated session title:** `Atualização 005 - Biblioteca de Prompts - Concluída`
- **Situation:** Source-only delivery and follow-ups are complete. The user reports that an earlier build successfully created and invoked a prompt through the command-bar shortcut. The duplicate modal heading is removed, the nonworking composer pill is removed per user request, and Saved prompts is available from the existing Actions menu in source. Latest automated checks pass. Desktop behavior for the new Actions-menu path and visual compatibility remain unverified and are not claimed.
- **Next action:** None for local source scope. Any validation of the rebuilt Desktop plugin is a separate user-run step; no installation or Desktop launch was performed.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Scheduled Prompts V1](../../../spec/SPEC-scheduled-prompts.md) · [Update 003](../003-scheduled-prompt-save/plan.md) · [OpenCode GUI plugin guide for v2.5.1](https://github.com/anomalyco/opencode/blob/v2.5.1/services/site/src/docs/content/build/plugins/gui/index.mdx)

## 1. Request, proposal, and scope

### Request and context

The user asked to save and register reusable, pre-made prompts and invoke them from a composer pill, a chat command, or the right-side view. The user clarified that:

- The library is personal and available across conversations.
- Each prompt is a Markdown file (`.md`) in a Toolkit-managed personal folder.
- A prompt has a unique title, a Markdown body, and zero or more free-form tags. Lists are alphabetized by title.
- YAML front matter stores the title and tags; the remaining Markdown is the prompt body.
- `{{name}}`-style placeholders produce required text fields when the prompt is selected. Repeated placeholders share one value. Variable types, defaults, and optional fields are not part of V1.
- Selecting a prompt fills the current composer without sending it automatically.
- The original V1 request included a compact composer-pill menu, the `/prompt` menu entry, and a separate right-side panel.
- The user approved the review recommendations, including management outside a chat, title search, a single tag filter, editor hints, multiline values, and a compatibility gate before implementation.

The user later reported that the pill did nothing, then explicitly changed that
requirement: remove the saved-prompts pill and put the shortcut in the existing
**Actions** button menu instead. Keep `/prompt` and the right-side manager's
**Use** action. The user also reported successful prompt creation and invocation
via the command-bar shortcut; that is user-reported evidence for the earlier
build only.

The user’s words included: “Salvar, cadastrar, próptis, pré-prontos”; “chamar eles através de uma pílula ... através de um comando no chat ... visão lateral do lado direito”; and “prompt seria um .md ... naquele campo onde é o preenchimento poderia ser solicitada a inserção do valor.”

### Objective

Give the user a personal, reusable Markdown prompt library whose templates can be tagged, filled with required values, and inserted into the current chat composer through the Actions menu, `/prompt`, or the right-side manager, without submitting the resulting prompt.

### Scope

- Included:
  - Create, edit, and delete prompt files through the Desktop GUI. Use a Toolkit-managed, user-level directory independent of the workspace, chat, and installed plugin bundle.
  - Store a unique title and zero or more free-form tags in YAML front matter; keep the prompt body as Markdown.
  - Show detected variables in the editor; accept required multiline text and reuse a value for repeated occurrences.
  - Sort prompt titles alphabetically and prevent duplicates. Add title search and a single active tag filter to the side panel and slash picker.
  - Do not register a saved-prompts composer pill. Add a localized Saved prompts item to the existing Actions menu; it runs the existing reusable-prompt command. Keep the `/prompt` slash entry and the right-side manager's Use action.
  - Provide a Settings page for management when no conversation is open.
  - Insert only into the conversation and routing visit that initiated invocation, for review and manual sending.
  - Keep parsing, validation, placeholder expansion, and file-store behavior testable without OpenCode host APIs.
- Excluded:
  - Scheduling, recurring execution, direct sending, or automatic submission of a saved prompt.
  - Shared/team libraries, project-specific or chat-specific libraries, and cross-device synchronization.
  - Importing files from arbitrary paths, bulk import/export, external-editor workflows or live file watching, favorites, and saving a draft as a template. Preserve these as follow-up candidates where useful.
  - TUI/web support and a promise that typing `/prompt` and pressing Enter without selecting the Toolkit entry opens the picker.
  - Typed, defaulted, optional, or conditional variables; nested templates; and template code execution.
  - Changes to scheduled-prompt records, migration of existing user data, plugin installation/reload, publication, or deployment.

## 2. Procedure, conditions, and authorization

- Approved now: Revise the local plan, execution checklist, history, and registry entry for update `005`. The user first authorized source implementation with runtime validation deferred, then explicitly approved completing source-only delivery without the disposable Desktop environment: “Sim, eu quero. Pode dar continuidade à implementação e conclua sem este critério de entrega que você citou”. This waives `G01`–`G03` and runtime evidence as completion requirements for this update; it does not establish or claim Desktop compatibility.
- Authorized by the user on `2026-12-13`: launch the packaged Desktop 2.5.1 on the current Windows profile for `005-00`, accepting possible `opencode://` registration and inspection/removal of a conflicting Electron shortcut. The initial attempt used `OPENCODE_DESKTOP_TEST_ROOT`; after its Documents-path gap was found, test-onboarding mode was used to keep app data and Documents under its generated temp root. Use synthetic test content.
- Still requires separate authorization: Changes to the active Desktop/plugin configuration; reading or writing existing user data; live prompt dispatch; installation, publication, deployment, or cutover. No additional Desktop launch, UI/account inspection, real profile access, or live prompt dispatch is authorized or needed for this source-only delivery.
- Isolation: Automated filesystem tests use temporary directories. Desktop verification uses the packaged `OPENCODE_TEST_ONBOARDING=1` path, which creates a generated temp profile, redirects Electron's Documents path inside that temp root, and uses an in-memory CLI database. It takes precedence over and ignores `OPENCODE_DESKTOP_TEST_ROOT`. Set `OPENCODE_CONFIG_DIR` to a known disposable config containing only the test probe and its `service.json`; the bundled CLI honors this override even when test-onboarding sets generated XDG paths. Before launch, use the bundled CLI's `service set port <free-port>` with a fresh, empty temporary `XDG_STATE_HOME`; this writes only `<OPENCODE_CONFIG_DIR>\service.json` and checks/stops only the fresh state's service registration. At Desktop launch, test-onboarding creates another fresh XDG state root, preventing discovery of the active profile's service registration. Verify the configured port is free and later confirm the test process actually starts on it; packaged source does not guarantee the second Electron instance acquires its single-instance lock. Clear inherited `OPENCODE_*` session/client/config/database overrides and provider credentials. The test workspace must contain no `opencode.json` or `.opencode/opencode.json[c]`; its only project-level test artifact is the synthetic `.opencode/commands/prompt.md` collision fixture. Do not rely on an unverified project-config-disable environment variable. Use synthetic drafts/templates and a schema-valid provider-use denial policy. Do not read or mutate scheduled-prompt data. The packaged host can still change OS-level protocol/shortcut state; the user explicitly authorized those effects for this gate on `2026-12-13`. This authorization does not extend to existing workspace/config data, prompt dispatch, or active plugin configuration.

## 3. Analysis and decisions

### Current state and affected contracts

- No reusable prompt library or prompt-template storage was found in the current source or specs.
- Scheduled prompts are a separate task feature. Their records require a destination session and schedule; `src/scheduled-prompts/main.ts` persists scheduled tasks through `ctx.storage.store`, and `spec/SPEC-scheduled-prompts.md` defines their scheduling and delivery semantics. Update `003` addresses scheduled-prompt saving and reinstall verification, not reusable templates.
- The GUI already has a `ComposerPill` contribution in `src/gui.tsx`; `src/scheduled-prompts/ui/register.tsx` registers a `Panel` in the `side` region and a slash `Command`. These are existing extension patterns, not an existing reusable library.
- The local packages pin `@opencode/plugin` and `@opencode/client` at `2.5.1`. The installed GUI types (`host-apis.d.ts`, `main.d.ts`, `registries.d.ts`) expose composer insertion, dialogs and GUI registrations. The composer acts on the session routed at call time; retaining a composer reference does not pin it to a session. The panel is session-bound; a `SettingsPage` is the independent management surface.
- The v2.5.1 host [combines GUI and workspace commands without deduplicating slash names](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/model.ts#L352-L381). Its [inline slash selection consumes text but preserves attachments](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/editor/interaction.ts#L474-L493) before the GUI action runs. [Direct text submission has a separate command path](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/client-slash-command.ts#L8-L26). These are source findings, not Desktop test results.
- `ctx.app` exposes metadata, not a writable data path; `ctx.storage.store` uses the host database. The candidate for actual `.md` files is Electron's per-user `userData` directory plus `opencode-toolkit/prompts/`, resolved only in `main`. The [v2.5.1 Desktop host shows `OPENCODE_DESKTOP_TEST_ROOT` isolation](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/desktop/src/main/lifecycle/configure.ts#L51-L101); actual profile/path isolation was waived and remains unverified.
- The installed packaged app's startup may register the `opencode://` protocol handler on Windows and inspect/remove an Electron shortcut outside a test root. The user authorized those possible effects for an earlier attempt, but later waived Desktop testing for this delivery; no further launch is planned.
- Candidate implementation areas are `src/reusable-prompts/` (new core, storage, contract, and UI modules), `src/gui.tsx`, `src/i18n.ts`, tests, and a durable feature spec. Exact module boundaries may follow the existing Toolkit conventions during implementation.
- Prompt content and variable values are user-authored data. Treat them as literal text, never as executable templates or HTML. Keep values in memory until insertion; do not persist them separately or log them. Once inserted, they are subject to the host's normal draft and manual-send behavior.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Keep the library distinct from scheduled prompts. | Reuse scheduled-task records or extend their editor. | The user asked for immediate reusable templates; scheduled tasks have different destination, timing, and delivery behavior. A separate store avoids changing scheduler semantics or its records. |
| Store one Markdown file per prompt in a user-level Toolkit directory. | Keep prompt bodies only in the existing JSON store; import arbitrary workspace files. | The user asked for `.md` files in a personal Toolkit folder. Files are available across chats and remain separate from project workspaces. Use a stable file identity so title edits do not require changing identity. |
| Use YAML front matter for `title` and `tags`; keep the remaining file as Markdown body. | Put metadata in filenames or introduce a separate database schema. | The user confirmed front matter. The codec must accept only the supported metadata shape and preserve unrelated or invalid files rather than silently deleting them. |
| Use free-form tags and alphabetical title order; reject duplicate titles. | Categories, manual ordering, or duplicate names. | Search in the panel and slash picker matches title substrings case-insensitively and combines with one exact normalized tag filter. Multiple tags may be assigned; only one may be active as a filter. |
| Use `{{name}}` and collect required plain-text values before insertion. | Typed/default fields or arbitrary template code. | Use ASCII letters or `_` at the start, then ASCII letters, digits, or `_`. Names are case-sensitive; fields appear in first-occurrence order. `\{{name}}` produces literal `{{name}}` without asking for a value. Unrecognized markers remain literal. Whitespace-only values are rejected; otherwise preserve multiline input verbatim and substitute once. |
| Use the existing Actions menu, `/prompt`, and right-side manager's Use action; do not register a composer pill. | Keep the pill, repair its click behavior, or add a new custom button. | The user explicitly asked to remove the nonworking pill and use the Actions button. The Actions-menu item delegates to the existing reusable-prompt command, avoiding a second picker flow. |
| Bind invocation to the originating session and routing visit. | Insert into a background conversation or follow the active conversation. | Revalidate session identity and visit immediately before inserting, without an asynchronous gap. Any navigation away, including A→B→A, cancels with a localized notice. Never write to a different draft. Block in shell mode or when there is no usable normal composer; management in Settings remains available. |
| Support selecting the Toolkit slash-menu entry, not raw Enter. | Intercept raw slash text or replace a workspace command. | Give the entry a distinct localized label (e.g. `Prompts salvos` in pt-BR). Verify selection by Toolkit identity when `/prompt` collides. If the tested host cannot distinguish it, validate `/toolkit-prompts` as an alternate name without replacing the other command; if neither works, stop and record the blocker. The inline host may already have cleared text; promise preservation only from the state the plugin receives. |
| Use a local file store with serialized mutations, stale-write checks, and static path confinement. | Last-write-wins, workspace storage, database-only records, or native per-platform filesystem handles. | In `main`, serialize title checks and writes across Desktop windows; compare a revision of the loaded file before editing or deleting. Reject traversal and pre-existing symlink/junction escapes, and reject stale actions with reload guidance. External editing is not a supported workflow, but detected file changes must not be silently overwritten. Accept the residual TOCTOU risk from a hostile same-user process concurrently replacing paths: portable Node path-based APIs do not provide race-free handle-relative traversal, and the V1 threat model assumes trusted, non-concurrently-mutated `userData`. |
| Isolate the Desktop test profile, Documents path, project config, CLI service, and inherited environment. | Treat `OPENCODE_DESKTOP_TEST_ROOT` alone as a complete sandbox, or let two profiles share the default CLI port. | Use `OPENCODE_TEST_ONBOARDING=1` for generated profile/Documents storage, `OPENCODE_CONFIG_DIR` for a disposable probe config with a distinct service port, a fresh generated state root, a workspace with no project config files, cleared inherited overrides, and provider-use denial. Verify the port is free and the test service owns it. Host-level protocol/shortcut effects were separately authorized by the user. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| GUI APIs are experimental and the project pins `@opencode/plugin` at `2.5.1`. | Types and source do not prove behavior in Desktop. | Source-contract tests cover registrations and routing helpers. Desktop menu behavior, draft effects, modal lifecycle, no-chat behavior, and process/OS isolation remain unverified; do not claim host compatibility. |
| The file-store directory and write behavior are new for this feature. | Incorrect path selection or partial writes could lose user-authored prompts. | Use the host’s per-user data path, isolate files under a Toolkit-owned `prompts/` directory, validate paths, write atomically, and test failures with a temporary filesystem. |
| Path-based checks cannot prevent a hostile concurrent process running as the same user from swapping symlinks/junctions between validation and filesystem use. | A check/use race could redirect a path-based operation outside `userData`. | V1 explicitly accepts this residual under the trusted, non-concurrently-mutated `userData` threat assumption. Static escaping links are rejected and tested. Race-free protection would require platform-specific/native handle-relative filesystem operations and is outside this update's implementation scope. |
| Markdown front matter or one file may be malformed or unreadable. | One bad prompt could prevent the entire library from loading or risk data loss. | Parse and validate each file independently; report invalid entries, preserve the source file, and keep other valid prompts available. |
| Prompt bodies and variable values may contain hostile or sensitive text. | Logging, HTML rendering, or recursive template expansion could expose or reinterpret content. | Render content as text, use single-pass literal replacement, do not execute Markdown or HTML, and do not log prompt bodies or filled values. |
| Menus and dialogs may have different lifetimes. | Trigger dismissal can interrupt the picker or variable form. | Source owns the picker/form in host dialogs and includes cancellation/focus contracts. Host lifecycle, keyboard selection, focus return, and long-list scrolling remain unverified. |

### Open questions

- The user waived the Desktop compatibility gate and runtime checks for this source-only delivery. `G01`–`G03` were not run or passed and are not required for update `005` completion. Desktop support, visual behavior, account/service isolation, and actual user-data path behavior remain unverified; do not make host compatibility claims. Do not inspect the possibly created Documents path or account metadata, and do not relaunch Desktop under this update.

### V1 file and data contract

One UTF-8 `.md` per prompt, with a stable, Toolkit-generated filename unrelated to the title. The YAML front matter has `title` (nonblank string) and `tags` (list of strings, `[]` when empty). Trim titles/tags; reject titles that match after trimming and case-insensitive comparison. Treat empty tags as absent and deduplicate normalized tags case-insensitively. The Markdown body must be nonblank and is preserved as authored, including line breaks. The body, not front matter, is inserted. Validate the YAML data shape and never accept it as executable input. Example:

```markdown
---
title: Revisão de código
tags: [revisão, testes]
---
Revise o trecho abaixo para {{cliente}}:

{{trecho}}

Resuma os riscos para {{cliente}}. Para explicar a sintaxe, mostre \{{exemplo}}.
```

The editor shows `cliente` and `trecho`; invocation asks for each once. `trecho` can contain multiple lines. The last marker is inserted literally. The file retains its original template; no filled value is written back.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 0. Desktop compatibility gate | `005-00` | Waived for source-only delivery by explicit user decision on 2026-12-13. Not run or passed; no Desktop compatibility claim. |
| 1. Markdown store and template rules | `005-01` | Source implementation and automated codec/storage/failure-isolation tests pass; the accepted concurrent path-replacement residual is documented. |
| 2. Library management | `005-02` | Source registers the shared side-panel/Settings manager and implements search, filtering, editing, and recovery states; source-contract tests pass. |
| 3. Invocation surfaces | `005-03` | Source implements all three invocation routes, required variables, route guards, and insertion without a send call; source-contract tests pass. Host gestures and draft behavior are unverified. |
| 4. Integration and release evidence | `005-04` | Localization, documentation, focused/full automated tests, typecheck, and GUI build are complete. Desktop runtime checks are waived and remain unverified. |
| 5. Modal heading follow-up | `005-05` | The `/prompt` dialog shows its title and description once; the modal's accessible heading remains, and the embedded picker content does not repeat it. |
| 6. Actions menu and pill removal | `005-06` | No saved-prompts composer pill is registered; the localized Actions-menu item invokes the existing reusable-prompt command. |

The user waived `G01`–`G03` for source-only completion. They were not performed,
are not marked passed, and cannot support a Desktop compatibility claim. The
remaining `S`, `M`, `I`, and `V` criteria below are interpreted as source and
automated-contract criteria only; no host-rendered or visual outcome is asserted.

| ID | Acceptance criterion |
|---|---|
| `G01` | WAIVED for this delivery; no Desktop gesture or host insertion result was tested. |
| `G02` | WAIVED for this delivery; slash collision, raw Enter, draft/attachment behavior, host navigation, and Home behavior were not tested. |
| `G03` | WAIVED for this delivery; actual Desktop profile and prompt-path isolation were not tested. |
| `S01` | Saving a valid prompt creates exactly one `.md` with the specified front matter and body; reopening the app restores it, and renaming it preserves the file identity. |
| `S02` | Empty titles/bodies and duplicate titles are rejected; two simultaneous creates with equivalent titles leave exactly one file. |
| `S03` | A malformed or unreadable file is reported without mutating it or preventing other templates from loading. Traversal and pre-existing links/junctions resolving outside the managed root are rejected; protection against a hostile concurrent path replacement is an accepted V1 residual. |
| `S04` | A failed write leaves the previous valid file intact. A stale edit or delete from another window is rejected with reload guidance and does not undo the newer write. |
| `S05` | `{{cliente}}` twice produces one case-sensitive field and two replacements. Escaped or unrecognized markers are literal; multiline values are preserved, and values containing markers are not parsed again. |
| `S06` | Logs omit template bodies and filled values on success and failure. Invocation does not modify the template file or create a separate value store. |
| `M01` | Source registers the shared manager for the side panel and Settings and exposes create/edit/delete actions; host availability and Home behavior are not asserted. |
| `M02` | Pure filtering sorts titles, intersects title search with one tag, and clears correctly; source includes distinct loading, empty, no-results, and failure states. |
| `M03` | Source detects variables in first-occurrence order and preserves the editor after failed saves; source-contract tests verify these paths. |
| `M04` | Source routes deletion through confirmation and deletes only the selected current revision; host dialog behavior is not asserted. |
| `I01` | The original pill criterion was superseded by the user's later request; source registers no reusable-prompts composer pill. |
| `I02` | Source registers the `/prompt` command and searchable picker; slash selection/collisions and raw Enter behavior are unverified and waived. |
| `I03` | Pure helpers and source contracts cover one required field per distinct marker, whitespace validation, and no-variable insertion. |
| `I04` | Source cancellation paths do not insert; successful insertion calls the composer insertion/focus APIs. Host focus restoration is not asserted. |
| `I05` | Source uses the composer insertion API and has no send/dispatch call on supported routes. Host text/attachment merge behavior is not asserted. |
| `I06` | Pure route guards and source contracts cover A→B, A→B→A, unsupported composer contexts, and cancellation without insertion. |
| `U01` | The `/prompt` dialog uses the host modal title/description once; its embedded picker omits the duplicate internal heading without removing the dialog's accessible name/description. |
| `I07` | The existing Actions menu shows a localized Saved prompts entry and dispatches the existing `reusable-prompts-open` command; no composer pill is registered. |
| `V01` | All new strings are in the supported locale catalog; the durable spec and user guide explain Actions-menu and slash behavior, management from Settings, file location, variable syntax, and draft/secret boundaries. |
| `V02` | Focused tests, full suite, typecheck, and GUI build pass on the settled source. Desktop runtime, visual behavior, restart-in-host, and coexistence outcomes are outside this source-only delivery and remain unverified. |

## 5. Technical plan

```mermaid
flowchart LR
    Management["Side panel or Settings"] -->|List and manage| Store["Desktop main: validated library IPC"]
    Store --> Files["Personal folder: one Markdown file per prompt"]
    Actions["Actions menu command"] --> Select["Select template"]
    Slash["Toolkit slash-menu entry"] --> Select
    Management -->|Use from side panel| Select
    Store -->|Template data| Select
    Select --> Form["Collect variables if needed"]
    Form --> Guard{"Originating visit still active and composer usable?"}
    Guard -->|Yes| Draft["Insert into draft; never send"]
    Guard -->|No| Cancel["Cancel with notice; no draft write"]
```

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/reusable-prompts/core.ts` (new) | Pure Markdown front-matter codec, title/tag validation, placeholder parsing, and single-pass rendering. | Keep behavior independent of Desktop APIs so Vitest can cover it. Use no template evaluation. |
| `src/reusable-prompts/main.ts` (new) | Per-user file store, static root confinement, atomic replacement, serialized mutations, revision checks, and per-file fault isolation. | Use Electron's `userData` in main and an injected test root. Actual Desktop path isolation is unverified. Stage replacements in the same directory and do not remove the old file before replacement succeeds. |
| `src/reusable-prompts/contract.ts` (new) | Validated IPC for list/create/update/delete, including stable IDs, revisions for writes, and actionable failure categories. | Do not accept filesystem paths from the renderer. Submit variable values only to the local invocation flow; they do not cross file-store IPC. |
| `src/reusable-prompts/ui/` (new) | Shared panel/Settings editor, title and tag filtering, picker, and variable form. | Keep invocation state scoped to the window and routing visit; use host dialog/focus conventions and never intercept ordinary chat submission. Refresh shared library views after committed changes. |
| `src/gui.tsx` | Register the reusable-prompts main setup and GUI setup; add the Saved prompts item to the existing Actions menu. | Dispatch through the published reusable prompt command. Do not alter or remove scheduled-prompt registrations. |
| `src/i18n.ts` | Add all library, validation, variable-form, empty/error, confirmation, and Actions-menu copy across supported locales. | Follow current catalog structure and locale tests. |
| `tests/reusable-prompts-*.test.ts` (new) | Test codec, storage, UI contracts, tag filtering, variables, and Actions/slash/panel invocation routes with mocked host APIs and temporary files. | No live prompt dispatch or writes to the user’s actual Toolkit data directory. |
| `spec/SPEC-reusable-prompts.md` (new) | Record shipped behavior, supported file format, boundaries, and verification commands. | Add the capability to `spec/capability-map.md` only when the feature is implemented. |

## 6. Completion boundary

- Required criteria: Source-only `S01`–`S06`, `M01`–`M04`, `I01`–`I07`, `U01`, and `V01`–`V02` have evidence. The user explicitly waived `G01`–`G03` and Desktop runtime portions of `V02`; those were not run or passed.
- Required verification: Focused reusable-prompt tests; `npm test`; `npm run typecheck`; `npm run build:gui`; `git diff --check`. No Desktop launch is required or authorized for source-only completion. Do not claim runtime or visual compatibility. Test no-send behavior with synthetic prompts and no live provider requests.
- Documentation to update: Add `spec/SPEC-reusable-prompts.md`; update `spec/capability-map.md` and the user-facing README or guide; synchronize the execution and history records and update registry.
- Rollback or cutover boundary: The feature uses an isolated Toolkit-owned directory and does not migrate or modify scheduled-prompt records. Rollback disables/removes the feature code but retains user-created `.md` prompt files; any deletion of those files requires a separate explicit user action.
- Conditions for `completed`: Every source-only required criterion has evidence; focused and full automated checks, typecheck, and GUI build pass; `G01`–`G03` and Desktop runtime criteria are explicitly waived and recorded as unverified; no live prompt dispatch, scheduled-data migration, install, publication, deployment, or Desktop compatibility is claimed.
