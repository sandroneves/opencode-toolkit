# Update Plan — 013: OpenCode Storage Monitor and Cleanup

## Update status

- **ID:** `013`
- **Status:** `completed`
- **Created:** `2026-12-16`
- **Last updated:** `2026-12-17`
- **Situation:** Phase 5 complete in local source; automated checks passed. Desktop and real operations unverified.
- **Next action:** Owner validates the three blocks and two dialogs in Desktop.
- **Dedicated session title:** `Atualização 013 - Armazenamento e Limpeza - Concluída`
  (use the [label for the current status](../README.md#dedicated-session-title))
  — renamed and verified on authorization.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)

### Phase 5 — approved revision (supersedes earlier inline layouts)

Three Settings blocks: occupied storage with refresh/time and collapsed inventory,
cleanup policies with collapsed retention, conditional schedule controls and
independent collapsed history, and backup. Open two separate native dialogs.
Manual review starts empty; show estimated eligible bytes/count, proportional
selection bar, descending categories, all/none, expandable reasons, items and
technical paths, fixed subtotal, destructive confirmation and in-place results
(deleted/skipped/failed, removed size and details). Keep progress/results
available after dismissal. Backup reveals custom options only when needed;
preserve destination, estimate, warnings, acknowledgement, progress and cancel.

Use host dialogs and localized controls in `src/storage-usage/ui`, operation
state outside dialogs in `src/gui.tsx`, and the existing RPCs. Avoid stale
estimates, repeated submissions and accidental scheduling. No policy, deletion
eligibility, persistence or backup format changes, real operations or install.
Verify model behavior, UI wiring, existing safety suites, typecheck and GUI
bundle; owner checks Desktop focus, scroll, zoom, themes and reopening separately.
`server.ts` refreshes the manual preview and rechecks selected targets before
any deletion. A changed size, reason, category or eligibility requires another
review. This costs another scan on confirmation but does not widen eligibility.
Removed size is a sum of removed item sizes, not measured disk free space.

- **Related specs or updates:** Motivated by the plugin-cache accumulation
  investigated 2026-12-16 (host cache `~/.cache/opencode/npm/`: 591 MB for
  this plugin alone — 2 completed generations + 3 abandoned `.staging-*` —
  and ~1.3 GB total). Upstream host references: anomalyco/opencode issues
  #70310 (orphan cache keys never reclaimed), #71251 (no generation cap
  within the 7-day retention), #61131/#69758 (abandoned `.staging-*`),
  #62068 (deleting a generation a running server still uses). No prior
  Toolkit update covers storage monitoring.

**Status rule:** Keep the update `pending` throughout planning, including
discovery, feasibility analysis, drafting, review, and plan approval.
Use **Situation** to describe the current planning activity. Move to
`in_progress` only when authorized execution work actually begins, not when
the plan is created or approved. Synchronize the registry, plan, and history
when the status changes.

