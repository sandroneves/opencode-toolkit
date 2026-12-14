# Update History — 010: Prompt Surfaces and Project Picker Polish

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-13 — Update reserved; scope approved

- **Status:** `—` → `pending`
- **Phase / situation:** User accepted the proposed UX direction and authorized
  updating the plan and implementing the changes. Conceptual and technical
  planning are being recorded before execution begins.
- **Completed since prior entry:** Reserved permanent ID `010`; inspected the
  clean committed baseline `04e1945 Adopt host design system across Toolkit UI`,
  the picker/dialog styles, scheduled prompt disclosure, reusable/scheduled
  card rules, project target helper, and relevant tests/translations.
- **Decisions / blockers:** Keep transient prompt/project selections in
  host-native dialogs and ongoing scheduled-prompt management in the host side
  panel. Align card visuals without erasing feature-specific metadata. Remove
  scheduled prompt body preview from collapsed state but preserve full text
  behind disclosure. No unresolved product decision blocks implementation.
  Installation, publishing, deployment, and host changes remain out of scope.
- **Verification:** Baseline state inspected; no source/test implementation has
  started.
- **Next action:** Complete the technical plan and checklist; then start
  tests-first implementation under the user's explicit authorization.

## 2026-12-13 — Plan approved; implementation authorized and started

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Both conceptual and technical plans and the stable
  checklist are complete. The user explicitly authorized implementation.
- **Completed since prior entry:** Recorded the accepted design decisions,
  file mapping, task dependencies, risks, and manual/automated verification.
- **Decisions / blockers:** No blocking product decisions remain. Preserve
  dialog/panel separation and feature-specific card contents.
- **Verification:** Plan/checklist review and `git diff --check` on the update
  records passed; product tests have not run yet.
- **Next action:** Add focused failing tests in the prompt-surface and
  project-target lanes, then implement their approved changes.

## 2026-12-13 — Implementation and verification complete

- **Status:** `in_progress` → `completed`
- **Phase / situation:** Both implementation tasks are complete. Automated and
  source acceptance criteria passed; Desktop visual verification remains a
  user-run handoff.
- **Completed since prior entry:** Picker width now fills its host dialog;
  reusable and scheduled cards share their base visual grammar; scheduled
  prompt text is hidden behind a fixed localized disclosure label; move-project
  choices use readable names/folder basenames while preserving canonical paths.
- **Decisions / blockers:** Kept dialog vs side-panel patterns unchanged as
  approved. No implementation blocker remains. No install, host change,
  publish, deployment, or commit was performed for Update 010.
- **Verification:** `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 3 files, 52 tests passed, exit 0; `npm test -- tests/project-menu-targets.test.ts` — 3 tests passed, exit 0; `npm test` — 24 files, 223 passed, 1 skipped (224 total), exit 0; `npm run typecheck` — passed, exit 0; `npm run build:gui` — passed, exit 0; `git diff --check` — passed, exit 0. Read-only final review found no actionable findings.
- **Limitations:** OpenCode Desktop rendering, contrast measurement, and
  assistive-technology behavior were not verified. The updated build was not
  installed or launched.
- **Next action:** User may run the manual Desktop scenarios in `execution.md`
  after loading the updated build.

## 2026-12-14 — Post-install report; distribution artifact gap found

- **Status:** `completed` → `in_progress`
- **Phase / situation:** User reported that the newest commit and plugin update
  showed no visible changes. Diagnosis found the source edits are present in
  `5e496fc`, but `dist/gui-experimental.cjs` did not change in that commit.
- **Evidence:** `package.json` maps `./gui-experimental` to
  `./dist/gui-experimental.cjs`; `docs/installation.md` says Git/archive
  installs consume the committed bundle without a local build. The GUI source
  therefore had not reached the runtime artifact fetched by the user.
- **Decision / blocker:** Add bundle synchronization to Update 010's completion
  criteria. Build locally and prepare the artifact only; do not commit, install,
  publish, or reload OpenCode.
- **Verification:** Inspected `git show --stat HEAD`, package export, and
  installation instructions. Rebuild/content verification is pending.
- **Next action:** Run `npm run build:gui`, inspect the bundle diff, and rerun
  final checks.

## 2026-12-14 — GUI bundle synchronized; implementation complete

- **Status:** `in_progress` → `completed`
- **Phase / situation:** The distributable bundle has been rebuilt from the
  approved source. It is available as a local working-tree change, ready for a
  user-authorized follow-up commit.
- **Completed since prior entry:** Rebuilt tracked
  `dist/gui-experimental.cjs`; confirmed it now includes the fixed disclosure
  label, full-width picker constraints, and aligned card rules, and no longer
  contains the old picker width or 160-character prompt preview.
- **Decision / blocker:** Do not commit, push, install, or reload the host
  without explicit authorization. The source/bundle implementation is complete;
  the user's commit and plugin update/reload are external follow-up steps.
- **Verification:** `npm run build:gui` — passed, exit 0;
  `npm test` — 24 files, 223 passed, 1 skipped (224 total), exit 0;
  `npm run typecheck` — passed, exit 0; `git diff --check` — passed, exit 0.
- **Limitations:** Desktop rendering, contrast, and assistive-technology
  behavior remain unverified. The rebuilt bundle has not been committed or
  installed.
- **Next action:** Commit `dist/gui-experimental.cjs` with the existing source
  commit or in a follow-up commit, update the installed plugin by the same
  installation method, then reload or restart OpenCode.

## 2026-12-14 — Desktop picker correction

`completed` → `in_progress`. Bundle commit `5db464a` exists. The user's two
screenshots clarify the already authorized card and width work: the invocation
picker, not just the manager, must match the scheduled cards and project search.
Plan and checklist extended before edits. No install or host changes. Next:
implement 010-05 and verify the picker and distribution.

## 2026-12-14 — Picker correction verified locally

`in_progress` → `completed`. Kept the large dialog and host scrolling.
Changed the picker itself to inline search, tag buttons and flexible cards.
Six isolated Chrome cases passed, 225 tests passed (1 skipped), typecheck
and GUI build passed. Retained the tracked bundle. Next: user validation
in Desktop after updating; no installation or commit performed.
