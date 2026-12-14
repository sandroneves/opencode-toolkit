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

## 2026-12-14 — Header parity requested

`completed` → `in_progress`. User explicitly requested removal of the saved
prompt modal's visible title, subtitle, and close button, with its search row
matching the move-project picker and tag filters remaining below. This directly
authorizes the local change. Inspect host `UiDialogProps`/`ctx.dialogs.select`
behavior before implementation, then run the 010-06 checks.

TDD checkpoint: focused RED had 1 new assertion fail (19 pass, exit 1);
GREEN passes all 20 focused tests (exit 0). Kept the host title prop for its
documented accessible name, removed description, set `closable={false}`, and
hide only this dialog's host header. Full verification remains pending.

## 2026-12-14 — Prompt-card actions and usage timeline requested

User authorized a prompt disclosure plus explicit Use/Edit/Delete actions in
the invocation picker. User selected a bounded timeline that records successful
insertions into the draft, not message sends. Technical scope set to the latest
20 timestamps per prompt, with no session identifiers or prompt text stored.
Task 010-07 and its persistence/compatibility verification are recorded in the
plan and checklist; implementation is pending.

User then selected “Trecho + expandir (Recomendado)”: invocation cards must show
a short excerpt followed by a disclosure of the full prompt. The plan/checklist
now reflect this instead of assuming the body stays fully hidden while
collapsed. Implementation and final verification remain in progress.

## 2026-12-14 — Picker actions, use history, and final verification complete

- **Status:** `in_progress` → `completed`
- **Phase / situation:** The saved-prompt picker now shows a 160-character
  excerpt, a full-prompt disclosure, explicit Use/Edit/Delete buttons, and a
  localized newest-first use timeline. Empty histories show a localized status.
- **Completed since prior entry:** Added timestamp-only usage persistence
  (maximum 20 events, no session/content fields), recording only after a
  successful draft insertion. Legacy Markdown prompt files remain readable and
  edits preserve the history. Rebuilt `dist/gui-experimental.cjs`.
- **Verification:** Focused UI/registration/i18n — 3 files, 51 tests passed,
  exit 0; focused storage/core — 2 files, 30 passed, 1 skipped, exit 0; full
  `npm test` — 24 files, 235 passed, 1 skipped, exit 0; `npm run typecheck`,
  `npm run build:gui`, bundle content checks, and `git diff --check` — passed,
  exit 0.
- **Limitations / boundary:** Desktop rendering, contrast, and assistive
  technology remain unverified. No commit, plugin install/update, or host
  operation was performed.
- **Next action:** User may run the manual Desktop scenarios in `execution.md`
  after separately updating/reloading the plugin.

## 2026-12-14 — Immediate picker dismissal reported

- **Status:** `completed` → `in_progress`
- **User report:** The modal opened from the Actions button or by typing
  `/prompt` and pressing Enter closes immediately, before it can be read.
- **Investigation:** `PromptPicker` checked its captured session origin in a
  `createEffect` on initial mount and immediately dismissed on any mismatch.
  The installed host contract documents `Sessions.current()` as reactive and
  sometimes undefined during initial screen rendering, and `Dialogs.open()`
  as transition-deferred. This is the leading cause, not a Desktop-reproduced
  finding.
- **Next action:** Add a settle-once route monitor, verify with tests and a
  rebuilt GUI artifact, then request a Desktop retry. No installation or host
  operation was performed.

## 2026-12-14 — Initial route settling fix verified locally

- **Status:** `in_progress` → `completed`
- **Implementation:** Added a one-time route baseline on the animation frame
  after the picker/form's first reactive render, then kept exact
  session-and-visit cancellation for subsequent route changes. A queued initial
  check is inert after owner cleanup.
- **TDD evidence:** RED had 2 new tests fail because the route monitor was
  absent (7 existing tests passed, exit 1). GREEN focused verification passed
  3 files / 42 tests, exit 0.
- **Final verification:** Full suite passed 24 files / 238 tests with 1 skipped;
  typecheck, GUI build, bundle content check, and `git diff --check` passed,
  exit 0.
- **Limitation:** Desktop retry is still required to confirm the user-reported
  symptom is resolved. No plugin install, host operation, or commit was made.