Follow the [implementation gate](../README.md#planning-and-implementation-gate):
finish the conceptual plan before completing the technical plan and the linked
checklist. Keep implementation blocked until those records are complete for
the approved scope and the owner explicitly authorizes implementation.

## 1. Request, proposal, and scope

### Request and context

The owner observed that every installed plugin version leaves a full copy in
the host cache (`~/.cache/opencode/npm/<key>/<generation>/`, ~118 MB each for
this plugin), including abandoned `.staging-*` installs, and asked whether
that behavior is intended and avoidable. Investigation confirmed the host's
`collect()` keeps the newest 2 generations plus everything younger than
7 days, runs only during `plugin update` of that exact spec, never reclaims
cache keys whose spec is no longer configured, and can leak `.staging-*`
directories when an install is interrupted (upstream issues above).

The owner then proposed a new Toolkit feature: monitor OpenCode disk usage —
sessions, projects, transient/temporary files, and plugins — and offer manual
and recurring scheduled cleanup. The owner further decided that **all three
phases belong to this single update** (one plan, phased delivery), rather
than splitting inventory, manual cleanup, and scheduling into separate
updates.

Phasing rationale: each phase is independently shippable and useful, and
later phases depend on the scanners and safety rules proven by earlier ones.
The one-way doors (what may ever be deleted, and with what protections) are
reviewed together here so they are not decided piecemeal.

### Objective

Give the owner a Toolkit-native "Storage" surface that:

1. inventories where OpenCode storage goes (plugin npm cache per plugin/key,
   data-dir categories, logs, transient tool output), with sizes and ages;
2. offers assisted manual cleanup of **regenerable** items only, with a
   dry-run preview, explicit confirmation, and a result report;
3. offers opt-in recurring scheduled cleanup restricted to the same
   regenerable categories, defaulting to report-only, with an audit history;
4. creates manual backups — a complete preset or a per-category selection —
   of global configuration, session/project data, Toolkit state, and a
   plugin-installation manifest, with per-file checksums and a written
   report. Backup is manual only in this update; restore is a documented
   manual procedure, not a Toolkit flow (see Excluded).

### Scope

- Included:
  - Read-only inventory of host storage: plugin cache keys outside any
    project (`~/.cache/opencode/npm/`) broken down per key into generations,
    `.staging-*` leftovers, empty/orphan keys, with sizes, timestamps, and a
    referenced/unreferenced classification; data-dir categories
    (`tool-output/`, `log/`, `tools/`, `shell/`, `snapshot/`, `repos/`,
    `opencode.db*`) reported by size; other cache entries (`bin/`,
    `browser-exports/`, `models.json`) reported by size.
  - Assisted manual cleanup limited to regenerable categories (§3 rules):
    abandoned `.staging-*`, surplus generations beyond the keep count,
    unreferenced orphan keys, aged `tool-output/`, aged/oversized logs.
    Dry-run preview → per-category selection → explicit confirmation →
    execution with per-item results (deleted / skipped-locked / failed) and
    measured bytes freed.
  - Recurring scheduled cleanup: own server-side timer (not the
    scheduled-prompts engine), off by default, report-only by default,
    per-category auto-delete opt-in, startup-if-due + weekly cadence,
    audit log of the last 20 runs, per-run caps (§3).
  - Manual backup (Phase 4): user-chosen destination folder; **Complete**
    preset or custom per-category selection — global config (with
    `auth.json` excluded unless an explicit, warned secrets toggle is on),
    session/project data (`opencode.db` snapshot, `snapshot/`, `storage/`),
    Toolkit state (plugin storage records exported as JSON + reusable
    prompts files), and a plugin-installation manifest (plugin list with
    source spec/version/revision from `ctx.plugin.list()` + configured
    specs, so plugins can be re-added on restore — cache trees themselves
    are copied only under an explicit, size-warned opt-in). Output is a
    timestamped folder containing copied files plus `manifest.json`
    (per-file path/size/SHA-256, exclusions, warnings, host version);
    `tool-output/` and logs are off by default. Includes destination
    validation (existing folder, outside every source root, enough free
    space), progress/reporting, and partial-failure status in the manifest.
  - Settings persistence through the existing `ctx.storage` stores; GUI
    section inside the existing Toolkit Settings page; i18n via the existing
    8-locale message system; README feature documentation on delivery,
    including the manual restore procedure.
- Excluded:
  - Deleting, pruning, vacuuming, or otherwise mutating sessions, messages,
    projects, or the `opencode.db`/`-wal`/`-shm` files. These are reported
    by size only. Any future session pruning is a separate, separately
    approved update with backup/migration rules.
  - `auth.json`, credentials, plugin storage records, and any file outside
    the resolved host roots (§5).
  - Cleanup of `tools/` and `shell/` data-dir contents beyond reporting,
    until a later decision proves them regenerable (open question Q2).
  - Proactive alerts/notifications when thresholds are crossed; the panel
    is pull-based, and scheduled runs report in-panel and in the audit log.
  - Restore flows: no restore button, merge, or overwrite logic in this
    update. The backup folder + manifest and the README's manual restore
    steps (stop service, replace folders) are the delivery; an undo/
    restore feature would be a separate update.
  - Scheduled or automatic backups (backup is manual-only here), and
    backups of secrets by default (`auth.json` requires the explicit
    toggle); cloud destinations/sync.
  - Any change to the host's own cache behavior, and any attempt to make
    the host collect faster; the feature compensates locally only.
  - Installing, publishing, deploying, or reloading the host plugin as part
    of planning or local implementation.

## 2. Procedure, conditions, and authorization

- Required approvals:
  - Owner approval of this plan (including the §3 defaults) before
    implementation starts.
  - Separate explicit owner authorization to implement, recorded in
    `history.md` (plan approval alone is not implementation authorization).
  - Separate explicit approval before any cleanup execution against the
    owner's real cache during development/manual validation, and before any
    plugin installation, host reload, publication, or deployment.
- Implementation gate: **Not ready** — conceptual plan, technical plan, and
  checklist are drafted in this pass; owner review and explicit
  implementation authorization are still outstanding.
- Operations explicitly covered by the request:
  - Creating this update's records (registry entry + 013 folder) — done in
    the planning pass.
  - Read-only inspection of host source, installed plugin declarations, and
    the owner's cache/data directories (sizes, names, ages only; no file
    contents of user data).
