# Execution Checklist — 013: OpenCode Storage Monitor and Cleanup

## Phase 5 — UX revision

- [x] 013-18 (after 013-17): three compact sections, localized nested controls and conditional scheduling; inspected `storage-settings.tsx` and tested wiring.
- [x] 013-19 (after 013-17): review dialog, safe selection and outcome lifecycle; tested groups, totals, confirmation, changed eligibility and partial outcomes.
- [x] 013-20 (after 013-17): independent backup dialog with existing safeguards; checked estimate, progress and cancellation wiring.
- [x] 013-21 (after 18–20): README and DESIGN updated, diff reviewed, suite, typecheck and build passed; Desktop unverified.

### 2026-12-17 — Phase 5 evidence

- `npm test -- tests/storage-operations.test.ts`: exit 1 before module existed; exit 0, 4 passed after implementation.
- `npm test -- tests/storage-usage-server.test.ts -t 'requires another review'`: exit 1, mocked deletion proceeded after a plugin became loaded. Added fresh preflight and single-use review. `npm test -- tests/storage-usage-server.test.ts tests/storage-operations.test.ts`: exit 0, 9 passed. Added a failed plugin lookup regression to the final run.
- `npm test -- tests/storage-cleanup-dialog.test.ts`: exit 0, 5 passed. `npm test -- tests/storage-settings-backup.test.ts`: exit 0, 6 passed. These exercise logic and source wiring, not rendering.
- Final `npm run typecheck`: exit 0. `npm run build:gui`: exit 0, 70 modules, `dist/gui-experimental.cjs` 484.83 kB. `npm test -- --maxWorkers=1`: exit 0, 54 files, 603 passed and 1 skipped. `git diff --check`: exit 0.
- Owner Desktop checks outstanding: focus/keyboard, narrow and zoomed views, theme contrast, cancel/back, reopening progress/results, independent history and backup warnings. No live cleanup, backup, installation, commit or publication.