- **Next action:** User updates/reloads the plugin and retries both Actions and
  `/prompt`; report whether the modal remains open.

## 2026-12-14 — Corrective scope resumed in 010

- **Status:** `completed` → `pending`.
- **User evidence:** Immediate dismissal persists through Actions and `/prompt`; Desktop reports `Cannot read properties of undefined (reading 'length')` and `get when`. The earlier automated pass is not Desktop confirmation.
- **Decision and authorization:** Owner approved the plan direction, directed all corrective work to stay under 010, and authorized implementation after consolidation and the repository gate. The separate planning draft and its registry entry were deleted at the owner's request.
- **Read-only evidence:** Baseline was clean at `4a2d4d2`; local bundle matches HEAD blob `8bf5ba5074278cde467cf65dc97f8e5bbd3259cb`. Tagged host source confirms render-exception dismissal separately from the existing route guard. The parser and codec make legacy Markdown alone insufficient to explain an undefined history array. Neither cause is confirmed in the user's Desktop.
- **Next action:** Obtain captures and sanitized stack/build evidence, then finish the technical plan and checklist. No corrective code, build, installation or user-data operation was performed.

## 2026-12-14 — Captures received and stack mapped to the prior artifact

- **Status:** `pending` while preliminary checks are reconciled.
- **Evidence:** Read all five captures and the transcribed stack. Using the `new Function` two-line offset, `:15:27746` and `:15:27801` align with the zero-history `Show` call and `q.useHistory.length===0` in `git show 5cdb4d9:dist/gui-experimental.cjs`, not the same coordinates in HEAD `4a2d4d2`. The older candidate lacks 010-08's route monitor. This is not proof of the exact loaded hash or the route behavior after installing 010-08.
- **Authorization:** Owner authorized isolated reproduction with synthetic data and targeted read-only installation/runtime provenance checks; implementation remains authorized after the gate. No permission for updates to the installed plugin, global configuration, real prompts, publication, commit or push.
- **Next action:** Reconcile read-only provenance and synthetic reproduction, then proceed through the technical plan and checklist without requesting generic approval again.

## 2026-12-14 — Gate satisfied; authorized execution started

- **Status:** `pending` → `in_progress`.
- **Preliminary results:** Read-only inspection reports Desktop 2.5.1; configured GitHub main, public main and latest local package cache resolve the expected origin and `4a2d4d2` bundle. Live metadata endpoints denied unauthenticated access; cached bytes do not establish what the renderer loaded. Synthetic compiled render reproduced the history getter error when a missing field bypassed the codec; running the same record through the current decoder showed Retry instead. The reported stack matches the historical pre-010-08 positions, not the current reproduction coordinates.
- **Gate:** References and conceptual scope complete; technical work and verification mapped in the corrective annex and execution checklist; user authorized implementation on consolidation and explicitly reconfirmed after preliminary checks. Residual artifact-at-time-of-error and runtime trace uncertainty is recorded as a verification limitation, not an assumption or permission to operate the live host.
- **Next action:** Execute bounded code and test changes, reconcile writers, rebuild locally, and check the final artifact and rendered behavior without installation.

## 2026-12-14 — Local implementation and rendered mock verification

- **Status:** `in_progress`; installed Desktop confirmation not performed.
- **Delivered locally:** Validated renderer data boundary, reactive route cancellation without timing assumptions, canonical shared scheduled/reusable prompt styles, one reusable card/editor/controller across surfaces, revised project governance and refreshed artifact.
- **Evidence:** 267 tests passed, 1 skipped; typecheck passed; two identical GUI builds; seven compiled synthetic scenarios passed. Chromium mock screenshots and interactions checked the wide/narrow prompt layout, action order, localized disclosure, combined filtering and empty history. See the execution record for exact evidence and limits.
- **Next action:** Validate the identified artifact in Desktop when the owner separately authorizes rollout or updates locally. Keep the update open until host-dependent cases are accounted for.

## Search focus parity follow-up

