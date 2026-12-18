# Spec: Scheduled-Task Database Migration — V1

## Objective

Preserve the user's existing scheduled tasks and run history when
`opencode-scheduled-prompts` is replaced by the integrated
`opencode-toolkit` plugin. The public plugin storage API is scoped to the
current plugin namespace, so this one-time migration uses a local
OpenCode database migration utility rather than assuming cross-plugin
storage access.

## Tech Stack

- TypeScript and Node.js 22.12 or newer.
- SQLite access supported by the target Node runtime. Require an explicit
  database path unless `OPENCODE_DB` is set; verify the file and schema
  before any read or write.
- Existing scheduled-task normalization and validation logic.
- Vitest for migration tests using temporary synthetic databases.

## Commands

Proposed migration commands to add with the utility:

- Preview only: `npm run migrate:scheduled-prompts -- --dry-run`
- Preview with an explicit DB: `npm run migrate:scheduled-prompts -- --database <database-path> --dry-run`
- Apply after review and backup: `npm run migrate:scheduled-prompts -- --database <database-path> --apply --backup <backup-path>`
- Tests: `npm test`
- Typecheck: `npm run typecheck`
- Build: `npm run build:gui`

The utility must require an explicit database path unless an
`OPENCODE_DB` override is present. It must not guess a platform-specific
default path from the analytics reader. Exact flags may be refined during
the approved plan, while retaining dry-run-by-default and explicit apply.

## Project Structure

- `scripts/migrate-scheduled-prompts.ts` — CLI, database discovery,
  read-only preview, backup validation, guarded apply, and concise report.
- `src/scheduled-prompts/migration.ts` — task payload validation,
  idempotency checks, conflict handling, and migration result types.
- `tests/scheduled-data-migration.test.ts` — synthetic SQLite fixture
  tests for preview, backup, idempotency, conflict, rollback, and data
  preservation.
- Source and target namespace/key layout must be derived from the
  installed OpenCode database schema and package IDs, not guessed from
  plugin names alone.

## Code Style

Follow existing TypeScript conventions. Separate database operations from
task validation and make the apply operation transactional. Example
control flow:

```ts
const preview = await inspectMigration(database)
if (options.dryRun) return summarize(preview)
assertBackupVerified(options.backupPath)
return await applyMigration(database, preview)
```

## Testing Strategy

- Use temporary synthetic SQLite databases; tests must not read or modify
  the user's OpenCode database.
- Verify source records are read from the expected legacy namespace/key
  and destination records are written to the verified Toolkit namespace.
- Verify task IDs, prompts, schedules, target sessions, destinations,
  statuses, next due times, persistent child IDs, and bounded run history
  are preserved exactly where valid under the current task schema. Legacy
  tasks with no server endpoint are assigned to the primary local endpoint,
  as approved by the user; the dry-run must report that assignment.
- Verify dry-run is the default and makes no database writes.
- Verify apply requires an explicit flag and a verified backup path,
  writes transactionally, leaves source data intact, and does not
  overwrite a conflicting non-empty destination.
- Verify a repeated migration reports already-migrated state without
  duplicating or changing tasks.
- Verify malformed source data or unsupported database schema fails
  safely without writes.
- Run `npm test`, `npm run typecheck`, and `npm run build:gui` after
  implementation. Do not run the migration against the user's real
  database as part of automated tests.

## Boundaries

- Always: identify the actual database path, OpenCode version/schema,
  source plugin ID, source key, and target key before apply; make a
  recoverable backup; keep the source record intact; present a dry-run
  summary before writes; require explicit apply confirmation.
- Ask first: inspect the user's local database contents, create a backup
  in a chosen location, write migration results, or perform plugin
  cutover. Confirm the database path, backup path, task counts, and
  destination before any write.
- Never: run against a guessed namespace/table; log prompt text or task
  contents; delete the source value; overwrite non-empty target data;
  apply when the OpenCode database schema is unsupported or unverified.

## Success Criteria

- The user can preview the migration without modifying the database.
- Apply imports valid tasks and history into the Toolkit namespace once,
  preserves the legacy source value, assigns endpoint-less legacy tasks to
  the primary local endpoint, and refuses unsafe conflicts.
- A verified backup and transaction permit rollback if validation fails.
- The migration report shows counts and outcome without exposing prompts,
  task contents, credentials, or other private data.
- Imported task data passes the integrated scheduler's normalization and
  recovery checks before either standalone plugin is deactivated.

## Out of Scope (Deferred)

- Automatic database migration during plugin startup.
- Removing or disabling either standalone plugin.
- Migration of provider credentials or external environment settings.
- Changing or exporting OpenCode session/message history.

## Open Questions

- The actual installed OpenCode database path, version, storage schema,
  and source/target record keys must be verified read-only before planning
  the implementation.
- The user must approve a concrete backup destination and migration
  preview before any database write.