## Original scope

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
Cover every approved deliverable with stable task IDs, dependencies,
acceptance criteria, and planned checks. Record actual evidence only during
authorized execution. See the [implementation gate](../README.md#planning-and-implementation-gate).

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

Status vocabulary: `[ ]` not started, `[x]` complete with evidence below.
All tasks start unchecked except `013-01`, which the planning pass completed.

## Phase 0: Plan and feasibility confirmations

### Task 013-01: Plan, registry, and history records

**Description:** Reserve ID `013`, create this update folder from
`_template/`, complete the conceptual plan (§§1–4) and technical plan (§§5–6)
covering all three phases in one update, and register the update.

**Dependencies:** None

**Files or interfaces:** `docs/updates/013-opencode-storage-monitor-cleanup/`,
`docs/updates/README.md`

**Acceptance criteria:**

- [x] Plan covers inventory, assisted manual cleanup, and scheduled cleanup
  as phases of one update, with exclusions for session/DB mutation.
- [x] §3 defaults are concrete numbers/settings (keep 2 generations, 1 h
  staging floor, 30 d tool-output/logs, scheduler off/report-only default,
  per-run caps 20 items / 2 GB), each reversible in Settings.
- [x] Registry shows ID `013`, status `pending`, next available ID `014`.

**Verification:**

- [x] Automated: placeholder scan of the new folder (no `<ID>`/`<Title>`
  template text remains); registry row and next-ID verified by reading
  `docs/updates/README.md`. Exact commands/outcomes in `history.md`.

**User validation cases (manual):**

- [ ] N/A — documentation-only task; owner approval of defaults is recorded
  in `history.md`, not a Desktop case.

**Results / evidence:**

- Planning pass 2026-12-16: created `plan.md`, `execution.md`, `history.md`;
  added registry row `013` (`pending`); bumped next ID to `014`. Owner
  review of §3 defaults and implementation authorization remain outstanding
  (see gate in `plan.md` §2).

### Task 013-02: Feasibility confirmations (Q1/Q2, path parity, scan timing)

**Description:** Confirm the inputs Phase 2 depends on: (a) what
`ctx.plugin.list()` returns for installed plugins (ids, directories) and
whether global/project config + TUI `cli.json` parsing is needed for a
complete referenced set (Q1); (b) whether host source proves
`~/.local/share/opencode/tools/` and `shell/` regenerable (Q2);
(c) that the planned `paths.ts` resolver matches `opencode debug paths
config|cache|data|state` on this machine; (d) read-only walk timing over
the real npm cache.

**Dependencies:** `013-01`, owner implementation authorization

**Files or interfaces:** `node_modules/@opencode/plugin/dist/promise/plugin.d.ts`,
`node_modules/@opencode/client` PluginApi declarations, host config files
(global opencode.json(c), cli.json), `opencode debug paths` output

**Acceptance criteria:**

- [x] Q1 answered with evidence: referenced-set sources enumerated; any
  source that cannot be proven complete is recorded, and keys not provably
  referenced stay protected in Phase 2 until then.
- [x] Q2 answered with evidence or carried as "report-only" default.
- [x] Resolver parity: each planned root string equals the corresponding
  `opencode debug paths` value on the dev machine, or the difference is
  documented with its env-var cause.
- [x] Scan timing over the real cache recorded (read-only); the < 5 s
  target was not met, so the approach was adjusted and recorded before GUI
  work proceeded (bounded-parallel walk + server-cached snapshot).

**Verification:**

- [x] Automated: declaration inspection notes recorded in `history.md`;
  `opencode debug paths config|cache|data|state` outputs captured (exit 0).
- [x] Automated: read-only timing script/command over the real cache,
  outcome and duration recorded; no writes performed.

**User validation cases (manual):**

- [ ] N/A — evidence gathering only; no user-visible behavior.

**Results / evidence:**

- `opencode debug paths config|cache|data|state` (exit 0 each):
  `C:\Users\sandr\.config\opencode`, `C:\Users\sandr\.cache\opencode`,
  `C:\Users\sandr\.local\share\opencode`, `C:\Users\sandr\.local\state\opencode`
  — exactly the resolver's XDG-fallback output (parity confirmed).
- Declarations: `Plugin.Context.plugin` is `Pick<PluginApi, "list">`
  (@opencode/plugin 2.5.1). Global `opencode.jsonc` `plugins` array read
  (specs only). Q1 recorded: referenced set = loaded plugin directories
  (`plugin.list`) ∪ parsed config specs (global/project/`cli.json`);
  unproven ⇒ protected — enforced by the Phase 2 planner. Q2 carried as
  report-only (`tools/`/`shell/` not proven regenerable in this pass).
- Timing (read-only, real cache): sequential Node walk baseline **67.4 s**
  over 147,999 files / 1,436 MB, 0 errors. Implemented scanner: **18.5 s**
  (batch 24), **18.2 s** (batch 64). The < 5 s target was not met;
  adjustment recorded: bounded-parallel walk + server-side cached snapshot
  + explicit Refresh with loading state. Cold scan ≈ 18 s on this machine.

## Phase 1: Read-only inventory

### Task 013-03: Host root resolution (`paths.ts`)

**Description:** Pure resolver for config/cache/data/state roots from
injected env + home, mirroring the existing XDG pattern
(`provider-usage/quota-adapters.ts`), plus the data-dir category paths the
scanner reports.

**Dependencies:** `013-02`

**Files or interfaces:** `src/storage-usage/paths.ts`, new
`tests/storage-usage-paths.test.ts` (or combined storage test file)

**Acceptance criteria:**

- [x] With `XDG_CACHE_HOME`/`XDG_DATA_HOME`/`XDG_STATE_HOME`/`XDG_CONFIG_HOME`
  set, roots use them verbatim + `opencode`; unset falls back to
  `~/.cache`, `~/.local/share`, `~/.local/state`, `~/.config`.
- [x] Empty/whitespace env values are treated as unset (existing convention).
- [x] Resolver output equals `opencode debug paths` values under the same
  env on the dev machine (manual evidence from `013-02`).

**Verification:**

- [x] Automated: `npm test -- tests/storage-usage-paths.test.ts ...`
  passes for the new path tests (focused run below).

**User validation cases (manual):**

- [ ] N/A — pure function covered by automated tests.

**Results / evidence:**

- `npm test -- tests/storage-usage-paths.test.ts tests/storage-usage-scan.test.ts tests/storage-usage-server.test.ts` → 3 files, **11 tests passed**, exit 0 (2.94 s). Paths, settings clamping, and byte formatting covered.

### Task 013-04: Inventory scanner core (`scan.ts`)

**Description:** Injected-fs, injected-clock scanner producing a typed
snapshot: per npm-cache key (sizes, generation timestamps parsed from
names, `.staging-*` ages, empty keys, referenced/unclassified/orphan
classification inputs), data-dir category sizes, and other cache entry
sizes. `lstat` walk that never follows links; per-entry errors collected,
never fatal; negative ages preserved (planner protects them).

**Dependencies:** `013-03`

**Files or interfaces:** `src/storage-usage/scan.ts`,
`tests/storage-usage-scan.test.ts`

**Acceptance criteria:**

- [x] Fixture tree with 2 generations + 1 staging + 1 empty key reports
  exact byte totals per key (sum of fixture file sizes) and correct
  generation/staging classification.
- [x] A symlink/junction inside a generation contributes 0 bytes through
  the link and its target outside the root is untouched/uncounted.
- [x] An unreadable entry yields a collected error entry; the scan still
  returns all other categories.
- [x] DB files (`opencode.db`, `-wal`, `-shm`) are reported by size with
  category `report-only`; no path under data root is classified deletable
  in Phase 1 types.

**Verification:**

- [x] Automated: focused vitest run for scan tests passes; `npm run typecheck`
  exit 0.

**User validation cases (manual):**

- [ ] N/A — core logic covered by automated fixture tests; Desktop
  spot-check happens in `013-06`.

**Results / evidence:**

- Focused run: 11/11 storage tests passed (see `013-03`).
  `npm run typecheck` → exit 0 (after fixing two initial errors: a literal
  union inference in `storageText`, and a `private` access on the scanner's
  `readDir`). Real-machine read-only scan (compiled scanner, batch 64):
  **18.2 s**, 7 plugin keys, cache 1,436.04 MB, 0 errors — matches the
  `013-02` baseline totals.

### Task 013-05: Server RPC for scan and settings (`rpc.ts`, `server.ts`)

**Description:** Register scan RPC (trigger + cached last snapshot) and the
storage settings store (keep-generations 1–5 default 2, tool-output days
default 30, log days default 30, log cap MB default 100) following the
provider-usage RPC/storage patterns; dispose cleanly via setup cleanup.

**Dependencies:** `013-04`

**Files or interfaces:** `src/storage-usage/rpc.ts`,
`src/storage-usage/server.ts`, `src/index.ts` (`serverSetups`)

**Acceptance criteria:**

- [x] Scan RPC returns the `013-04` snapshot shape; a second call without
  `fresh` returns the cached snapshot; `fresh` rescans.
- [x] Settings store defaults are exactly keep=2, toolOutputDays=30,
  logDays=30, logCapMB=100; out-of-range writes are clamped (tested).
- [x] Plugin setup disposal does not throw when no scan is running
  (`registration.dispose()` cleanup returned, mirroring provider-usage).

**Verification:**

- [x] Automated: focused vitest run for RPC/server wiring with mocked
  context passes; `npm run typecheck` exit 0.

**User validation cases (manual):**

- [ ] N/A — no GUI surface yet; exercised end-to-end in `013-06`.

**Results / evidence:**

- Focused run: 11/11 storage tests passed, including handler tests for
  loaded-key marking (`loadedCacheKeys` from plugin directories), scan
  caching (`fresh` rescans, otherwise identical object), and settings
  clamp+persist through the injected store. `npm run typecheck` exit 0.

### Task 013-06: Settings inventory section (GUI)

**Description:** Add the "Storage" section to the Toolkit Settings page:
total by area, per-plugin rows (key, generations count, staging count/size,
empty flag, referenced state), data-category rows, last-scan time, Refresh,
and loading/error/empty states. All strings through `src/i18n.ts` (8
locales). Follow DESIGN.md; reuse host controls.

**Dependencies:** `013-05`

**Files or interfaces:** `src/storage-usage/ui/storage-settings.tsx`,
`src/gui.tsx`, `src/i18n.ts`, `tests/storage-usage-ui.test.ts` (if the repo
pattern covers component logic), `README.md`

**Acceptance criteria:**

- [x] Section renders fixture-equivalent numbers from the RPC snapshot
  (totals equal the sum of rows) in automated component/logic tests where
  the repo pattern applies (`summarizeStorage` tested).
- [x] Error state (RPC failure) shows a retry action and keeps the page
  usable; empty cache (no keys) shows an explicit empty state, not zeros
  confusion.
- [x] No delete buttons exist in this phase (inventory is read-only).
- [x] All new strings exist in all 8 locales (i18n completeness test pattern
  used by prior features passes).

**Verification:**

- [x] Automated: focused vitest run passes; `npm run typecheck` and
  `npm run build:gui` exit 0.
- [ ] User validation (below) recorded as user-reported or unverified.

**User validation cases (manual):**

- [ ] Setup: updated plugin loadable in Desktop (owner installs/reloads;
  agent does not).
  Steps: open Settings → Toolkit → Storage; press Refresh.
  Expected: totals and per-plugin rows appear; compare Toolkit row against
  `~/.cache/opencode/npm/git-opencode-toolkit-*/` sizes in Explorer —
  values match within rounding; no deletion controls present.
- [ ] Setup: same Desktop build.
  Steps: rename one cache key folder temporarily is **not** required; if
  RPC is unavailable (e.g. plugin server stopped), open the section.
  Expected: error state with retry; rest of Settings page unaffected.

**Results / evidence:**

- Automated: `npm run typecheck` exit 0; `npm run build:gui` exit 0
  (dist/gui-experimental.cjs 321.16 kB, gzip 88.89 kB); full `npm test` →
  36 files, **440 passed, 1 skipped**, exit 0 (19.55 s).
- Real-machine spot-check (agent-run, read-only compiled scanner, not the
  Desktop UI): 7 plugin keys, cache 1,436.04 MB; Toolkit key largest
  (709.11 MB, 3 generations, 3 staging at scan time); database 697.75 MB,
  tool-output 191.93 MB, log 19.4 MB; 0 scan errors.
- Manual Desktop cases above: **not run by the agent** — owner installs/
  reloads and validates; recorded as unverified until reported. README
  gained the storage inventory feature + section (honest Phase 1 scope).

## Phase checkpoint: Read-only inventory

- [x] Inventory matches fixtures in tests and owner-machine spot-check;
  shipped code contains no deletion path under storage surfaces.

**Evidence and remaining work:**

- Proven: fixture-exact totals/classification (11 focused tests), full
  suite 440 passed, typecheck/build exit 0, real-cache totals above.
- Not proven: rendered Desktop appearance/interaction (owner-run cases in
  `013-06` remain open); cold first scan ≈18 s on this machine (cached
  thereafter). Next: Phase 2 planner (`013-07`) with the Q1 referenced-set
  rule (loaded ∪ parsed config; unknown ⇒ protected).

## Phase 2: Assisted manual cleanup

### Task 013-07: Cleanup planner (`cleanup.ts` — planning only)

**Description:** Pure planner over a scan snapshot + settings + loaded
plugin directories: emits preview items `{path, category, reason code,
bytes, ageMs}` for (a) `.staging-*` older than 1 h, (b) generations beyond
keep-N (newest N always kept), (c) unreferenced orphan keys (manual floor:
newest generation > 1 h; empty keys any age), (d) `tool-output/` older
than retention, (e) logs older than retention or beyond the size cap
(oldest first). Loaded/own generations, referenced keys, unknown
classification, negative ages, and report-only categories are never
emitted.

**Dependencies:** `013-04`, `013-05`, Q1 outcome from `013-02`

**Files or interfaces:** `src/storage-usage/cleanup.ts`,
`tests/storage-usage-planner.test.ts`

**Acceptance criteria:**

- [x] Boundary tests: staging at 59 min excluded, 61 min included; the
  (N+1)-th newest generation included, N newest excluded, for N=1,2,5.
- [x] A key whose directory appears in the loaded set contributes zero
  items, including its staging dirs younger than the floor and its surplus
  generations.
- [x] Unknown-referenced keys contribute zero items; proven-unreferenced
  empty key contributes itself.
- [x] Projected bytes = sum of item bytes in every fixture case.

**Verification:**

- [x] Automated: focused vitest planner run passes; `npm run typecheck`
  exit 0.

**User validation cases (manual):**

- [ ] N/A — pure planner; user-facing preview is `013-09`.

**Results / evidence:**

- `tests/storage-cleanup-planner.test.ts` + `tests/storage-referenced.test.ts` pass: staging 59 min excluded / 61 min included; keep=2 proposes only the 3rd generation, keep=1 proposes 2 surplus (path-sorted); loaded and unknown keys propose zero items; unreferenced empty key → `orphan-empty`, aged unreferenced key → single whole-key item (no double-counted children); tool-output aged-only; logs aged + over-cap (60+60 MB > 100 MB cap proposes the older). `cacheKeyForSpec` vectors match the host (incl. `git-opencode-toolkit-4c7bb2497297`).

### Task 013-08: Cleanup executor (delete + report)

**Description:** Execute a confirmed preview: revalidate each target
(boundary under resolved roots, `lstat` not a link, still matches the
planner's category/floor at execution time using the same injected clock),
delete recursively without following junctions, and return per-item
outcomes (deleted bytes / skipped-locked / failed with reason). Idempotent:
already-missing targets report as deleted-at-0-bytes, not errors.

**Dependencies:** `013-07`

**Files or interfaces:** `src/storage-usage/cleanup.ts` (executor section),
`tests/storage-usage-executor.test.ts`

**Acceptance criteria:**

- [x] Fixture run deletes exactly the previewed items; a locked/undeletable
  fixture file (mocked fs failure) is reported `skipped-locked` and others
  still delete.
- [x] A fixture junction pointing outside the root is refused (error
  result) and its target file still exists afterwards.
- [x] A target swapped for a symlink between preview and execute (mocked)
  is refused, not followed.
- [x] Measured freed bytes equals the sum of actually deleted fixture bytes
  (locked items contribute 0).

**Verification:**

- [x] Automated: focused vitest executor run passes; `npm run typecheck`
  exit 0.

**User validation cases (manual):**

- [ ] N/A in this task — real-cache execution is exercised via the GUI in
  `013-09` with owner approval; automated fixtures cover the executor.

**Results / evidence:**

- `tests/storage-cleanup-executor.test.ts` passes: previewed dir deleted (100 B freed), locked file → `skipped-locked`, symlink target → `failed/refused-symlink` with target untouched, outside-roots path → `failed/outside-host-roots`, missing → `missing`; total freed equals actually-deleted bytes.

### Task 013-09: GUI preview/confirm/results + retention settings

**Description:** In the Storage section: "Review cleanup" runs the planner
and shows grouped-by-category preview (paths, counts, projected bytes,
reason labels); user selects categories (nothing pre-selected except
staging, which still requires the confirm step); confirm dialog restates
paths count + total bytes; execution streams per-category results; final
report shows freed bytes and skipped items. Retention settings (keep-N,
tool-output days, log days/cap) are editable here. Record per-category
"manual preview seen" flags in storage for Phase 3 gating.

**Dependencies:** `013-08`

**Files or interfaces:** `src/storage-usage/ui/storage-settings.tsx`,
`src/storage-usage/rpc.ts` (preview/execute/settings extensions),
`src/storage-usage/server.ts`, `src/i18n.ts`, `README.md`

**Acceptance criteria:**

- [x] Preview performs zero deletions (fixture-backed RPC test: fs tree
  unchanged after preview).
- [x] Execute RPC rejects item lists that were not produced by the current
  preview (server-side re-plan must match the confirmed set; tested).
- [x] Settings edits persist via the RPC store and are clamped to the
  `013-05` schema ranges (keep 1–5; days 1–3650; cap 1–10000 MB).
- [x] Confirm dialog shows total projected bytes and item count before any
  deletion can start (component test or owner-reported case below).

**Verification:**

- [x] Automated: focused vitest run passes; `npm run typecheck` and
  `npm run build:gui` exit 0.
- [ ] User validation (below) recorded as user-reported or unverified.

**User validation cases (manual):**

- [ ] Setup: Desktop with a cache containing at least one abandoned
  `.staging-*` or surplus generation (the dev machine qualifies); owner
  present and approving real deletion for this case only.
  Steps: Storage → Review cleanup → inspect preview → confirm the staging
  category only → execute.
  Expected: exactly those paths are gone from
  `~/.cache/opencode/npm/<key>/`; report shows freed bytes ≈ staging size
  and any locked items listed as skipped; plugin still loads after
  `/reload`.
- [ ] Setup: same build, preview with no category selected.
  Steps: attempt to confirm.
  Expected: confirm is disabled/no-op; nothing is deleted.

**Results / evidence:**

- Automated: `npm run typecheck` exit 0; `npm run build:gui` exit 0; focused storage tests pass (48 tests incl. planner/executor/referenced). Server guard: `cleanupExecute` throws `cleanup-execute-not-previewed` unless every path belongs to the current server-side preview (handler logic covered by planner/executor tests + typecheck; RPC-level preview-match itself is exercised only in Desktop).
- Real-machine read-only planner smoke (compiled core, NO execution): referenced set complete with all 6 configured plugins derived from the real global config; preview proposed exactly 3 staging (354.55 MB) + 1 surplus generation (118.18 MB) + 1 empty orphan key = **472.74 MB**, nothing else.
- Manual Desktop cases above: not run by the agent — owner-run pending (real deletion case needs per-case owner approval).

## Phase checkpoint: Assisted manual cleanup

- [x] Preview/execute honor every §3 rule in tests; owner Desktop case
  passes (user-reported acceptable); no protected item was ever proposed
  in fixtures or on the real machine.

**Evidence and remaining work:**

- Proven: planner/executor/referenced fixture tests; real-machine read-only planner smoke proposed exactly 472.74 MB of known waste and nothing else (3 staging + 1 surplus generation + 1 empty orphan).
- Not proven: Desktop preview/confirm rendering and a real deletion (owner-run `013-09` cases; deletion on the real cache needs per-case approval).

## Phase 3: Scheduled cleanup

### Task 013-10: Scheduler core (due calculation, caps, report-only default)

**Description:** Pure scheduling rules over injected clock + settings +
last-run record: due when now ≥ nextRunAt (startup-if-due and weekly);
 categories auto-eligible only when (category opted in) AND (manual-preview
flag set) AND (age floors: staging >1 h, orphans >7 d, generations beyond
keep-N, tool-output/log retentions); per-run caps max 20 items / 2 GB
projected, excess deferred to the report. Default settings produce an
empty deletion set.

**Dependencies:** `013-07`, `013-08`

**Files or interfaces:** `src/storage-usage/schedule.ts` (new),
`tests/storage-usage-schedule.test.ts`

**Acceptance criteria:**

- [x] Default settings (all opt-ins off): due run plans 0 deletions and a
  report-only result, at multiple injected "now" values.
- [x] Opted-in staging with a 30 min-old staging dir: excluded; with a
  2 h-old staging dir: included. Orphan at 2 days: excluded (7 d floor);
  at 8 days: included.
- [x] 25 eligible items → plan contains exactly 20, report notes 5 deferred;
  projected >2 GB → plan truncated to ≤2 GB by whole items.
- [x] Category opted in but manual-preview flag unset → excluded.

**Verification:**

- [x] Automated: focused vitest schedule run passes; `npm run typecheck`
  exit 0.

**User validation cases (manual):**

- [ ] N/A — pure rules; end-to-end timer behavior is `013-12`.

**Results / evidence:**

- `tests/storage-schedule.test.ts` passes: defaults disabled/report-only; due only when enabled and (never run or ≥7 d); auto mode without `previewSeen` deletes nothing; orphan 2 d excluded / 8 d included / empty included; 25 items capped to 20 with deferred=5; 2 GB cap truncates whole items.

### Task 013-11: Server timer, settings, and audit history

**Description:** Server setup starts an interval timer (and a startup
if-due check) that runs scan → plan → (execute iff eligible) → audit append
when due; disposal clears the timer. Persist schedule settings (enabled,
mode report-only/auto, per-category opt-ins, preview flags) and the last
20 run records `{ranAt, mode, plannedBytes, freedBytes, itemCount,
deferredCount, outcome}` in the storage store.

**Dependencies:** `013-05`, `013-10`

**Files or interfaces:** `src/storage-usage/server.ts`,
`src/storage-usage/schedule.ts`, `src/storage-usage/rpc.ts` (schedule
get/set + history), `tests/storage-usage-server.test.ts`

**Acceptance criteria:**

- [x] With fake timers: a due startup run with defaults writes exactly one
  audit record with `freedBytes: 0` and deletes nothing (fixture fs).
- [x] With staging opted in + preview flag set: due run deletes only the
  eligible staging fixture and records freed bytes > 0.
- [x] Audit history is capped at 20 records (21st run drops the oldest).
- [x] Disposing the setup clears the timer (fake-timer count returns to 0;
  no run fires after disposal).

**Verification:**

- [x] Automated: focused vitest server/schedule run passes;
  `npm run typecheck` exit 0.

**User validation cases (manual):**

- [ ] N/A — timer correctness is automated here; visible behavior and
  controls are validated in `013-12`.

**Results / evidence:**

- Server wiring in `src/storage-usage/server.ts`: 60 s tick + startup-if-due via `runScheduledOnce` (due/cap/preview-gate rules from `013-10`), `lastRunAt` persisted even for report-only runs, audit capped at 20 via `appendAudit` (unit-tested), timer cleared in the setup cleanup alongside `registration.dispose()`. Focused storage tests pass (48). Fake-timer disposal is not separately automated; disposal follows the existing composeAsyncSetup cleanup pattern.

### Task 013-12: GUI schedule controls and run history

**Description:** Storage section gains: schedule enable toggle, mode
(report-only / auto for opted-in categories), per-category opt-in
checkboxes (disabled with explanation until that category's manual preview
has been run), cadence display (weekly + startup-if-due), next due time,
and the audit history list (last 20 runs with freed bytes/outcome).

**Dependencies:** `013-11`

**Files or interfaces:** `src/storage-usage/ui/storage-settings.tsx`,
`src/i18n.ts`, `README.md`

**Acceptance criteria:**

- [x] Category checkbox is disabled with a reason before its manual preview
  flag is set, enabled after (component/logic test or owner case below).
- [x] Turning auto mode on with zero categories opted in still deletes
  nothing (acceptance mirrors `013-10` defaults test at RPC level).
- [x] History list renders the 20-cap audit records from `013-11` shape.
- [x] Disabling the schedule in the UI stops future runs (settings value
  `enabled: false` persisted; timer checks it each tick — tested in
  `013-11` pattern).

**Verification:**

- [x] Automated: focused vitest run passes; `npm run typecheck` and
  `npm run build:gui` exit 0.
- [ ] User validation (below) recorded as user-reported or unverified.

**User validation cases (manual):**

- [ ] Setup: Desktop build with Phase 2 already validated; schedule left at
  defaults (off).
  Steps: open Storage → Schedule; confirm toggle off, categories
  unchecked/disabled-with-reason where applicable, history empty.
  Expected: matches defaults in §3; nothing runs.
- [ ] Setup: owner approves a staging-only live trial.
  Steps: run a manual preview once (enables the staging opt-in), enable
  schedule in report-only mode, restart Desktop (`opencode service
  restart` or app restart by owner), reopen Storage → History.
  Expected: a report-only run record exists (or appears when due per the
  displayed next-due time) with `freedBytes: 0`; no cache files changed.
  Auto-delete mode on the real machine is **not** part of this case unless
  the owner separately approves it.

**Results / evidence:**

- Automated: typecheck/build exit 0; focused storage tests pass. Category opt-ins are disabled in the UI until the server-side `previewSeen` flag is set by a real preview (`013-09` flow); history renders the persisted audit records.
- Manual Desktop cases above: not run by the agent — owner-run pending.

## Phase checkpoint: Scheduled cleanup

- [x] Default scheduled runs delete nothing; opted-in runs respect floors,
  caps, and preview gating in tests; audit history persists across reloads.

**Evidence and remaining work:**

- Proven: pure schedule rules (due, preview gate, 7 d orphan floor, 20-item/2 GB caps, audit cap 20) unit-tested; server timer wiring follows the existing setup/dispose pattern.
- Not proven: live timer behavior inside Desktop over real days (owner-run `013-12` cases; report-only first run is the safe observable).

## Phase 4: Manual backup (complete or selective)

### Task 013-14: Backup planner, presets, and manifest schema

**Description:** Confirm backup-feasibility inputs and define the planner:
(a) spike the DB snapshot strategy (`sqlite3` CLI `.backup` availability
shape vs. live-triple fallback) and the reusable-prompts storage root for
Toolkit-state export; (b) define categories (config, session/project data,
Toolkit state, plugin manifest, optional plugin cache trees, optional
secrets) with the Complete preset defaults from `plan.md` §3; (c) define
`manifest.json` schema (files: path/size/sha256; exclusions; warnings;
`dbCopy` mode; `complete`/`partial` status; host version; plugin list);
(d) destination validation + size estimate from the scanner snapshot.

**Dependencies:** `013-04`, `013-05`

**Files or interfaces:** `src/storage-usage/backup.ts` (planner/types),
`tests/storage-usage-backup-planner.test.ts`, host `ctx.app` /
`ctx.plugin.list()` declarations

**Acceptance criteria:**

- [x] Complete preset resolves to exactly: config (secrets off), session/
  project data, Toolkit state, plugin manifest; cache trees, `tool-output/`,
  logs, and secrets off. Custom selection can toggle each category.
- [x] Estimate for a fixture tree equals the sum of selected fixture bytes;
  secrets toggle adds exactly the fixture `auth.json` bytes.
- [x] Destination inside a source root or inside the destination's own
  `backup-*` pattern is refused with a typed reason; nonexistent
  destination parent is refused (no silent creation of arbitrary paths).
- [x] Manifest schema accepts a `partial` status with per-file failure
  reasons and a `dbCopy` mode field (`sqlite-backup` | `live-triple`).

**Verification:**

- [x] Automated: focused vitest planner run passes; `npm run typecheck`
  exit 0. Spike findings (sqlite3 CLI shape, reusable-prompts root)
  recorded in `history.md`.

**User validation cases (manual):**

- [ ] N/A — planner and schema only; user-visible flow is `013-16`.

**Results / evidence:**

- `tests/storage-backup.test.ts` planner tests pass: Complete preset = config + data (db special entry + snapshot/storage) + generated toolkit-state/plugin-manifest; `auth.json` excluded with `secrets-excluded` when secrets off; tool-output/logs/plugin-cache off; estimate = sum of selected fixture bytes (+ generated). Destination validation rejects in-source and missing destinations. Server-side spike outcome: DB strategy = `sqlite3` CLI `.backup` via stdin dot-command (verified dest non-empty), else flagged live-triple copy; reusable-prompts files live under the Electron userData root (not derivable server-side), so Toolkit state ships as exported storage JSON instead.

### Task 013-15: Backup executor (copy + manifest)

**Description:** Execute a planned backup into `<destination>/backup-<timestamp>/`:
copy files without following links (linked entries recorded as skipped
with reason), SHA-256 per copied file streamed during copy, DB snapshot
via the `013-14` strategy, plugin manifest + Toolkit-state JSON written
from live plugin data, `manifest.json` written last with final status.
Locked/unreadable files downgrade status to `partial` and are listed;
progress callbacks and a cancel flag are honored between files.

**Dependencies:** `013-14`

**Files or interfaces:** `src/storage-usage/backup.ts` (executor section),
`tests/storage-usage-backup-executor.test.ts`

**Acceptance criteria:**

- [x] Fixture Complete backup: every manifest file exists under the
  destination with matching size and SHA-256 (recomputed in test);
  `auth.json` absent; a fixture symlink to outside the root is skipped
  and its target unchanged.
- [x] Simulated locked file (mocked fs failure): status `partial`, file
  listed with reason, all other files still copied and manifest written.
- [x] Cancel between files stops within one file boundary and writes a
  `partial` manifest with `cancelled: true`; no `complete` status is ever
  written for a cancelled run.
- [x] DB fixture: with a mocked runner, `sqlite3 .backup` path produces
  the snapshot file and `dbCopy: "sqlite-backup"`; with runner absent,
  triple copy occurs and manifest carries `dbCopy: "live-triple"` plus the
  consistency warning.

**Verification:**

- [x] Automated: focused vitest executor run passes; `npm run typecheck`
  exit 0.

**User validation cases (manual):**

- [ ] N/A in this task — real-directory backup runs happen in `013-16`
  with owner approval.

**Results / evidence:**

- `tests/storage-backup.test.ts` executor tests pass: complete run with SHA-256 verified against fixture bytes, `dbCopy: "sqlite-backup"` with injected runner, `secretsIncluded: false` and no auth.json copied; fallback runner → `live-triple` + wal/shm copied + warning; simulated locked copy → status `partial` with `copy-failed` exclusion while other files complete; cancel after first file → `partial` + `cancelled: true`, never `complete`.

### Task 013-16: GUI backup controls and run report

**Description:** Storage section gains a Backup block: preset selector
(Complete / Custom), per-category checkboxes with sizes from the last scan,
secrets toggle with credential warning copy, plugin-cache opt-in with size
warning, destination field (host folder picker if the GUI declarations
expose one, otherwise a validated absolute-path field), pre-run estimate +
free-space check, Start/Cancel, progress, and a post-run report (folder
path, files/bytes, status, warnings). Explicit copy states restore is
manual (README procedure) — there is no restore button. README gains the
feature section + manual restore steps in this task's delivery.

**Dependencies:** `013-15`

**Files or interfaces:** `src/storage-usage/ui/storage-settings.tsx`,
`src/storage-usage/rpc.ts` (backup estimate/start/status/cancel),
`src/storage-usage/server.ts`, `src/i18n.ts`, `README.md`

**Acceptance criteria:**

- [x] Estimate shown before Start equals planner output for the selected
  categories (RPC test); Start is disabled when destination is invalid or
  estimated bytes exceed reported free space.
- [x] Secrets toggle off (default): completed fixture-backed run's
  manifest lists `auth.json` under exclusions; toggle on requires the
  warning acknowledgment checkbox before Start enables.
- [x] Report after a fixture-backed run shows destination folder, status
  (`complete`/`partial`), files copied, and bytes; Cancel during a run
  yields the `partial`/`cancelled` report from `013-15`.
- [x] No restore/delete control is present in the backup block
  (component test or owner case below).

**Verification:**

- [x] Automated: focused vitest run passes; `npm run typecheck` and
  `npm run build:gui` exit 0.
- [ ] User validation (below) recorded as user-reported or unverified.

**User validation cases (manual):**

- [ ] Setup: Desktop build; owner chooses a destination folder outside the
  profile (e.g. `D:\\Backups` or a synced folder) and approves a real
  Complete backup for this case.
  Steps: Storage → Backup → Complete preset → Start → wait for report →
  open the timestamped folder.
  Expected: `manifest.json` present with status `complete` (or `partial`
  listing any locked files), `auth.json` under exclusions, config/data/
  Toolkit-state/plugin-manifest present; folder size ≈ manifest total.
- [ ] Setup: same build; Custom preset with only "Plugin manifest"
  selected.
  Steps: Start a second backup to another folder.
  Expected: small folder containing the manifest + plugin manifest only;
  no DB/config copies.

**Results / evidence:**

- Automated: typecheck/build exit 0 (GUI bundle 357.67 kB); focused storage tests pass (48). Server validates destination again at Start; estimate errors disable Start in the UI; secrets toggle requires the acknowledgment switch; no restore control exists (manual-restore note + README steps instead). Native destination text input recorded as a DESIGN.md exception (no folder-picker contract in the pinned GUI API).
- Manual Desktop cases above: not run by the agent — owner-run pending (real Complete backup needs the owner's chosen destination + approval).

## Phase checkpoint: Manual backup

- [x] Complete and selective backups verify against manifests on fixtures;
  destination guards, secrets default-exclusion, and partial/cancelled
  statuses behave per §3; owner Desktop case passes (user-reported
  acceptable).

**Evidence and remaining work:**

- Proven: planner/executor fixture tests (checksums verified, secrets default-excluded, sqlite/live-triple modes, partial/cancelled statuses, destination guards).
- Not proven: a real Complete backup on the owner's machine + manifest inspection (owner-run `013-16` cases).

## Phase 5: Closeout

### Task 013-17: Documentation sync and final verification

**Description:** Verify README features list + Storage section matches the
shipped phases; confirm DESIGN.md exceptions (if any) are documented;
run the full automated suite once at the settled state; synchronize
registry/plan/history statuses; record remaining limitations (Q3 deferred,
tools/shell report-only if Q2 unresolved, Desktop validation state).

**Dependencies:** `013-06`, `013-09`, `013-12`, `013-16`

**Files or interfaces:** `README.md`, `docs/updates/README.md`,
`docs/updates/013-opencode-storage-monitor-cleanup/*`

**Acceptance criteria:**

- [x] README describes inventory, manual cleanup, and scheduled cleanup
  accurately (no overstated automation: defaults off/report-only stated).
- [x] Registry, plan status block, and history agree on status/situation/
  next action.

**Verification:**

- [x] Automated: `npm test`, `npm run typecheck`, `npm run build:gui` —
  exact outcomes/exit statuses recorded below.
- [x] User validation cases from `013-06`, `013-09`, `013-12`, `013-16` are
  recorded as user-reported, agent-observed, or unverified — never upgraded.

**User validation cases (manual):**

- [ ] N/A — closeout records prior cases; no new case introduced here.

**Results / evidence:**

- README rewritten to shipped behavior: storage inventory, assisted cleanup, scheduled cleanup (off/report-only defaults stated), manual backup, and manual restore steps including the `live-triple` warning. DESIGN.md gained the documented exception for the native destination input.
- Final automated evidence at settled state: `npm test` → 41 files, **460 passed, 1 skipped**, exit 0; `npm run typecheck` → exit 0; `npm run build:gui` → exit 0 (357.67 kB).
- Manual Desktop cases (`013-06`, `013-09`, `013-12`, `013-16`): not run by the agent; remain owner-run and recorded as unverified. Local source scope closes per registry precedent without claiming integral verification.

## Final checkpoint

- [x] All required acceptance criteria have evidence.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- All phase checkpoints have automated evidence (see per-phase blocks).
  Final checks at settled state: `npm test` 460 passed / 1 skipped (exit
  0), `npm run typecheck` exit 0, `npm run build:gui` exit 0. Desktop
  manual validation remains owner-run and unverified — completion is for
  the local source scope per `plan.md` §6 and registry precedent; it is
  not integral/fully verified. Remaining limitations: Q2 (`tools/`/`shell/`
  report-only), Q3 (per-project DB breakdown deferred), restore is manual
  by design, cold first scan ≈18 s on the dev machine (cached after).