- **User evidence:** The saved-prompt search showed a blue rectangle on opening, unlike the native Move Project search.
- **Cause and fix:** The custom input auto-focused as intended, but its own `:focus-visible` drew a 2 px box. The pinned host's command-palette `SearchList` keeps autofocus and suppresses its input frame in standard colors. The saved-prompt search now signals focus on the row divider instead; forced-colors mode and subsequent controls keep explicit outlines.
- **Verification:** `npm test -- tests/reusable-prompts-ui.test.ts` — RED exit 1 (new focus regression); `npm test -- tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts` — 35 passed, exit 0. `npm run build:gui` and `git -c core.safecrlf=false diff --check` — exit 0. In the synthetic Chromium preview, search opened focused with no outline, typing reduced five cards to one, and Tab moved to a visibly outlined control. Installed Desktop and rendered forced-colors behavior were not verified. No install or commit.

## Card actions follow-up

- Owner changed the Settings decision: do not offer Use there, even if a composer is available. This supersedes the earlier Settings Use criteria (CT-25/26); the side panel and picker keep the existing availability checks.
- Scheduled cards explicitly requested the native small size, whereas reusable cards inherited the default. Both now use `promptCardActionSize`; Edit and Delete share neutral and danger variants respectively, and Use retains its primary variant where supported.
- Focused RED: `npm test -- tests/reusable-prompts-registration.test.ts tests/reusable-prompts-ui.test.ts --reporter=dot` — 2 failed, 33 passed (exit 1). GREEN: `npm test -- tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts tests/scheduled-prompts-ui.test.ts` — 53 passed (exit 0). `npm run typecheck` and `npm run build:gui` passed (exit 0); Desktop rendering remains unverified.

## Search header geometry follow-up

- Compared the saved-prompt header with the tagged v2.5.1 `PluginSelectDialog` and compact command-palette CSS. The native header uses a 28 px field, 12 px leading inset, 6 px icon gap and a full-width, half-scale divider using the base border token. The Toolkit header now matches those rules, without changing the cards, filters or dialog code. The divider no longer changes color when the field takes focus.
- Focused RED: `npm test -- tests/reusable-prompts-ui.test.ts --reporter=dot` — 2 failed, 22 passed (exit 1). GREEN: `npm test -- tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts` — 36 passed (exit 0). `npm run build:gui` and `git -c core.safecrlf=false diff --check` passed. The temporary preview launcher could not resolve `vite`; no rendered comparison or Desktop installation was performed for this follow-up.

## Native side-panel launcher follow-up

- With owner approval, register only Scheduled Prompts and Reusable Prompts as ordinary `session.panel` menu items. The pinned OpenCode API shares these entries between the native empty side-region launcher and `+`; existing panels open for the current session and are omitted from the empty launcher when already open. Move Project, Settings and the `/prompt` picker are unchanged.
- RED: `npm test -- tests/prompt-panel-launcher.test.ts` — missing implementation, exit 1. GREEN: `npm test -- tests/prompt-panel-launcher.test.ts tests/reusable-prompts-registration.test.ts tests/scheduled-prompts-ui.test.ts` — 33 passed, exit 0. `npm run typecheck`, `npm run build:gui`, and `git -c core.safecrlf=false diff --check` passed. Desktop verification with the rebuilt artifact is pending; no installation or commit.

## Prompt panel keyboard shortcuts

- Owner approved `Ctrl+Alt+A` for Scheduled Prompts and `Ctrl+Alt+U` for Reusable Prompts. Both menu entries reference the published command IDs so the host renders the current shortcut. `/prompt` still opens the picker; the new reusable-panel command is separate.
- No conflict found in Toolkit bindings or the inspected v2.5.1 host command sources. Settings, other plugins and OS-level bindings were not inspected.
- RED: `npm test -- tests/prompt-panel-launcher.test.ts --reporter=dot` — 2 failed, 2 passed (exit 1). GREEN: `npm test -- tests/prompt-panel-launcher.test.ts tests/reusable-prompts-registration.test.ts tests/scheduled-prompts-ui.test.ts` — 34 passed (exit 0). Typecheck, GUI build and `git -c core.safecrlf=false diff --check` passed (exit 0). Actual key handling and displayed hints still need Desktop validation; no installation or commit.

## 2026-12-14 — Remove prompt management from Settings approved

- User agreed to remove only the Scheduled Prompts and Reusable Prompts pages
  from Settings and accepted that management will require an open conversation.
  Keep the side panels, `+` launchers, keyboard shortcuts, scheduled session
  action, and `/prompt` picker.
