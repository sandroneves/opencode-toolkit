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
