# Update Plan — 005: Reusable Prompt Library and Invocation

**Approved**: 2026-12-13 - user: "De acordo para todas as sugestões de alteração, tá? Pode atualizar o plano integralmente"

## Update status

- **ID:** `005`
- **Status:** `pending`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** Revised plan approved; Desktop compatibility is not yet proven.
- **Next action:** Begin Task `005-00` when implementation is requested.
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
- V1 includes a compact composer-pill menu, the `/prompt` menu entry for opening the picker, and a separate right-side panel that manages and invokes prompts.
- The user approved the review recommendations, including management outside a chat, title search, a single tag filter, editor hints, multiline values, and a compatibility gate before implementation.

The user’s words included: “Salvar, cadastrar, próptis, pré-prontos”; “chamar eles através de uma pílula ... através de um comando no chat ... visão lateral do lado direito”; and “prompt seria um .md ... naquele campo onde é o preenchimento poderia ser solicitada a inserção do valor.”

### Objective

Give the user a personal, reusable Markdown prompt library whose templates can be tagged, filled with required values, and inserted into the current chat composer from the three requested entry points, without submitting the resulting prompt.

### Scope

- Included:
  - Create, edit, and delete prompt files through the Desktop GUI. Use a Toolkit-managed, user-level directory independent of the workspace, chat, and installed plugin bundle.
  - Store a unique title and zero or more free-form tags in YAML front matter; keep the prompt body as Markdown.
  - Show detected variables in the editor; accept required multiline text and reuse a value for repeated occurrences.
  - Sort prompt titles alphabetically and prevent duplicates. Add title search and a single active tag filter to the side panel and slash picker; keep the composer pill as a compact alphabetical menu.
  - Provide all three invocation paths, plus a Settings page for management when no conversation is open and a command-palette entry as a keyboard alternative subject to the Desktop gate.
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

- Approved now: Revise the local plan, execution checklist, history, and registry entry for update `005`. Approval of the plan is not a request to implement it.
- Requires separate authorization: Source-code implementation, changes to the active Desktop configuration, operations on real user data, live prompt dispatch, installation, publication, deployment, or cutover.
- Isolation: Automated filesystem tests use temporary directories. Desktop verification uses a disposable profile and synthetic drafts/templates, with no live provider calls. Do not read or mutate scheduled-prompt data. If isolation cannot be demonstrated, stop before launching the compatibility harness.

## 3. Analysis and decisions

### Current state and affected contracts

