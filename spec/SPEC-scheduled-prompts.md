# Spec: Scheduled Prompts — V1

## Objective

Integrate the full behavior of `opencode-scheduled-prompts` into the
`opencode-toolkit` package so users can remove the standalone scheduler
after parity and data migration are verified. Preserve task semantics,
history, and safe session-delivery behavior.

## Tech Stack

- OpenCode native GUI contract `1.21`, authored against
  `@opencode/plugin` 2.6.2.
- Effect schemas describe domain data; native app/window contracts are
  transport-neutral and exposed through the host Contracts service.
- TypeScript for domain/scheduler logic; CommonJS JavaScript and host UI nodes
  for the native GUI.
- Node.js 22.12 or newer; npm.
- Vitest for repository tests.

## Commands

- GUI contract check: `npm run check:gui`
- Test: `npm test`
- Typecheck: `npm run typecheck`

## Project Structure

- `src/scheduled-prompts/` — task normalization, interval calculation,
  recovery, execution, session inspection, and scheduler runner.
- `src/scheduled-prompts/contract.ts` and `core.ts` — schemas, normalization,
  execution rules and domain behavior.
- `gui/runtime/scheduled-prompts/` — checked-in CommonJS scheduler runtime.
- `gui/app-setup.js` — app-lifetime scheduler and local task contract.
- `gui/prompt-meeting-ui.js` — native scheduled-task panel and editor.
- `src/scheduled-prompts/ui/` — retained legacy implementation/reference;
  it is not the active native GUI entry.
- `tests/` — schedule, eligibility, recovery, dispatch, storage, and UI
  contract tests adapted to Vitest.
- `spec/SPEC-scheduled-data-migration.md` — separate specification for
  migrating pre-existing scheduled-task records into the Toolkit
  namespace.

## Code Style

Keep scheduling and eligibility rules pure and testable separately from host
APIs. The app owns the scheduler lifetime and the window follows its local
Contracts service. Example:

```ts
const result = await runTask(task, dependencies, {
  busyPolicy: task.busyPolicy,
  message: task.prompt,
})
```

## Testing Strategy

- Port and adapt source tests for interval bounds, due-time calculation,
  one-time schedules, offline recovery, pause/resume, and overlapping
  ticks.
- Verify field validation and preserved task semantics, including
  title/prompt limits, selected-session validation and its server endpoint,
  destination modes, busy policies, and history capped at 100 metadata-only
  entries.
- Verify session activity, descendants, inboxes, pagination, and
  fail-closed behavior when activity cannot be verified.
- For idle-only delivery, skip a target or descendant with pending forms,
  permission requests, or inbox items. This checks structured requests, not
  natural-language questions in a transcript.
- Omit absent optional fields from stored JSON. Publish new and edited tasks
  to the runner only after a successful storage write.
- On reload, keep completed and paused one-time tasks, record missed active
  runs without replay, and preserve incompatible records without executing them.
- Verify queue-vs-skip behavior; target, persistent-child, and
  new-child-per-run delivery; run-now; notifications; completion
  observation; and task history.
- Verify the panel, command-palette command, slash command, and all new strings
  across the Toolkit's supported locale
  catalogs (English, Brazilian and European Portuguese, Spanish, French,
  German, Italian, Simplified Chinese, and Traditional Chinese).
- Verify loading, retry, error, empty, busy, and success status is visible and
  localizable in the native panel.
- Mock host APIs and the timer; do not send live prompts to user sessions
  during automated tests.
- Run `npm test`, `npm run typecheck`, and `npm run check:gui` after
  implementation. Desktop scheduling behavior still requires manual
  verification with a test task.

## Boundaries

- Always: preserve existing task semantics and current local-time
  scheduling behavior; keep scheduler execution in the native app process;
  ensure timer/provider cleanup; fail closed if session
  activity cannot be verified; store no transcript or prompt text in run
  history. Bind each task to the server endpoint that owns its selected
  session; resolve endpoint credentials at runtime and never persist or log
  them.
- Ask first: send test prompts to real sessions, change the installed
  plugin configuration, run the database migration, or deactivate the
  original scheduler.
- Never: run both old and integrated schedulers for the same tasks;
  silently send prompts after missed offline runs; mutate legacy task data
  without a verified backup.

## Success Criteria

- Users can create, edit, pause/resume, run now, and delete scheduled
  prompts from the integrated GUI.
- The panel exposes a localized refresh/retry action with visible loading and
  error feedback.
- One-time local date/time and interval schedules (1–43,200 minutes) work
  with target, persistent-child, and new-child destinations.
- Each task executes only against the server endpoint associated with its
  selected session.
- Busy sessions follow the selected queue/skip policy, with safety checks
  across child sessions and pending inboxes.
- Offline recovery skips missed one-time tasks and advances recurring
  schedules to the next future slot without catch-up bursts.
- Notifications and bounded run history reflect queued, completed,
  skipped, and failed outcomes without storing prompts or transcripts in
  history.
- Existing task records and histories can be loaded into the Toolkit
  namespace by the separately specified migration before cutover.
- Adapted tests, typecheck, and native GUI contract check pass; the standalone
  scheduler is not required after migration is verified.

## Out of Scope (Deferred)

- Provider quotas and usage analytics; specified by `provider-usage`.
- Legacy database inspection, backup, and cross-namespace migration;
  specified by `scheduled-data-migration`.
- Running schedules while OpenCode Desktop is closed.

## Open Questions

- None for scheduler behavior. Exact source/target database namespaces,
  database backup format, and write procedure belong to the
  `scheduled-data-migration` spec and must be verified before any data
  mutation.
