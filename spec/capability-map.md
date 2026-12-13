# Capability Map: OpenCode Toolkit Plugin Consolidation

## Objective

Integrate the full user-facing and runtime behavior of
`opencode-provider-usage` and `opencode-scheduled-prompts` into this
repository so the Toolkit can replace both plugins. Preserve existing
scheduled-task records and history before either standalone plugin is
disabled. Keep both source repositories untouched.

## Capability Modules

| Module id | Responsibility | Depends on |
|---|---|---|
| `toolkit-runtime` | Maintain the existing session-move feature while packaging one OpenCode server part, one Desktop GUI part with its main-process lifecycle, shared RPC contracts, and one distributable plugin bundle. | — |
| `provider-usage` | Port provider quota/account views, supported provider adapters, refresh and reset notifications, account actions, and local usage analytics. Continue using OpenCode's existing integrations and credentials; do not copy secrets. | `toolkit-runtime` |
| `scheduled-prompts` | Port task creation/editing, one-time and interval schedules, destinations, busy-session policies, pause/resume/run-now/delete, notifications, history, GUI/settings/commands, and scheduler backend. | `toolkit-runtime` |
| `reusable-prompts` | Manage a personal Markdown library and insert required-field templates into the current composer draft from the pill, selected `/prompt` menu entry, or side panel. Never auto-send; keep template files separate from scheduled-task records. Desktop runtime compatibility remains pending the update 005 gate. | `toolkit-runtime` |
| `scheduled-data-migration` | Back up, migrate, and validate existing scheduled tasks, schedules, status, destinations, and run history from the standalone plugin namespace in the local OpenCode database into the Toolkit namespace without losing or duplicating work. | `scheduled-prompts` |

## Build Order

`toolkit-runtime` → (`provider-usage`, `scheduled-prompts`, and
`reusable-prompts`, independently verifiable) → `scheduled-data-migration`
after scheduled-prompt migration prerequisites.

The standalone scheduler must not run alongside an active integrated
scheduler for the same tasks. The database migration must verify the actual
source and target namespaces, preserve a backup, and validate imported
records before any cutover. Do not disable or uninstall either original
plugin until migration and parity checks pass and the user confirms the
cutover.

## Acceptance Boundary

“Full integration” means functional parity with both source plugins,
including their GUI and backend behavior, and preservation of existing
scheduled-task data. Provider credentials and optional external
configuration remain in their existing OpenCode/OS configuration; this
work must not expose, copy, or delete them. The reusable prompt library is an
additional, separate capability: it stores only its Markdown templates under
the Toolkit-owned user-data directory and does not migrate or mutate scheduled
prompt records. Update 005's Desktop compatibility gate is still pending.