- No reusable prompt library or prompt-template storage was found in the current source or specs.
- Scheduled prompts are a separate task feature. Their records require a destination session and schedule; `src/scheduled-prompts/main.ts` persists scheduled tasks through `ctx.storage.store`, and `spec/SPEC-scheduled-prompts.md` defines their scheduling and delivery semantics. Update `003` addresses scheduled-prompt saving and reinstall verification, not reusable templates.
- The GUI already has a `ComposerPill` contribution in `src/gui.tsx`; `src/scheduled-prompts/ui/register.tsx` registers a `Panel` in the `side` region and a slash `Command`. These are existing extension patterns, not an existing reusable library.
- The local packages pin `@opencode/plugin` and `@opencode/client` at `2.5.1`. The installed GUI types (`host-apis.d.ts`, `main.d.ts`, `registries.d.ts`) expose composer insertion, dialogs and GUI registrations. The composer acts on the session routed at call time; retaining a composer reference does not pin it to a session. The panel is session-bound; a `SettingsPage` is the independent management surface.
- The v2.5.1 host [combines GUI and workspace commands without deduplicating slash names](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/model.ts#L352-L381). Its [inline slash selection consumes text but preserves attachments](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/editor/interaction.ts#L474-L493) before the GUI action runs. [Direct text submission has a separate command path](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/composer/client-slash-command.ts#L8-L26). These are source findings, not Desktop test results.
- `ctx.app` exposes metadata, not a writable data path; `ctx.storage.store` uses the host database. The candidate for actual `.md` files is Electron's per-user `userData` directory plus `opencode-toolkit/prompts/`, resolved only in `main`. The [v2.5.1 Desktop host shows `OPENCODE_DESKTOP_TEST_ROOT` isolation](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/desktop/src/main/lifecycle/configure.ts#L51-L101); the gate must verify that it works in the chosen test runtime.
- Candidate implementation areas are `src/reusable-prompts/` (new core, storage, contract, and UI modules), `src/gui.tsx`, `src/i18n.ts`, tests, and a durable feature spec. Exact module boundaries may follow the existing Toolkit conventions during implementation.
- Prompt content and variable values are user-authored data. Treat them as literal text, never as executable templates or HTML. Keep values in memory until insertion; do not persist them separately or log them. Once inserted, they are subject to the host's normal draft and manual-send behavior.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Keep the library distinct from scheduled prompts. | Reuse scheduled-task records or extend their editor. | The user asked for immediate reusable templates; scheduled tasks have different destination, timing, and delivery behavior. A separate store avoids changing scheduler semantics or its records. |
| Store one Markdown file per prompt in a user-level Toolkit directory. | Keep prompt bodies only in the existing JSON store; import arbitrary workspace files. | The user asked for `.md` files in a personal Toolkit folder. Files are available across chats and remain separate from project workspaces. Use a stable file identity so title edits do not require changing identity. |
| Use YAML front matter for `title` and `tags`; keep the remaining file as Markdown body. | Put metadata in filenames or introduce a separate database schema. | The user confirmed front matter. The codec must accept only the supported metadata shape and preserve unrelated or invalid files rather than silently deleting them. |
| Use free-form tags and alphabetical title order; reject duplicate titles. | Categories, manual ordering, or duplicate names. | Search in the panel and slash picker matches title substrings case-insensitively and combines with one exact normalized tag filter. Multiple tags may be assigned; only one may be active as a filter. The pill remains an unfiltered alphabetical list. |
| Use `{{name}}` and collect required plain-text values before insertion. | Typed/default fields or arbitrary template code. | Use ASCII letters or `_` at the start, then ASCII letters, digits, or `_`. Names are case-sensitive; fields appear in first-occurrence order. `\{{name}}` produces literal `{{name}}` without asking for a value. Unrecognized markers remain literal. Whitespace-only values are rejected; otherwise preserve multiline input verbatim and substitute once. |
| Use all three entry points, with the pill opening a compact menu and `/prompt` opening the picker. | Start with one surface or make the pill open the full panel. | The user requested all three and selected a compact pill menu. The right-side panel also manages the library. |
| Bind invocation to the originating session and routing visit. | Insert into a background conversation or follow the active conversation. | Revalidate session identity and visit immediately before inserting, without an asynchronous gap. Any navigation away, including A→B→A, cancels with a localized notice. Never write to a different draft. Block in shell mode or when there is no usable normal composer; management in Settings remains available. |
| Support selecting the Toolkit slash-menu entry, not raw Enter. | Intercept raw slash text or replace a workspace command. | Give the entry a distinct localized label (e.g. `Prompts salvos` in pt-BR). Verify selection by Toolkit identity when `/prompt` collides. If the tested host cannot distinguish it, validate `/toolkit-prompts` as an alternate name without replacing the other command; if neither works, stop and record the blocker. The inline host may already have cleared text; promise preservation only from the state the plugin receives. |
| Use a local file store with serialized mutations and stale-write checks. | Last-write-wins, workspace storage, or database-only records. | In `main`, serialize title checks and writes across Desktop windows; compare a revision of the loaded file before editing or deleting. Reject stale actions with reload guidance. External editing is not a supported workflow, but detected file changes must not be silently overwritten. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| GUI APIs are experimental and the project pins `@opencode/plugin` at `2.5.1`. | Types and source do not prove behavior in Desktop. | Gate `005-00` tests supported gestures, routing, draft effects, the pill-to-form handoff, no-chat management, and isolation before file-store implementation. |
| The file-store directory and write behavior are new for this feature. | Incorrect path selection or partial writes could lose user-authored prompts. | Use the host’s per-user data path, isolate files under a Toolkit-owned `prompts/` directory, validate paths, write atomically, and test failures with a temporary filesystem. |
| Markdown front matter or one file may be malformed or unreadable. | One bad prompt could prevent the entire library from loading or risk data loss. | Parse and validate each file independently; report invalid entries, preserve the source file, and keep other valid prompts available. |
| Prompt bodies and variable values may contain hostile or sensitive text. | Logging, HTML rendering, or recursive template expansion could expose or reinterpret content. | Render content as text, use single-pass literal replacement, do not execute Markdown or HTML, and do not log prompt bodies or filled values. |
| Menus and dialogs may have different lifetimes. | Closing the pill can unmount the form; cancellation can lose focus. | Own the form outside the ephemeral pill menu. Verify keyboard selection, Escape, focus return, and a list long enough to scroll. |

### Open questions

- No unresolved product decisions. Desktop support and isolation remain unverified. If the gate cannot prove a required path, record the observed behavior and seek approval for any scope change rather than silently removing it.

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
| 0. Desktop compatibility gate | `005-00` | Verify the pinned host and isolated profile with a throwaway in-memory prompt; stop if a required behavior cannot be proven. |
| 1. Markdown store and template rules | `005-01` | Safe per-user file-store and pure parser/template tests pass; invalid files do not prevent valid prompts from loading. |
| 2. Library management | `005-02` | The right-side panel and Settings share management; the library supports title search, a single tag filter, and editor variable hints. |
| 3. Invocation surfaces | `005-03` | All three confirmed paths resolve variables without sending, follow the Desktop gate's draft behavior, and cancel on navigation. |
| 4. Integration and release evidence | `005-04` | Localization, durable feature documentation, focused/full tests, typecheck, GUI build, and synthetic Desktop verification are complete; no scheduled-prompt data or live session is changed. |

Required observable outcomes (mapped to tasks and evidence in the checklist):

| ID | Acceptance criterion |
|---|---|
| `G01` | Before implementing storage, an isolated Desktop prototype on `2.5.1` opens each of the three surfaces and inserts a synthetic in-memory template without making a session-send call. Verify the optional keyboard path separately. |
| `G02` | The gate records actual inline selection, raw Enter, a duplicate slash name, existing text and attachments, cancellation, A→B and A→B→A, shell/subagent mode, and management from Home. The supported slash entry is distinguishable, and required paths do not send. |
| `G03` | The gate confirms the candidate template path is under the disposable profile, outside the workspace and installation, and uses no real user data. |
| `S01` | Saving a valid prompt creates exactly one `.md` with the specified front matter and body; reopening the app restores it, and renaming it preserves the file identity. |
| `S02` | Empty titles/bodies and duplicate titles are rejected; two simultaneous creates with equivalent titles leave exactly one file. |
| `S03` | A malformed or unreadable file is reported without mutating it or preventing other templates from loading. Path references outside the managed root, including links and junctions that resolve outside it, are not followed. |
| `S04` | A failed write leaves the previous valid file intact. A stale edit or delete from another window is rejected with reload guidance and does not undo the newer write. |
| `S05` | `{{cliente}}` twice produces one case-sensitive field and two replacements. Escaped or unrecognized markers are literal; multiline values are preserved, and values containing markers are not parsed again. |
| `S06` | Logs omit template bodies and filled values on success and failure. Invocation does not modify the template file or create a separate value store. |
| `M01` | The right-side panel and the Settings page can create, edit, and delete templates. Settings can manage them from Home without a conversation. |
| `M02` | The panel lists valid prompts alphabetically, with distinct loading, empty library, no matching results, and failure states. Title search and one tag filter intersect; clearing both restores the list. |
| `M03` | The editor lists detected variables in first-occurrence order without opening the invocation form. An unsuccessful save retains the editor input for correction or retry. |
| `M04` | Delete requires confirmation: cancellation removes nothing; success removes only the selected file. |
| `I01` | The pill opens a compact alphabetical menu, and choosing an item opens the shared variable flow even after the menu closes. The side panel's Use action opens the same flow. |
| `I02` | The Toolkit entry selected in the slash menu opens the picker, with title search and one tag filter. A colliding command is not overwritten; a fallback name, if needed, is separately evidenced. Raw Enter is not a supported shortcut. |
| `I03` | One required text field appears per distinct marker; whitespace-only input prevents insertion. A template with no required variables inserts without a form. |
| `I04` | Escape or Cancel dismisses the form without any plugin write to the composer. Keyboard focus returns to the originating control when it still exists; successful insertion focuses the composer. |
| `I05` | Insertion preserves the text and attachments present when the Toolkit takes control and adds content at the host cursor. On inline slash selection, this means the draft *after* the host consumes its text. No supported route submits or calls a send API. |
| `I06` | Navigation away cancels the invocation with a localized notice; A→B and A→B→A change neither draft. No insertion occurs in shell mode, a subagent screen, or without a usable conversation composer. |
| `V01` | All new strings are in the supported locale catalog; the durable spec and user guide explain slash behavior, management from Home, file location, variable syntax, and draft/secret boundaries. |
| `V02` | Focused tests, full suite, typecheck, GUI build, and an isolated Desktop run provide recorded evidence for `G01`–`I06`, including restart persistence and coexistence with the quota pill and scheduler. |

## 5. Technical plan

```mermaid
flowchart LR
    Management["Side panel or Settings"] -->|List and manage| Store["Desktop main: validated library IPC"]
    Store --> Files["Personal folder: one Markdown file per prompt"]
    Pill["Compact composer pill"] --> Select["Select template"]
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
| `src/reusable-prompts/main.ts` (new) | Per-user file store, root confinement, atomic replacement, serialized mutations, revision checks, and per-file fault isolation. | Confirm the main-only Electron path in `005-00`; allow an injected test root. Stage replacements in the same directory and do not remove the old file before replacement succeeds. |
| `src/reusable-prompts/contract.ts` (new) | Validated IPC for list/create/update/delete, including stable IDs, revisions for writes, and actionable failure categories. | Do not accept filesystem paths from the renderer. Submit variable values only to the local invocation flow; they do not cross file-store IPC. |
| `src/reusable-prompts/ui/` (new) | Shared panel/Settings editor, title and tag filtering, compact pill, picker, and variable form. | Keep invocation state scoped to the window and routing visit; use host dialog/focus conventions and never intercept ordinary chat submission. Refresh shared library views after committed changes. |
| `src/gui.tsx` | Register the reusable-prompts main setup and GUI setup. | Do not alter or remove scheduled-prompt registrations. |
| `src/i18n.ts` | Add all library, validation, variable-form, empty/error, and confirmation copy across supported locales. | Follow current catalog structure and locale tests. |
| `tests/reusable-prompts-*.test.ts` (new) | Test codec, storage, UI contracts, tag filtering, variables, and three invocation routes with mocked host APIs and temporary files. | No live prompt dispatch or writes to the user’s actual Toolkit data directory. |
| `spec/SPEC-reusable-prompts.md` (new) | Record shipped behavior, supported file format, boundaries, and verification commands. | Add the capability to `spec/capability-map.md` only when the feature is implemented. |

## 6. Completion boundary

- Required criteria: All criteria `G01`–`V02` have evidence; evidence for the initial gate does not replace verification on the settled build.
- Required verification: Focused reusable-prompt tests; `npm test`; `npm run typecheck`; `npm run build:gui`; isolated Desktop checks for the planned scenarios in the execution record. Test no-send behavior with synthetic prompts and no live provider requests.
- Documentation to update: Add `spec/SPEC-reusable-prompts.md`; update `spec/capability-map.md` and the user-facing README or guide; synchronize the execution and history records and update registry.
- Rollback or cutover boundary: The feature uses an isolated Toolkit-owned directory and does not migrate or modify scheduled-prompt records. Rollback disables/removes the feature code but retains user-created `.md` prompt files; any deletion of those files requires a separate explicit user action.
- Conditions for `completed`: Every required criterion has evidence; focused and full automated checks, typecheck, and GUI build pass; manual synthetic Desktop checks pass; no live prompt dispatch, scheduled-data migration, install, publication, or deployment is claimed unless separately authorized and verified.
