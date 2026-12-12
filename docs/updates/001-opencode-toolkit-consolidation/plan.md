# Update Plan — 001: OpenCode Toolkit Plugin Consolidation

## Update Status

- **ID:** 001
- **Status:** `in_progress`
- **Situation:** The consolidation is still active; multiple execution
  criteria and the final checkpoint remain open.
- **Next action:** Resume with the first remaining unchecked acceptance item
  in Task 4, then continue through the remaining execution checklist.
- **Execution record:** [execution.md](execution.md)
- **History:** [history.md](history.md)

## Source Specs

- [Toolkit runtime](../../../spec/SPEC-toolkit-runtime.md)
- [Provider usage](../../../spec/SPEC-provider-usage.md)
- [Scheduled prompts](../../../spec/SPEC-scheduled-prompts.md)
- [Scheduled-data migration](../../../spec/SPEC-scheduled-data-migration.md)
- [Capability map](../../../spec/capability-map.md)

## Overview

Consolidate the provider-usage and scheduled-prompts plugins into one
`opencode-toolkit` package while retaining session moving. Port the provider
server behavior, GUI, local analytics, and scheduler GUI/main behavior;
then build a guarded one-time migration for existing scheduled tasks. Do not
deactivate either standalone plugin until feature parity, migration, and
cutover are separately verified.

## Architecture Decisions

- Expose a server part and a Desktop GUI part from the same package:
  `.` for the OpenCode server plugin and `./gui-experimental` for the built
  Desktop bundle. The server part owns provider integrations and RPC;
  the GUI part owns Toolkit UI and the scheduled-task main-process runner.
- Keep the existing session-move command, menu actions, shortcut, and
  behavior unchanged.
- Port source tests to Vitest. Mock provider APIs and session dispatch; do
  not use live credentials or send prompts in automated tests.
- Read usage analytics from the local OpenCode database in read-only mode.
- Migrate scheduled-task storage with a separate local utility. Require a
  verified schema, dry-run, recoverable backup, explicit apply, and
  conflict/idempotency checks. Never migrate automatically at plugin
  startup.
- Keep original plugin repositories and their installed configuration
  untouched until the user approves cutover.
- Keep all integration changes uncommitted during implementation. Do not
  create intermediate commits; leave the complete verified change set for
  the user to commit at the end.

## Implementation Phases

### Phase 1: Shared Runtime

- Add server and GUI package parts, preserving the session-move behavior.
- Checkpoint: existing move-session tests, typecheck, and bundle build pass;
  both package parts load in an authorized local test environment.

### Phase 2: Provider Usage

- Port the 23 quota adapters, server-side integration/RPC behavior, quota
  dashboard and account actions, refresh/reset alerts, and Toolkit
  localization.
- Port read-only local analytics aggregation and UI, including time,
  session, and provider filtering.
- Checkpoint: inherited adapter, privacy, reset, formatting, localization,
  and analytics cases pass; no provider credentials or session history are
  exposed.

### Phase 3: Scheduled Prompts

- Port the scheduler's pure rules, task persistence, GUI/main IPC,
  eligibility checks, timer lifecycle, panel, editor, settings, commands,
  notifications, history, and Toolkit localization.
- Checkpoint: inherited schedule/recovery/dispatch/eligibility tests pass;
  use a disposable test session for manual Desktop verification only after
  explicit confirmation.

### Phase 4: Data Migration

- Obtain approval for read-only inspection of the user's local database
  path and schema; confirm the exact source and Toolkit destination keys.
- Implement and test the local migration utility against synthetic SQLite
  databases. Default to dry-run, preserve the legacy value, refuse
  conflicts, and require a backup plus explicit apply.
- Obtain approval for a real dry-run, review its counts, then separately
  obtain approval for any real database write.
- Checkpoint: verify imported tasks and histories in the integrated
  scheduler without running both schedulers at once.

### Phase 5: Documentation and Cutover

- Update README feature/install instructions and package build guidance.
- Run final tests, typecheck, build, diff checks, and install/bundle
  inspection after all writers have reconciled.
- Ask the user to confirm the cutover target before changing installed
  plugin configuration or disabling/removing the standalone plugins.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| OpenCode plugin storage is namespace-scoped and its SQLite layout may change. | High: task data could be lost or miswritten. | Inspect schema read-only; require explicit DB path, backup, dry-run, transaction, and schema-version gate; abort on unknown layout. |
| Old and integrated schedulers run simultaneously. | High: duplicate prompts may be sent. | Keep original plugins untouched during development; do not enable both schedulers for the same data; gate cutover on migration verification. |
| Provider APIs, credentials, or quota formats change. | Medium: provider data can become unavailable. | Preserve source adapters, mock all external responses, avoid logging secrets, and report provider-specific availability rather than inventing quotas. |
| OpenCode's GUI/plugin API changes between releases. | Medium: build or runtime integration may break. | Use the current `@opencode/plugin` contracts, typecheck, build the packaged bundle, and verify in the target Desktop version. |
| Large source feature set hides missing behavior. | High: user cannot replace the standalone plugins. | Map each source test group and user-visible entry point to an integration task and checkpoint before cutover. |

## Open Questions

- The actual OpenCode database path, version, schema, and source/target
  storage keys must be verified before migration implementation is applied.
- The exact backup location and real migration preview must be approved
  before any write.
- Plugin installation changes and standalone plugin removal remain a
  separate, user-confirmed cutover step.
