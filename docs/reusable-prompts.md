# Prompts salvos (saved prompts)

> **Runtime validation pending:** The feature is implemented in this source
> tree, but its OpenCode Desktop GUI behavior has not yet been verified. The
> instructions below describe the intended implementation; do not treat
> Desktop or visual compatibility as confirmed.

Prompts salvos (saved prompts) are personal Markdown templates available
across chats. The library itself has no schedule or destination, but
scheduled prompts may **reference** a saved prompt instead of storing their
own text (Update 015): the schedule stores the prompt reference and per-task
variable values, resolves the current text at dispatch time, and records
the resolved revision in the run history. A reference to a deleted prompt
pauses the task with a repair path instead of sending anything. Meeting
capture artifact templates likewise reference saved prompts.

## Manage the library

Manage the library in the right-side **Prompts salvos** panel. Open a
conversation, then choose it from the panel launcher or press `Ctrl+Alt+U`.
The Settings page was removed in Update 010-15. Create, edit, or delete a
template in the panel. Titles are required and unique without regard to case;
lists sort alphabetically. Tags are optional, free-form, trimmed, and
deduplicated without regard to case. The manager supports title search and one
exact tag filter at a time.

After the library loads successfully, the right-side panel launcher shows the
localized total number of saved prompts, including zero. This count is
independent of the active search or tag filter.

Each template is stored as a separate UTF-8 `.md` file under:

```text
<OpenCode Desktop userData>/opencode-toolkit/prompts/
```

The filename is a stable generated identifier, not the prompt title. A file
uses YAML front matter for `title` and `tags`; the remaining text is its
Markdown body:

```markdown
---
title: Code review
tags: [engineering, review]
---
Review this change for {{focus}}:

{{change}}
```

The editor writes this format and preserves the Markdown body as authored.
Malformed, unreadable, or unsafe files are reported without preventing other
valid templates from loading. Updating templates through an external editor is
not a supported workflow.

## Insert a prompt into a draft

The implementation offers these entry points:

1. Open **Actions** in the session header, choose **Saved prompts**, and select
   a template.
2. Type `/prompt` and select the Toolkit prompt-picker entry from the inline
   slash menu. Selecting the entry is the supported gesture; typing `/prompt`
   and pressing Enter is not promised to open the picker. A command with the
   same slash name may exist in a workspace.
3. Select **Use** from the right-side manager.

The picker can search titles and filter by one exact tag. A template containing
`{{name}}` asks for one required multiline value for each distinct marker, in
first-occurrence order. Repeated markers use the same value. Names are
case-sensitive and use ASCII letters or `_` first, then ASCII letters, digits,
or `_`. Whitespace-only values are rejected. `\{{name}}` stays literal as
`{{name}}`; unrecognized marker-like text stays unchanged.

Choosing a template inserts its rendered body at the current composer cursor.
It does not replace existing draft text or attachments and never submits or
sends the result. Review and send the draft manually. If the active session
changes while a picker or field form is open, the invocation is canceled rather
than inserted into another chat. Shell mode, subagent screens, and unavailable
composers do not accept insertion.

## Data and privacy boundaries

Template bodies and filled values are treated as literal text; they are not
executed or rendered as HTML. Filled values are used only in memory during
invocation and are not written into the template or a separate plugin value
store. After insertion, the draft belongs to OpenCode and follows its normal
draft persistence and manual-send behavior. Do not put secrets in a prompt
unless you are comfortable with them appearing in that draft.

The library does not read or modify scheduled-prompt records. Removing the
Toolkit does not automatically remove prompt files. Deleting files from the
library is a user-managed data operation.

The store rejects traversal and pre-existing symlink/junction paths that
resolve outside Desktop `userData`. Its path-based filesystem checks do not
prevent a hostile process running as the same user from racing an operation by
replacing paths concurrently; V1 assumes the Desktop `userData` tree is not
being modified adversarially during a library operation.

## Verification status

The source and automated tests were validated locally. The user waived the
isolated Desktop compatibility gate for source-only update 005 completion. The
user reports passing the documented manual scenarios on the updated build:
opening the picker from Actions, seeing its heading once, inserting a
variable-filled prompt without sending, and using `/prompt` and the side-panel
Use action. The removal of the Settings entry, slash-command collisions, focus
restoration, actual profile-path isolation, and broader visual/host
compatibility remain unverified in the installed Desktop; the manual result is
user-reported, not an agent-run test.
