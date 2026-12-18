# Spec: Scheduled-Task Database Migration — V1

## Objective

Preserve recognized local Toolkit files and integrated Toolkit GUI state during
the move to native GUI storage. The Guided import flow is explicit,
preview-first, backed up, and non-destructive. Import from the standalone
`opencode-scheduled-prompts` plugin remains unavailable until authoritative
evidence establishes its identity and schema.

## Tech Stack

- Native GUI app helper and Node.js 22.12 or newer, launched by the host
  Process service without a shell.
- The user explicitly selects any legacy database source. Validate its schema
  and exact namespace/key before reading; do not use `OPENCODE_DB` or guess a
  platform path.
- Existing scheduled-task normalization and validation logic.
- Vitest for migration tests using temporary synthetic databases.

## Commands

The migration is a guided, user-run flow in the native GUI, not a standalone
CLI. The app helper is invoked only through the approved Process capability.
Local file operations stay within the host-provided Toolkit app data directory
and selected source/backup paths.

- Preview: select a source and review the preview in the Guided Import panel.
- Backup: create and verify a full copy of the user-selected SQLite database
  and copies of the selected Toolkit prompt and meeting files before import.
  Meeting files may contain transcripts. The backup can contain unrelated
  OpenCode/plugin data; the UI warns the user to store it securely. Only the
  verified Toolkit rows and recognized Toolkit files are imported.
- Apply: explicit confirmation after successful preview and backup
  verification; imported schedules stay paused and meeting capture stays
  disarmed.
- Tests: `npm test`
- Typecheck: `npm run typecheck`
- GUI contract check: `npm run check:gui`

The helper accepts only user-selected and validated source paths; it does not
discover a database by guessing. The standalone scheduled-plugin source
identity, schema, key and payload remain unverified, so that import stays
disabled until authoritative evidence identifies them.

## Project Structure

- `gui/prompt-meeting-ui.js` — preview, backup verification and explicit
  confirmation UI.
- `gui/app-setup.js` — app-local contract that mediates helper calls.
- `gui/storage-helper.js` — fixed helper that validates source identity,
  schema and data before import.
- `tests/scheduled-prompts-import.test.ts` — synthetic SQLite fixture
  tests for pausing and preserving imported scheduled-task records. SQLite
  preview/backup/import tests live in `tests/storage-helper.test.ts`; app
  orchestration and native Store recovery tests live in
  `tests/native-app-setup.test.ts`.
- Source and target namespace/key layout must be derived from the
  installed OpenCode database schema and package IDs, not guessed from
  plugin names alone.
- Reject source task fields, nested task fields, and legacy Store-record
  wrapper fields that this importer does not recognize rather than normalizing
  them away. Meeting-settings payload properties are copied intact; preserve
  unknown fields on the Toolkit-owned import journal wrapper.

## Code Style

Keep the helper as fixed package code and keep data on stdin. UI-facing results
are content-free summaries. A read-only app-internal preflight may return only
the verified Toolkit database rows to the app for scheduler validation; those
rows never enter window UI, server RPCs, or logs. Separate source validation,
backup verification, preflight, and copy operations; fail closed on
unsupported schemas, malformed or duplicate tasks, unsafe paths, and
conflicts. The UI requires a verified backup and explicit confirmation before
the helper can apply an import. Before the first native Store write, the app
persists a content-free pending journal entry tied to the complete source
fingerprint. Imported tasks atomically retain that fingerprint and the
normalization timestamp in their Store wrapper; after an abrupt restart, the
app accepts only an exact normalized task-record match and exact imported
settings/preferences, then resumes idempotent file copying and writes the
completion marker last. Any mismatched populated Store remains a conflict.
Caught errors roll back only when each Store still equals the value written by
the import. Concurrent edits or failed rollback leave the pending journal
intact and fail closed without overwriting changed data; retry requires the
same source fingerprint and compatible destination state. Source files remain
untouched.