- Operations requiring separate approval:
  - All product implementation (`src/`, `tests/`, GUI bundle rebuild).
  - Running any cleanup or backup against real host storage (as opposed
    to fixture temp directories in automated tests).
  - Installing/publishing the updated plugin or reloading the Desktop host
    to validate; committing or pushing.
- Preconditions, environments, and rollback constraints:
  - Development and automated verification use synthetic fixture trees in
    temp directories with an injected clock; no real cache is touched.
  - Deletion categories are regenerable by design (re-download/reinstall or
    host re-creation); permanent delete is acceptable only inside those
    categories and only after preview + confirmation (manual) or explicit
    per-category opt-in (scheduled). Everything else is report-only.
  - Rollback of the feature itself: disable/remove the module from
    `serverSetups` and the GUI registration; settings records under the
    plugin's storage keys become inert and can be dropped later.
  - The update may close as `completed` for its local source scope with
    user-run Desktop validation recorded as unverified, per registry
    precedent; it must never be described as fully verified in that state.

## 3. Analysis and decisions

### Current state and affected contracts

- **Measurement (owner machine, 2026-12-16, read-only):**
  `~/.cache/opencode/npm/` ≈ 1.3 GB total. This plugin:
  `git-opencode-toolkit-4c7bb2497297/` = 591 MB (2 generations at revision
  `995e129`/`e043029` + 3 abandoned `.staging-*`), plus an empty orphan key
  `git-opencode-toolkit-28b23e1d3178/`. Plugin's own files ≈ 0.8 MB per
  generation; the rest is the installed dependency tree
  (`effect` ≈ 53 MB, `@opencode/*` ≈ 12 MB, …), so per-generation cost is
  host-side duplication, not Toolkit bloat.
  `~/.local/share/opencode/`: `opencode.db` 681 MB + `-wal` 32 MB,
  `tool-output/` 193 MB, `tools/` 230 MB, `shell/` 65 MB, `log/` 20 MB,
  `snapshot/` 8 MB.
- **Host cache contract (v2.5.0, `packages/util/src/npm.ts`):** keys are
  `<name>@<spec>` for registry packages and
  `git-<slug>-<sha256(spec)[:12]>` for git specs; each install stages into
  `.staging-<ts>-<uuid>` and renames to a numeric generation. `collect()`
  (update-only) keeps the newest 2 generations and anything younger than
  7 days, and staging younger than 1 hour. `generations()` ignores
  `<gen>.rejected` markers used by rollback (`reject()`).
