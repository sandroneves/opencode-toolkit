# Update History — 013: OpenCode Storage Monitor and Cleanup

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-16 — Update created; three-phase plan drafted

- **Status:** `none` → `pending`
- **Phase / situation:** Planning. Conceptual and technical plan drafted
  covering inventory (Phase 1), assisted manual cleanup (Phase 2), and
  scheduled cleanup (Phase 3) in this single update, per the owner's
  direction that all phases belong to the same update plan.
- **Completed since prior entry:** Reserved ID `013` in
  `docs/updates/README.md` (next ID bumped to `014`); created
  `plan.md` and `execution.md` from `_template/`; measured host storage
  read-only on the dev machine (npm cache ~1.3 GB; this plugin 591 MB =
  2 generations + 3 abandoned `.staging-*`; `opencode.db` ~713 MB with
  WAL; `tool-output/` 193 MB) and verified the host `collect()` retention
  rules and upstream issues (#70310, #71251, #61131, #69758, #62068);
  verified Toolkit integration points in source (`src/index.ts` server
  setups, `src/gui.tsx:579` SettingsPage, provider-usage RPC/storage
  patterns, `reusable-prompts/store.ts` fs-boundary pattern, XDG
  resolution in `provider-usage/quota-adapters.ts`).
- **Decisions / blockers:** §3 defaults recorded for owner review
  (keep 2 generations, 1 h staging floor, 30 d tool-output/log retention,
  scheduler off/report-only by default, per-run caps 20 items/2 GB,
  sessions/DB report-only, permanent delete only for regenerable
  categories after preview+confirm). Open questions Q1 (referenced-set
  completeness; blocks Phase 2 eligibility), Q2 (`tools/`/`shell/`
  regenerability), Q3 (per-project breakdown; deferred). Implementation
  gate: not ready — owner plan approval and explicit implementation
  authorization outstanding.
- **Verification:** `tlc-plan` lessons check
  (`python .../lessons.py list --status confirmed`) returned no confirmed
  lessons. Folder listing confirmed `plan.md`/`execution.md` present;
  placeholder scan found no leftover template markers (only the
  self-referential mention in task `013-01`); task-heading scan confirmed
  IDs `013-01`–`013-13` in order. `git status --porcelain -- docs/updates`
  showed only `M docs/updates/README.md` and the new `013-.../` folder.
  No automated tests run (documentation-only change); no code changed.
- **Next action:** Owner reviews `plan.md` §3 defaults. On explicit
  authorization, record it here, rename the dedicated session status if
  it changes, and start `013-02`.

## 2026-12-16 — Scope extended: manual complete/selective backup (Phase 4)

- **Status:** `pending` → `pending`
- **Phase / situation:** Planning. The owner added a manual backup feature
  (complete preset or per-category selection) and directed it into this
  same update.
- **Completed since prior entry:** Amended `plan.md` (objective item 4,
  scope included/excluded, six new §3 decisions, three new risks, Phase 4
  row, backup module in the technical plan, Phase 4 completion criteria)
  and `execution.md` (new Phase 4 tasks `013-14` planner/presets/manifest,
  `013-15` executor, `013-16` GUI; closeout renumbered to Phase 5 /
  `013-17`; scheduled-cleanup checkpoint moved before Phase 4).
  Decisions recorded: timestamped folder copy + `manifest.json` (SHA-256
  per file) instead of ZIP; DB snapshot prefers `sqlite3 .backup` with a
  flagged live-triple fallback; `auth.json` excluded by default behind a
  warned toggle; plugin cache trees excluded from Complete (manifest
  instead) behind a size-warned opt-in; backup manual-only and restore
  documented-manual in README (no restore UI; separate future update if
  wanted).
- **Decisions / blockers:** Backup feasibility (sqlite3 CLI shape,
  reusable-prompts root, destination picker availability in GUI
  declarations) is assigned to task `013-14` before the executor relies on
  it. Implementation gate unchanged: not ready.
- **Verification:** Task-heading scan confirmed Phases 0–5 with tasks
  `013-01`–`013-17` in order and no stale `013-13` references;
  placeholder/stale-text scan clean. Registry row `013` added and next ID
  `014` verified in `docs/updates/README.md`. No tests run
  (documentation-only); no code changed.
- **Next action:** Owner reviews the consolidated four-phase plan
  (including backup defaults). On explicit authorization, record it here
  and start `013-02`.

## 2026-12-16 — Plans confirmed ready; implementation authorized and started

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Phase 0/1 execution starting. Readiness assessed:
  conceptual plan (§§1–4), technical plan (§§5–6), and the execution
  checklist are complete; open questions Q1/Q2 carry conservative
  fallbacks (unknown ⇒ protected; `tools/`/`shell/` report-only) and gate
  only their respective later capabilities, so they do not block starting.
- **Completed since prior entry:** Owner authorized implementation
  ("já pode iniciar a implementação"). This entry records that
  authorization. No product code changed yet in this entry.
- **Decisions / blockers:** Owner-approved §3 defaults stand as recorded.
  Real-cache cleanup/backup execution during validation still requires
  separate explicit approval per case (`013-09`, `013-16`); fixture-based
  automated tests do not.
- **Verification:** Not run yet — `013-02` evidence gathering follows in
  this pass and is recorded per task in `execution.md`.
- **Next action:** Execute `013-02`, then Phase 1 (`013-03`–`013-06`).

## 2026-12-16 — Phase 0/1 complete: feasibility evidence and read-only inventory shipped in source

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Phase 1 checkpoint reached (automated evidence);
  owner-run Desktop validation cases in `013-06` remain open. Next phase
  is assisted manual cleanup (Phase 2).
- **Completed since prior entry:** `013-02` evidence (debug-paths parity,
  `plugin.list` availability, sequential-baseline 67.4 s → implemented
  scanner 18.2 s cold over 148k files, Q1 referenced-set sources recorded,
  Q2 carried report-only). Implemented `src/storage-usage/paths.ts`,
  `settings.ts`, `scan.ts`, `format.ts`, `rpc.ts`, `server.ts`, and
  `ui/storage-settings.tsx`; wired the server setup in `src/index.ts`, the
  Settings section in `src/gui.tsx`, 26 storage i18n keys × 8 locales in
  `src/i18n.ts`, and README feature docs. Added tests
  `tests/storage-usage-{paths,scan,server}.test.ts`.
- **Decisions / blockers:** Cold-scan budget adjusted per `013-02`
  evidence: <5 s target not met on this machine (~148k files); accepted
  mitigation is bounded-parallel walk + server-cached snapshot + explicit
  Refresh with loading state. Q1/Q2 fallbacks stand (unknown ⇒ protected;
  `tools/`/`shell/` report-only). No blocker for Phase 2 planning rules.
- **Verification:** Focused: `npm test -- tests/storage-usage-*.test.ts`
  → 11 passed, exit 0. `npm run typecheck` → exit 0 (after fixing two
  initial errors). `npm run build:gui` → exit 0 (321.16 kB). Full:
  `npm test` → 36 files, 440 passed, 1 skipped, exit 0. Real read-only
  scan: 7 keys, cache 1,436.04 MB, 0 errors. Desktop rendering NOT
  verified by the agent (owner-run cases pending).
- **Next action:** Phase 2 (`013-07` planner with Q1 referenced-set
  parsing, `013-08` executor, `013-09` GUI) under the same authorization;
  real-cache execution only with per-case owner approval.

## 2026-12-16 — Phase 2 complete in source: assisted manual cleanup

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Phase 2 checkpoint reached (automated evidence +
  read-only real-machine planner smoke). Desktop preview/confirm cases in
  `013-09` remain owner-run.
- **Completed since prior entry:** Fixed scanner scoped-key flattening
  (`@scope/<name>@<spec>`) and loaded-key derivation for scoped keys.
  Implemented `src/storage-usage/referenced.ts` (host key derivation
  verified against the observed `git-opencode-toolkit-4c7bb2497297`
  folder, JSONC config parsing, referenced-set completeness),
  `cleanup.ts` (pure planner: 1 h staging floor, keep-N surplus
  generations, proven-orphan whole-key items, aged tool-output/logs with
  cap; executor with boundary + no-symlink revalidation and
  deleted/skipped-locked/failed/missing outcomes), server RPC
  (`cleanupPreview` stores the preview and sets `previewSeen` flags;
  `cleanupExecute` rejects anything not in the current preview), and the
  GUI cleanup + retention blocks (category switches, host destructive
  confirm, result summary, keep/days/cap presets).
- **Decisions / blockers:** Unknown keys contribute zero items (Q1
  fallback enforced in the planner); orphan keys emit one whole-key item
  to avoid double-counting nested staging/generations. No blockers.
- **Verification:** Focused tests (referenced/planner/executor + Phase 1
  storage tests) pass. Read-only planner smoke on the real cache
  (compiled core, no execution): referenced set complete (6 plugins
  derived from the real global config); preview = 3 staging (354.55 MB)
  + 1 surplus generation (118.18 MB) + 1 empty orphan = 472.74 MB.
- **Next action:** Phase 3 (`013-10`–`013-12`): schedule rules, server
  timer/audit, GUI schedule controls.

## 2026-12-16 — Phase 3 complete in source: scheduled cleanup

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Phase 3 checkpoint reached (pure-rule tests +
  wiring). Live timer behavior in Desktop remains owner-observed.
- **Completed since prior entry:** Implemented `schedule.ts` (due
  calculation weekly/startup-if-due, auto-mode gating on opt-in +
  `previewSeen`, stricter 7-day orphan floor for scheduled runs, 20-item/
  2 GB caps with deferral reporting, audit cap 20), server persistence
  (`storage.schedule.v1`, `storage.audit.v1`), `runScheduledOnce`
  (fresh scan → plan → execute only when eligible → audit + `lastRunAt`),
  a 60 s tick timer with disposal in the setup cleanup, schedule RPCs,
  and GUI schedule controls (enable switch, mode select, per-category
  switches disabled until previewed, next-run and history rows).
- **Decisions / blockers:** Floor-excluded items are not counted as
  cap-deferred (deferred counts only cap truncation). Defaults remain
  disabled + report-only. No blockers.
- **Verification:** `tests/storage-schedule.test.ts` passes (defaults,
  due weekly, preview gate, orphan floor, caps, audit cap). Full suite
  and typecheck/build green at closeout (see final entry).
- **Next action:** Phase 4 (`013-14`–`013-16`): manual complete/selective
  backup.

## 2026-12-16 — Phase 4 complete and update closed for local source scope

- **Status:** `in_progress` → `completed`
- **Phase / situation:** All four phases implemented in source. Closed as
  `completed` for the local source scope with owner-run Desktop
  validation explicitly unverified (registry precedent); not integral or
  fully verified. No commit, installation, publication, host reload, or
  real-cache deletion/backup was performed by the agent.
- **Completed since prior entry:** Implemented `backup.ts` (Complete
  preset vs per-category selection, destination validation, folder copy
  with per-file SHA-256 manifest written last, `sqlite3 .backup` with
  flagged live-triple fallback, secrets excluded by default, cancel/
  progress, partial status), backup RPCs (estimate/start/status/cancel
  with single-run guard), GUI backup block (preset, category switches,
  warned secrets acknowledgment, destination field — DESIGN.md exception
  recorded — estimate, progress, last result; no restore control), and
  README documentation including manual restore steps. Closeout (`013-17`)
  synchronized README, DESIGN.md, plan, execution, history, and registry.
- **Decisions / blockers:** DB snapshot prefers the `sqlite3` CLI;
  reusable-prompts files (Electron userData) are represented via exported
  Toolkit storage JSON instead of guessing app-data paths. Remaining
  limitations: Q2 (`tools/`/`shell/` report-only), Q3 (per-project DB
  breakdown deferred), restore manual by design.
- **Verification:** Full `npm test` → 41 files, **460 passed, 1 skipped**,
  exit 0. `npm run typecheck` → exit 0. `npm run build:gui` → exit 0
  (357.67 kB). Focused storage suites: 48 tests. Desktop cases
  (`013-06/09/12/16`) not run by the agent — owner-run, recorded as
  unverified.
- **Next action:** None for the local source scope. Owner runs the
  Desktop validation cases (inventory, cleanup preview on real cache with
  approval, report-only scheduled run, Complete backup to a chosen
  folder) and commits when satisfied.

## 2026-12-17 — Phase 5, completed → in_progress

Owner approved the revised three-block/two-dialog design and requested updating
this plan and applying it locally. Reviewed the existing inline UI, GUI signals,
cleanup outcomes and host patterns. Plan and checklist ready; begin 013-18–21.
No real data operations, installation or commit authorized.

## 2026-12-17 — Phase 5, in_progress → completed (local source)

Delivered the compact Settings blocks, independent dialogs and operation
state. A failing fixture showed a cache could become loaded between preview
and confirmation. Manual cleanup now rechecks all selected candidates before
deletion and rejects failed plugin lookups. Backup requires a matching estimate.
Source, bundle and documentation reviewed; see `execution.md` for the passing
checks. Next: owner validates both dialogs and the Settings layout in Desktop.
No live operations or installation performed.
