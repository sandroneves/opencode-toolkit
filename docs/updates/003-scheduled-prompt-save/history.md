# History — 003: Scheduled Prompt Save and GitHub Reinstall

## 2026-12-12

- Opened as `in_progress`. The screenshot shows a filled create form and a generic save error; source inspection confirmed that both missing fields and IPC write failures use that message.
- GitHub `main` and the installed Toolkit point to `a23fecf`. The previous local packaging changes are uncommitted. No publication was requested.
- Reproduced the editor's destination switch in Chromium; the corrected editor kept the selected server and session and submitted the expected create and edit payloads.
- Clean GitHub install failed on the published commit with the known npm preparation error. The previous managed installation was restored and verified. The older legacy plugin directory is held outside discovery with the configuration backup in `Temp/opencode/toolkit-reinstall-33f750f8c6f34611b494798cb97aa560`.
- Situation: Editor regression verified locally. Clean install of published `a23fecf` failed; previous installation restored. Next action: repeat the clean install and verify create/edit in Desktop once the corrections reach GitHub `main`.

## 2026-12-12 — Post-update investigation

- GitHub install verified at `82baea8`; storage and idle-only fixes are local. The Desktop plugin list showed the same revision. A separate isolated `plugin add` succeeded without staging a managed cache.
- The actual storage codec rejected an undefined child session ID. An early in-memory mutation left a runnable task even though the write failed. Restore also rejected past one-time records before recovery. Local fixes cover both failure modes; no real records were read or migrated.
- An intermediate agent's shell command was rejected, not the scheduler's client call. Added pending-input checks for direct idle-only delivery without changing permissions. Next: verify saving and retention in Desktop after publication.

## 2026-12-13 — User confirmed final validation

- **Status:** `in_progress` → `completed`
- **Phase / situation:** The user confirmed that the planned validation, including the Desktop create/edit verification, has been completed successfully.
- **Completed since prior entry:** Marked `003-03` complete based on the user's confirmation. The GitHub install remains recorded at `82baea8`; prior automated test, typecheck, build, and installation evidence remains in `execution.md`.
- **Decisions / blockers:** This history records user-reported validation; no new Desktop interaction or independent runtime check was performed in this session. Any additional work is a separate update.
- **Verification:** User confirmation received on 2026-12-13. No additional tests or runtime checks were run.
- **Next action:** None; retain the completed update records.

## 2026-12-13 — Independent final validation

- **Status:** Remains `completed`.
- **Phase / situation:** Revalidated the scheduled prompt changes and the active GitHub installation.
- **Completed since prior entry:** Focused scheduled-prompt tests passed (35); full suite passed (134 across 17 files); typecheck, GUI build, and diff check passed. The active plugin and update check both report `82decf1` as current.
- **Decisions / blockers:** The Desktop create/edit check remains the user's confirmation recorded above; it was not repeated during this code validation. No data or plugin configuration was changed.
- **Verification:** Exact commands and exit statuses are recorded in `execution.md`.
- **Next action:** None.

## 2026-12-13 — Completion status corrected after source review

- **Status:** `completed` → `in_progress`.
- **Phase / situation:** The previously recorded tests and installation check passed, but a source review found unverified scheduler safety criteria; completion is therefore not supported yet.
- **Findings:** `inspectEndpointSession` consumes only the first `session.list` page even though the API response includes `cursor.next`; unknown task statuses normalize to `active` rather than being isolated; and a failed initial tick write can leave due task IDs in `inflight`. `remove`, `pause`, and `runNow` also mutate memory before persistence succeeds. The pagination and incompatible-record gaps conflict with the linked spec; the write-failure paths conflict with the plan's durable-write requirement.
- **Evidence boundary:** These findings were verified by source and SDK type inspection, not by new runtime reproductions. The existing full and focused suites passed but do not include these cases. Prior user-reported Desktop validation and install evidence remain as recorded; no Desktop interaction or source fix occurred in this review.
- **Next action:** Complete unchecked task `003-08`, rerun the checks, and only then reassess completion.

## 2026-12-13 — Local scheduler safety fixes

- **Status:** Remains `in_progress`; local task `003-08` is complete.
- **Phase / situation:** Added pagination and fail-closed validation to idle-only session inspection, isolated unknown stored statuses, rolled back due-time/inflight changes on failed initial tick writes, and made remove/pause/runNow assign state only after storage succeeds.
- **Authorization:** The user authorized the local fixes and tests. Publication, changing the installed plugin, and Desktop verification against the new revision remain separate steps and were not authorized or performed.
- **Verification:** Focused scheduled-prompt/UI tests passed (64); full suite passed (148 across 17 files); typecheck, GUI build, and `git diff --check` passed. Exact commands and exit statuses are recorded in `execution.md`. The independent reviewer's pagination finding was addressed and its follow-up found no remaining concrete issue.
- **Evidence boundary:** Regression tests use synthetic data and mocks. No live prompt was dispatched, real scheduled data written, plugin installed/reloaded, or GitHub publication performed. The last checked GitHub/active revision was `82decf1`; these fixes remain local and uncommitted. Desktop create/edit verification remains user-reported from the earlier check and was not repeated against this local build.
- **Next action:** Complete unchecked task `003-09` only after separate authorization for publication/installation and the required Desktop verification.

## 2026-12-13 — User reports final step done; install check disagrees

- **User report:** The user replied “feito” after being asked to publish/install the corrected revision and perform the Desktop save/edit check.
- **Verification:** Read-only Git check showed `HEAD` and GitHub `main` at `50d25874f191365e417d7ef1ad41cee949233862` (`fix: harden scheduled prompt persistence and idle checks`) with a clean working tree. Desktop `plugin list` still showed `opencode-toolkit 82decf1`; `plugin check 'github:sandroneves/opencode-toolkit#main'` reported `82decf1 (update available)`. `opencode plugin update --help` confirmed the command syntax; no update or plugin configuration change was performed.
- **Status / blocker:** `003-09` remains unchecked because the active Desktop installation is not on the published revision. The user's manual save/edit result was not supplied with a SHA and is not independently verifiable against `50d2587`.
- **Next action:** Update the installed plugin to `50d2587`, verify it is current, and repeat the synthetic save/edit check without dispatching a prompt or writing real scheduled data.