- **Toolkit integration points (verified in source):**
  - Server part: `src/index.ts` composes `serverSetups` via
    `composeAsyncSetup` (`src/setup.ts`) with cleanup/dispose support;
    `Plugin.Context` (`@opencode/plugin` 2.5.1 declarations) exposes
    `storage`, `rpc`, and `plugin.list` (installed plugins).
  - GUI↔server RPC pattern exists in `src/provider-usage/rpc.ts` +
    `server.ts`; settings persistence via `ctx.storage.store(...)` with
    schema-validated records (e.g. `src/scheduled-prompts/main.ts`).
  - GUI: a single Toolkit `SettingsPage` (`id: "toolkit"`) is registered in
    `src/gui.tsx:579`; new sections follow that composition.
    [DESIGN.md](../../DESIGN.md) must be read before UI changes.
  - Filesystem safety pattern already exists in
    `src/reusable-prompts/store.ts` (`lstat`/`realpath` boundary checks,
    injected-fs interface for tests) and XDG path resolution in
    `src/provider-usage/quota-adapters.ts:235,410` and
    `analytics-reader.ts:18` (`XDG_DATA_HOME`/`XDG_CONFIG_HOME` with
    `~/.local/share` / `~/.config` fallbacks).
  - i18n: all user-visible strings go through `src/i18n.ts` (8 locales).
- **Docs/tooling:** scripts are `npm test`, `npm run typecheck`,
  `npm run build:gui` (recheck `package.json` before relying on them).

### Alternatives and decisions