- Added Task `010-15` to the plan and checklist. Renamed the dedicated session
  to `Atualização 010 - Painéis de Prompts - Em andamento`; the session tool
  returned that exact title.
- TDD RED: `npm test -- tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts --reporter=dot`
  — 4 failed, 26 passed (exit 1), confirming both Settings registrations and
  settings-specific manager modes were still present.
- TDD GREEN: same command — 2 files and 30 tests passed (exit 0) after removing
  the two Settings contributions and unused rendering branches.
- Final verification: `npm test` — 26 files passed, 273 passed and 1 skipped
  (274 total), exit 0; `npm run typecheck` and `npm run build:gui` passed,
  exit 0. The bundle check found all three Settings markers absent and retained
  both panel launchers, both shortcuts, and `/prompt`; SHA-256
  `04B695ECC07DF2ED7470696CFBBFB5D512D6998134A0ADEB54616BE35D203F8A`.
  `git -c core.safecrlf=false diff --check` passed, exit 0.
- Desktop validation remains pending. No install, host reload, or commit.

## 2026-12-14 — Prompt launcher counts approved

- User confirmed that each right-side panel launcher should show only a short
  prompt count beside its title, using the native Revision row's muted
  secondary-description style. Count saved reusable prompts and scheduled
  prompt records separately; localize singular/plural wording and show zero for
  an empty collection.
- Added Task `010-16` to the plan/checklist. Preserve both existing launchers,
  keyboard shortcuts, scheduled session action, `/prompt`, and the Settings
  removal.
- An orchestrator review ran `npm test -- tests/prompt-panel-launcher.test.ts
  --reporter=dot` and found the new dynamic-description regression test failing
  (1 failed, 4 passed, exit 1): object spreading had snapshotted the getter, and
  the registry contribution did not yet prove reactive updates. Corrective work
  is in progress; do not treat the earlier focused-test report as final evidence.
- Implementation and verification are pending. Desktop installation/reload
  remains outside scope.

## 2026-12-14 — Prompt launcher counts implemented and verified locally

- Added localized count-only descriptions to both native side-panel launcher
  rows. Counts use the full reusable library or scheduled-task list, update
  through the existing change/refresh flows, remain hidden during reload or
  failed lookup, and cannot be overwritten by stale async results.
- The first dynamic-description regression check failed (1 failed, 4 passed,
  exit 1) because object spread snapshotted the getter and a fixed menu-item
  contribution did not establish host reactivity. Replaced it with a
  signal-backed count and the host's function-form reactive contribution.
- Focused verification: `npm test -- tests/prompt-count.test.ts
  tests/prompt-panel-launcher.test.ts tests/i18n.test.ts
  tests/scheduled-prompts-ui.test.ts
  tests/reusable-prompts-registration.test.ts --reporter=dot` — 5 files,
  62 tests passed, exit 0. Full `npm test` — 27 files, 281 passed and 1 skipped
  (282 total), exit 0. `npm run typecheck`, `npm run build:gui`, bundle
  inspection and `git -c core.safecrlf=false diff --check` all passed, exit 0.
- Rebuilt artifact SHA-256:
  `A469FFB17BF150D1847478464D5B7249E9BF94CDA7A77EDE93606EF9CC58BFB6`.
  OpenCode Desktop validation remains pending; no install, host reload, or
  commit was performed.
- Next action: validate the rebuilt artifact and remaining host cases in
  Desktop after a user-managed update.

## 2026-12-14 — Update 010 completed

- **Status:** `in_progress` → `completed`.
- **Phase / situation:** The owner reported that Update 010 was completely
  validated and authorized marking it complete. The report covers the remaining
  Desktop/manual cases, including CT-01–CT-36, as user-reported; case-level
  results were not supplied here and were not independently observed by the
  agent.
- **Evidence:** Local automated and artifact evidence remains recorded in
  `execution.md`. No install, host reload, commit, or push was performed by the
  agent.
- **Session title:** Renamed to `Atualização 010 - Painéis de Prompts -
  Concluída`; the session operation returned that exact title.
- **Next action:** None within Update 010. The plan, execution record, history,
  and registry now reflect completion.
