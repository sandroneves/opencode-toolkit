# Reusable Prompt Library Specification

## Status

Source-only implementation and automated checks are complete under
[update 005](../docs/updates/005-reusable-prompt-library/plan.md). The user
waived Desktop runtime validation for this delivery. Gate `005-00` was not run
or passed; `G01`–`G03`, GUI behavior, and visual compatibility remain
unverified and are not claimed.

## Purpose and boundaries

Provide a personal library of reusable Markdown templates available across
conversations. This is distinct from scheduled prompts:

- Reusable prompts have no schedule, destination, scheduler record, history, or
  automatic execution.
- Selecting a template inserts text into the active composer draft. It never
  submits or sends.
- Template content and filled values are literal text, not executable code,
  Markdown rendering, or HTML.
- Filled values are not stored in the prompt file or a separate Toolkit value
  store. After insertion they belong to the OpenCode draft and follow normal
  host draft persistence and manual-send behavior.
- The feature does not read, migrate, or modify scheduled-prompt data.

## Storage and file format

The GUI main process resolves its root from Electron Desktop `userData`, then
uses the Toolkit-owned `opencode-toolkit/prompts/` directory. Renderer calls
cannot supply filesystem paths. Files use stable generated identifier names
ending in `.md`; title changes do not change identity.

Each UTF-8 file contains YAML front matter followed by the authored Markdown
body:

```markdown
---
title: Revisão de código
tags: [revisão, testes]
---
Revise este trecho para {{cliente}}:

{{trecho}}
```

Rules:

- `title` is required, trimmed, nonblank, and unique after case-insensitive
  normalization.
- `tags` is a list of optional free-form strings. Empty values are removed;
  trimmed duplicates are removed case-insensitively.
- The body is required and nonblank. Its authored text and line breaks are
  preserved.
- Parsing accepts only the supported front-matter shape. Invalid, unreadable,
  or unsafe files are reported independently; they are not silently deleted or
  followed outside the managed root.
- Writes use stable identity, serialized mutations, atomic replacement, and
  revision checks so a stale edit/delete cannot replace a newer file.

## Template variables

`{{name}}` marks a required text value. A name starts with an ASCII letter or
underscore and continues with ASCII letters, digits, or underscores. Names
are case-sensitive. Distinct names are collected in first-occurrence order;
each appears once in the fill form and repeated markers reuse that value.

Values are multiline text. Whitespace-only input is rejected, while
nonblank input is preserved verbatim. Expansion is single-pass: marker-like
text inside a value is not expanded recursively. `\{{name}}` produces literal
`{{name}}`; malformed or unsupported marker-like text remains unchanged.

## GUI behavior

The GUI source exposes:

- A **Saved prompts** item in the existing **Actions** menu. It runs the
  registered reusable-prompts command and opens the searchable picker.
- A `/prompt` inline slash-menu entry that opens the searchable picker. Raw
  Enter is not promised to open it; collisions and actual host selection
  behavior require `005-00` verification.
- A right-side panel with list, create, edit, delete, and Use actions.
- A Settings page sharing the manager so templates can be managed without an
  open chat.

The manager supports title substring search and one exact, case-insensitive tag
filter at a time. It provides loading, empty, no-results, load-failure, and
invalid-file reporting states. The editor shows detected variables but does
not ask for their values.

The picker and fill form are owned by host dialogs, not by an ephemeral menu.
Invocation captures the originating session key and routing visit; immediately
before insertion it rechecks both and requires a usable normal composer.
Navigation, including A→B→A, cancels instead of writing into another draft.
Shell mode, subagent views, missing sessions, and unavailable composers do not
receive an insert. Cancel or dismissal makes no composer write. A successful
insert uses the host's composer insertion API, preserving existing text and
attachments, and focuses the composer.

## Security and privacy requirements

- Do not log template bodies, variable values, or filled prompt text, including
  on errors.
- Do not execute template text, parse it as code, or render it as HTML.
- Keep variable values in the in-memory invocation flow only until insertion.
- Do not call a send, prompt-dispatch, or scheduler API as part of selection.
- Resolve the Toolkit root beneath canonical Desktop `userData`; reject
  traversal and pre-existing symlink/junction escapes, ignore renderer paths,
  and reject unsafe identifiers and external links. These path-based checks
  protect against static filesystem links, not a hostile same-user process
  concurrently replacing paths during an operation; that race is outside the
  V1 threat model. The boundary assumes `userData` is not being modified
  adversarially at the same time.
- Preserve invalid and unreadable files for user recovery.
- Do not access the existing Toolkit user-data directory in automated tests;
  use temporary roots and synthetic content.

## Verification boundary

Automated codec, storage, filtering, invocation-routing, registration, and
localization tests can verify source-level contracts. They do not prove
Desktop host behavior, Settings availability, focus restoration, action-menu
execution, dialog lifetime, slash-command collision handling, visual layout,
actual user-data path isolation, or integration with the existing quota pill
and scheduler.
The user waived the `G01`–`G03` Desktop gate and runtime evidence for source-only
update 005 completion. The user later reports passing the documented manual
Actions-menu, modal-heading, variable insertion/no-send, `/prompt`, and panel
Use scenarios on the updated build. This report is not agent-run verification;
the waived `G01`–`G03`, profile-path isolation, slash collisions, focus
restoration, and broad host/visual compatibility remain unverified. Do not
claim broader Desktop compatibility. See the
[user guide](../docs/reusable-prompts.md) and the
[update 005 execution record](../docs/updates/005-reusable-prompt-library/execution.md).