The helper rejects static symlinks and validates paths around file access, but
Node's path-based filesystem APIs do not provide the directory-handle-relative
operations needed to make these checks race-free against another local process
replacing an ancestor between check and use. This residual risk is not claimed
to be eliminated; use stable, trusted paths and do not concurrently modify
selected source/destination trees during import.

```js
await local.import.preview(selectedPaths)
await local.import.backup(selectedPaths)
await local.import.verify(selectedPaths)
await local.import.import({ ...selectedPaths, confirmed: true })
```

## Testing Strategy

- Use temporary synthetic SQLite databases; tests must not read or modify
  the user's OpenCode database.
- Verify integrated legacy GUI records are read only from
  `plugin.opencode-toolkit` keys `scheduled-tasks.v1` and
  `meeting-capture.settings.v1`, plus the exact provider-preference key
  defined by the verified schema.
- Verify the standalone source reports unavailable until its package ID,
  schema, and key are verified; never infer these values from its name.
- Verify recognized prompt/meeting files copy under the native `PluginDataDir`
  without disclosing their contents in previews or results.
- Verify task IDs, prompts/references, schedules, target sessions, destinations,
  statuses, next due times, persistent child IDs, and bounded run history are
  preserved where valid under the current task schema; imported active tasks
  remain paused.
- Verify preview is read-only and makes no database writes.
- Verify the internal read-only import-state preflight returns only the
  verified Toolkit rows and writes no files or stores.
- Verify apply requires explicit UI confirmation and a verified backup,
  leaves source data intact, and does not
  overwrite a conflicting non-empty destination.
- Verify malformed or duplicate task records fail before the helper copies
  files or any native Store is changed.
- Verify a content-free pending journal is written before native data Stores,
  a matching partial import resumes after app restart, and a mismatched pending
  Store fails closed.
- Verify a caught late native Store write failure restores prior Store values
  and the same import can be retried without a destination conflict.
- Verify the preview and confirmation disclose that the backup contains the
  entire selected SQLite database, selected prompt/meeting file copies, and
  that meeting files may contain transcripts.
- Verify a repeated migration reports already-migrated state without
  duplicating or changing tasks.
- Verify malformed source data or unsupported database schema fails
  safely without writes.
- Run `npm test`, `npm run typecheck`, and `npm run check:gui` after
  implementation. Do not run the migration against the user's real
  database as part of automated tests.

## Boundaries

- Always: identify the actual selected database path, OpenCode version/schema,
  source plugin ID, source key, and target store before apply; create and verify
  a recoverable backup; keep the source intact; present a read-only preview
  before writes; require explicit confirmation.
- Ask first: inspect the user's local database contents, create a backup
  in a chosen location, write migration results, or perform plugin
  cutover. Confirm the database path, backup path, task counts, and
  destination before any write.
- Never: run against a guessed namespace/table; log prompt text or task
  contents; delete the source value; overwrite non-empty target data;
  apply when the OpenCode database schema is unsupported or unverified.

## Success Criteria

- The user can preview supported files and integrated Toolkit state without
  modifying the selected source or destination.
- Apply copies recognized prompt/meeting files and imports validated integrated
  task/settings/provider state once, preserves source data, pauses tasks,
  disarms capture, and refuses unsafe conflicts.
- A verified backup is available before explicit confirmation.
- The migration report shows counts and outcome without exposing prompt,
  meeting, or task contents, credentials, or other private data.
- Imported task data passes the integrated scheduler's validation and recovery
  checks before any separately authorized plugin cutover.

## Out of Scope (Deferred)

- Automatic database migration during plugin startup.
- Removing or disabling either standalone plugin.
- Migration of provider credentials or external environment settings.
- Changing or exporting OpenCode session/message history.

## Open Questions

- The actual installed OpenCode database path remains user-selected and
  uninspected by the agent. Integrated legacy schema/keys are verified from
  source and synthetic fixtures only; no real database was read.
- The standalone scheduled-plugin source is unknown; keep that import disabled
  until authoritative source or explicit read-only discovery verifies it.
- The user selects a concrete backup destination and reviews the preview before
  importing real data.