Product defaults below are decided in this plan (reversible later in the
Settings UI); the owner may correct any of them at plan approval. They are
recorded here so the builder decides nothing during implementation.

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| One update, three phases (inventory → manual cleanup → scheduled) | Separate updates per phase; inventory-only scope | Owner decision (2026-12-16). One-way-door rules are reviewed once; each phase still ships independently and the update can remain `in_progress` between phases. |
| Phase 2 deletes permanently (no quarantine/recycle bin) | Quarantine folder with expiry; OS recycle bin | Eligible categories are fully regenerable (host re-downloads/reinstalls). Quarantine keeps bytes on disk and adds restore UI; recycle-bin APIs are not portable from a plugin server. Mitigation: preview + explicit confirmation + per-item report. |
| Sessions/projects/DB are report-only forever in this update | DB pruning/VACUUM; per-session deletion | Mutating `opencode.db` is destructive user-data work requiring backup/migration rules and separate approval. Size reporting satisfies "monitor" without the risk. |
| Keep newest **2** generations by default (setting: 1–5) | Keep 1; unlimited (host status quo) | Matches the host's rollback reserve (`collect()` keeps 2; `reject()` needs a previous generation). 1 loses one-step rollback; the setting lets the owner trade space vs. rollback depth. |
| `.staging-*` floor: **> 1 hour** old, hard floor (not configurable below 1 h) | Any age; configurable down to 0 | Mirrors host `stagingRetention`. A staging dir younger than 1 h may be an in-flight background install by the host itself. |
| Orphan keys: manual eligibility when unreferenced and newest generation > 1 h (empty keys at any age); scheduled eligibility only when > 7 days | 1 h for both; never delete orphans | Manual preview mitigates false positives; scheduled runs get a stricter floor because nobody is watching. Empty key dirs hold no data. |
| `tool-output/` default retention **30 days**; logs **30 days** and soft cap **100 MB** (oldest first) | 7 days; size-only caps | Conservative first defaults; both are Settings-configurable. `tools/`/`shell/` stay report-only until Q2 is resolved. |
| Scheduled cleanup: **off** by default; **report-only** unless a category is explicitly opted in; weekly cadence + run-if-due on startup | Enabled by default; daily cadence | Auto-delete of anything is opt-in per category, and opt-in requires having run a manual preview for that category (stored flag). No silent deletion on first run. |
| Own timer in the server setup, not the scheduled-prompts engine | Reuse scheduled-prompts dispatch | Scheduled prompts send model prompts into chats; cleanup must not consume a model call, depend on an idle chat, or be gated by busy policy. The existing scheduler's storage/timer patterns are reused, not its dispatch. |
| New section inside the existing Toolkit Settings page | Separate SettingsPage; side panel; command-palette-only | One Toolkit settings home already exists (`src/gui.tsx:579`); storage is a settings concern (retention values live there too). |
| Referenced set = union of `ctx.plugin.list()` directories, parsed global/project config `plugins` entries, and TUI `cli.json` plugins; **unknown ⇒ protected** | Config files only; plugin.list only | False-positive orphan deletion is the worst Phase 2 failure. Any source that cannot be proven complete makes unclassified keys ineligible until Q1 is resolved. |
| Never delete: the running generation of any loaded plugin (incl. Toolkit itself), anything ≥ the running directory's generation ancestor, and any path failing boundary/`lstat` checks | Age-only rules | Deleting files a running server loaded breaks reload on Windows (locks) and races host rollback. Loaded directories come from `ctx.plugin.list()`. |
| Scheduled-run caps: max **20 items** and **2 GB** projected per run; excess is reported, not deleted | Unbounded | Bounds worst-case damage from a bad classification week; the report tells the owner to run manual cleanup for the remainder. |
| Backup output is a timestamped **folder copy + `manifest.json`**, not a ZIP archive | ZIP file; tarball | No new archive dependency; a plain folder is inspectable/restorable with OS tools and per-file SHA-256 in the manifest proves integrity. Destination gets a fresh `backup-<timestamp>/` subfolder — never merged into an existing non-empty target. |
| DB snapshot: prefer the `sqlite3` CLI `.backup` when available; otherwise copy `db`+`-wal`+`-shm` together and mark the manifest `dbCopy: "live-triple"` with a restore warning | Triple copy only; add a native sqlite dependency | The online-backup API gives a transactionally consistent copy without new native deps. The fallback is honest about consistency risk instead of silent. Feasibility of the CLI path is confirmed in `013-14` (spike) before the executor relies on it. |
| Secrets (`auth.json`) excluded from the Complete preset; includable only via a separate toggle labeled with a credential warning | Include in Complete; never include | A "complete" backup that quietly copies API keys into a second folder is a credential leak waiting to happen; the toggle keeps the owner's explicit choice possible and auditable in the manifest. |
| Plugin cache trees are **not** in the Complete preset (manifest instead); copying them is an explicit opt-in with a size warning | Copy cache in Complete | Cache trees are regenerable (`plugin add` from the manifest's specs) and ~1.3 GB on the dev machine; Complete stays fast and small. The opt-in exists for offline-restore scenarios. |
| Backup is manual-only; restore is documented-manual (README steps), no restore UI | Scheduled backups; restore button | Owner request scoped manual backup. Restore-by-overwrite is its own one-way door (touches the live DB) and belongs to a separately approved update. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Deleting a generation a running host/plugin instance still uses (upstream #62068) | Broken reload/provider until reinstall; possible partial reads | Keep-newest-N + loaded-directory exclusion (`ctx.plugin.list()`) + age floors; locked files are reported as skipped, never retried aggressively. Evidence: Phase 2 executor tests with fixture "loaded" markers. |
| Following junctions/symlinks deletes files outside host roots (npm cache generations contain Windows junctions) | Catastrophic out-of-scope deletion | `lstat`-based walk that never follows links; every target revalidated against resolved roots at delete time (TOCTOU-safe re-check). Reuse the `reusable-prompts/store.ts` boundary pattern. Evidence: dedicated junction/symlink tests (Phase 2). |
| False-positive "orphan" (project-scoped plugin, TUI-only plugin in `cli.json`, disabled `-plugin` entry, spec the config parser missed) | Active plugin cache deleted; re-download on next start (offline = plugin unavailable until reinstall) | Q1 spike (`013-02`) proves the referenced-set sources; unknown ⇒ protected; scheduled floor 7 days. Worst case is regenerable cache loss, never user data. |
| Race with host background installs/updates creating or renaming `.staging-*`/generations during scan/cleanup | Deleting an in-flight install; hosts treats it as aborted install and retries/reinstalls | 1 h staging floor; re-stat before delete; host remains source of truth — a failed install is retried by the host on next startup. |
| Scan cost on multi-GB trees blocks the server/UI | Janky Desktop, slow panel | Async chunked walk, injected-fs core, in-memory cached last scan, explicit Refresh; cancellation token per scan. Evidence: fixture-scale tests + owner-machine read-only timing in `013-02`. |
| Clock skew / future timestamps make ages negative | Items wrongly eligible or permanently ineligible | Negative age ⇒ protected (eligible only when `now - ts > floor` strictly). Generation timestamps are parsed from names (host convention), falling back to `lstat` mtime only when the name carries no timestamp. |
| Path roots differ per OS/env (`XDG_*` vs. defaults; `opencode debug paths` is authoritative) | Scanning/deleting the wrong tree on some platform | Single `paths.ts` resolver mirroring existing XDG pattern; `013-02` cross-checks resolver output against `opencode debug paths config|cache|data|state` on the dev machine; tests inject env/home. |
| GUI surface violates DESIGN.md or host page constraints | Rework, unusable panel (precedent: pill width) | Read DESIGN.md first (existing rule); reuse host controls (`SettingsPage`, native dialog/confirm patterns from scheduled-prompts UI) instead of inventing; owner Desktop validation per phase. |
| Scope creep into session/DB management | Data-loss risk, unreviewable update | Explicit exclusion above; any such need becomes a new update with its own backup/migration gate. |
| Live DB copy inconsistent if the fallback triple-copy races concurrent writes | Backup silently corrupt; restore fails when needed most | Prefer `sqlite3 .backup`; fallback marks the manifest accordingly and the UI/README warn to stop the service for a guaranteed-consistent backup. Checksum verifies bytes copied, not transaction consistency — the manifest says so. |
| Backup destination inside a source root, inside the Toolkit repo, or with insufficient free space | Recursive self-copy, runaway growth, or a half-written backup trusted as complete | Destination validation before copying (outside all source roots and outside the current workspace folder), free-space preflight via `statfs`, fresh timestamped subfolder, manifest written last with `complete`/`partial` status. |
| Secrets copied into backups (auth.json, config with tokens) | Credential exposure in a second location | Excluded by default; explicit warned toggle; manifest records whether secrets were included. README advises treating backup folders as sensitive. |

### Open questions

- **Q1 (blocks Phase 2 eligibility, not Phase 1):** What is the complete,
  authoritative referenced-plugin set available to a server plugin —
  `ctx.plugin.list()` contents alone, or must global/project config files
  and TUI `cli.json` also be parsed? Owner: builder, via the `013-02`
  spike against installed declarations + a read-only runtime probe.
  Fallback until proven: unclassified keys are report-only.
- **Q2 (blocks any `tools/`/`shell/` cleanup, not reporting):** Are
  `~/.local/share/opencode/tools/` and `shell/` contents regenerable?
  Owner: builder, from host source. Default until answered: report-only.
- **Q3 (non-blocking):** Should Phase 1 also estimate per-project/session
  storage beyond the DB file (e.g. snapshot dirs)? Default: DB-level
  totals only in this update; per-project breakdown needs a host API
  decision and is deferred.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 0 — Feasibility confirmations | `013-02` | Referenced-set sources and path-root parity documented with evidence; Q1/Q2 answered or explicitly carried as conservative fallbacks; scan-timing noted on the real cache (read-only). |
| 1 — Read-only inventory | `013-03`–`013-06` | Settings section renders host storage inventory matching fixture expectations in tests and the owner's real totals (spot-checked manually); zero deletes possible in this phase; loading/error/empty states covered. |
| 2 — Assisted manual cleanup | `013-07`–`013-09` | Preview lists exactly the eligible regenerable items per §3 rules on fixtures; execution deletes only previewed+confirmed items, skips locked ones with reasons, and reports measured bytes freed; protected sets are never proposed. |
| 3 — Scheduled cleanup | `013-10`–`013-12` | With all defaults, a due scheduled run deletes nothing and records a report; with a category opted in (after manual preview), a due run deletes only that category within floors/caps and appends an audit entry; disabling stops future runs. |
| 4 — Manual backup (complete or selective) | `013-14`–`013-16` | Complete preset and custom selection produce a timestamped folder whose `manifest.json` lists every copied file (path/size/SHA-256), every exclusion, and `complete`/`partial` status; checksums verify on fixtures; `auth.json` absent unless the warned toggle was on; destination guards refuse in-source/insufficient-space targets. |
| 5 — Closeout | `013-17` | README feature documented incl. manual restore steps; update records synchronized; automated checks green; owner Desktop validation recorded as user-reported or unverified per precedent. |

Order is dependency-driven: scanner (Phase 1) → planner/executor (Phase 2)
→ timer + audit (Phase 3) → backup planner/executor (Phase 4, reusing the
scanner, paths, and RPC patterns). No percentage completion is used; phase
checkpoints in `execution.md` carry the evidence.

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/storage-usage/paths.ts` (new) | Resolve host roots (config/cache/data/state) from `XDG_*_HOME` env with `~/.config`, `~/.cache`, `~/.local/share`, `~/.local/state` fallbacks, following `provider-usage/quota-adapters.ts`; pure function of injected env + home. | Parity-checked against `opencode debug paths` in `013-02`. No fs access. |
| `src/storage-usage/scan.ts` (new) | Inventory core over an injected fs interface (mirroring `reusable-prompts/store.ts`): npm-cache keys → generations/`.staging-*`/empty keys with parsed timestamps and sizes; data-dir category sizes; cache `bin`/`browser-exports`/`models.json` sizes. `lstat` walk, never follows links, partial errors collected per-entry. Pure classification (referenced/unknown) kept separate from walking. | Phase 1. Fixture-tested; clock injected for age determinism. |
| `src/storage-usage/cleanup.ts` (new) | Planner: applies §3 eligibility (floors, keep-N, loaded/own exclusion, referenced protection, per-category retention) to a scan snapshot → preview items with projected bytes and reason codes. Executor: revalidates boundary + `lstat` at delete time, deletes, classifies outcomes (deleted/skipped-locked/failed), measures freed bytes. | Phase 2. Depends on `scan.ts` types and `paths.ts` roots. |
| `src/storage-usage/backup.ts` (new) | Backup planner (Complete preset + per-category selection, secrets/cache-tree toggles, destination validation, size estimate) and executor (folder copy with SHA-256 manifest written last; DB snapshot via `sqlite3 .backup` when available else live-triple copy flagged in manifest; plugin manifest from `ctx.plugin.list()` + configured specs; Toolkit state export). Progress/cancel via the injected fs/runner interfaces. | Phase 4. Depends on `paths.ts`, `scan.ts` sizing, and the `013-14` spike for the sqlite3 CLI path and reusable-prompts root. |
| `src/storage-usage/rpc.ts` (new) | RPC contract GUI↔server (scan, preview, execute, settings get/set, schedule state/history, backup estimate/start/status), following `src/provider-usage/rpc.ts` schema conventions. | Phases 1–4 progressively; contract additions are additive. |
| `src/storage-usage/server.ts` (new) | Server setup: registers RPC handlers via `ctx.rpc`; reads settings store and `ctx.plugin.list()`; caches last scan in memory; Phase 3 adds the timer with dispose cleanup; Phase 4 adds backup runs. Registered in `src/index.ts` `serverSetups` via `composeAsyncSetup`. | Phase 1 registers scan; Phase 2 adds preview/execute; Phase 3 adds scheduler; Phase 4 adds backup. |
| `src/storage-usage/ui/storage-settings.tsx` (new) | Settings section component: totals, per-plugin/category breakdown, refresh, states; Phase 2 adds selection/preview/confirm/results; Phase 3 adds schedule settings + run history; Phase 4 adds backup preset/category/destination controls + run report. Consumes host controls per DESIGN.md. | Mounted from `src/gui.tsx` inside the existing Toolkit Settings page. |
| `src/gui.tsx` (edit) | Mount the storage section in the Toolkit `SettingsPage` render; wire RPC client calls beside existing usage/failover wiring. | Additive; existing sections unchanged. |
| `src/index.ts` (edit) | Add storage server setup to `serverSetups`. | Additive; failure of one setup still disposes the rest (`composeAsyncSetup`). |
| `src/i18n.ts` (edit) | Add storage message keys for all 8 locales following the existing tables. | English is the source locale; untranslated keys must not ship. |
| `tests/storage-usage-*.test.ts` (new) | Fixture-tree tests: path resolution, scan classification/sizing, planner eligibility boundaries (floors, keep-N, protections, negative ages), executor safety (junction refusal, locked-skip, out-of-root refusal), scheduler due/caps/audit with injected clock. | `npm test` (vitest, node env). No real host dirs touched. |
| `README.md` (edit, at delivery) | Features list + feature section for Storage monitor/cleanup, per repository rule that user-visible features update the README in the same delivery. | Phase checkpoints that ship user-visible behavior update it then; final closeout verifies. |
| `DESIGN.md` (read; edit only if a justified exception arises) | Conformance for the new Settings section; document any exception in DESIGN.md instead of inventing local variants. | Existing governance; checked in each GUI task. |

Compatibility notes: additive plugin-internal module; no changes to existing
RPC contracts, storage keys, or host contracts. Settings records live under
new `ctx.storage` keys in the plugin namespace. The feature must keep
working (in degraded, report-only form) if `ctx.plugin.list()` returns
nothing: unclassified keys are protected, never deleted.

## 6. Completion boundary

- Required criteria:
  - Phase 1 checkpoint: inventory correct on fixtures and spot-checked on
    the owner's machine; no deletion capability exists in the shipped code
    path for this phase.
  - Phase 2 checkpoint: preview/execute honor every §3 rule in tests,
    including loaded/own-generation protection, junction refusal, and
    locked-file skip reporting; manual Desktop case passes (owner-run).
  - Phase 3 checkpoint: default scheduled behavior deletes nothing;
    opted-in category behavior respects floors/caps and writes audit
    entries; timer disposes cleanly on plugin unload.
  - Phase 4 checkpoint: Complete and selective backups produce verified
    manifests (checksums match fixture bytes, exclusions honored,
    `partial` status on simulated locked files); destination guards and
    the secrets toggle behave per §3; no restore action exists in the UI.
  - README updated in the same delivery as each user-visible phase,
    including the manual restore procedure with Phase 4.
- Required verification: automated checks (`npm test`, `npm run typecheck`,
  `npm run build:gui`) recorded per task in `execution.md`; user-run manual
  Desktop validation cases listed separately per task. Exact commands,
  outcomes, and exit statuses are recorded during execution, not promised
  here.
- Documentation to update: `README.md` (features + section), this update's
  `plan.md`/`execution.md`/`history.md` and the registry row on status
  changes; `DESIGN.md` only if a justified exception is introduced.
- Rollback or cutover boundary: local source only until the owner separately
  authorizes installation. Feature rollback = unregister the new setup/
  section; storage records become inert. Deleted cache items are
  regenerable by the host (reinstall/re-download); no user-data rollback is
  needed because sessions/projects/credentials are never touched.
- Conditions for `completed`:
  - All three phase checkpoints and the final checkpoint in `execution.md`
    have evidence; or the local source scope is complete with owner-run
    Desktop validation explicitly recorded as unverified (precedent) —
    never described as integral/fully verified in that state.
  - If the owner stops the update before all technical criteria are met,
    use `cancelled`, record the decision in `history.md`, and retain the
    outstanding gaps here and in `execution.md`.
