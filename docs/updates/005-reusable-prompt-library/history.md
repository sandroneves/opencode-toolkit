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
