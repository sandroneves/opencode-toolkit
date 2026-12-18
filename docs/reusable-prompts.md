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

Manage the library in the native right-side **Saved prompts** panel. Open a
conversation, then choose it from the host panel launcher. Create, edit, or delete a
template in the panel. Titles are required and unique without regard to case;
lists sort alphabetically. Tags are optional, free-form, trimmed, and
deduplicated without regard to case. The manager supports title search and one
exact tag filter at a time.

After the library loads successfully, the right-side panel launcher shows the
localized total number of saved prompts, including zero. This count is
independent of the active search or tag filter.

Each template is stored as a separate UTF-8 `.md` file under:

```text
<App.PluginDataDir()>/prompts/
```

The host supplies the app data directory; Toolkit does not choose or expose an
absolute profile path. Files from the former Desktop `userData` location are
not moved automatically. Use the Guided import panel to preview and import
recognized local Toolkit data after verifying a backup. Import does not delete
the source files.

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

The native implementation offers these entry points:

1. Type `/prompt` and select the Toolkit **Insert a saved prompt** command from
   the host's slash-command menu. A workspace command with the same slash name
   may also be present; choose the Toolkit entry.
2. Select **Use** from the right-side manager.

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

The local helper rejects traversal and unsafe symlink paths under the
host-provided app data directory. These path checks do not prevent a hostile
process running as the same user from racing an operation by replacing paths
concurrently; V1 assumes the app data tree is not being modified adversarially
during a library operation.

## Verification status

The earlier Solid GUI source and automated tests were validated locally. The
user-reported manual scenarios for that implementation predate the native GUI
migration and do not validate the current native contract or Desktop runtime.
The current native picker, import flow, host capability behavior, and profile
data isolation remain unverified in the installed Desktop; no agent-run visual
or runtime test is claimed.
