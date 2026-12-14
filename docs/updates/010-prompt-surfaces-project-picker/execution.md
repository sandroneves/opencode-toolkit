# Execution Checklist — 010: Prompt Surfaces and Project Picker Polish

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Implementation is explicitly authorized after the conceptual and technical
plan/checklist gate. Use tests-first changes and preserve the existing host
dialog/panel interaction patterns.

## Phase 1: Prompt surfaces

### Task 010-01: Polish picker width, prompt disclosures, and cards

**Description:** Let the reusable-prompt picker use its host dialog width,
standardize the base appearance of saved/scheduled prompt cards, and hide the
scheduled prompt body preview until the disclosure is expanded.

**Dependencies:** None

**Files or interfaces:** `src/reusable-prompts/ui/invocation.css`,
`src/reusable-prompts/ui/reusable-prompts.css`,
`src/scheduled-prompts/ui/scheduled-prompts.css`,
`src/scheduled-prompts/ui/panel.tsx`, `src/i18n.ts`,
`tests/reusable-prompts-ui.test.ts`, `tests/scheduled-prompts-ui.test.ts`,
`tests/i18n.test.ts`.

**Acceptance criteria:**

- [x] Picker content fills the host Dialog's available width and remains
  bounded by the dialog/viewport; the hard-coded 440px inner cap is removed.
- [x] Reusable cards continue to show title/tags/actions without a body preview.
- [x] Scheduled `<details>` uses a fixed localized summary label in all
  supported locales; the first 160 body characters are not shown while
  collapsed, and the full prompt remains available on expansion.
- [x] Reusable and scheduled cards share base border, surface, 8px radius,
  12px spacing, and action rhythm; reusable's decorative accent rail is
  removed. Feature-specific metadata, statuses, labels, and actions remain.
- [x] Dialog vs panel architecture is unchanged: prompt picker remains a dialog
  and scheduled management remains a side panel.

**Verification:**

- [x] Automated: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts`
- [x] Source review: inspect host-width CSS constraints and both card rules;
  verify disclosure summary no longer interpolates prompt content.

**User validation cases (manual):**

- [ ] Setup: Load the updated Toolkit build in OpenCode Desktop. Open the saved
  prompt picker and a chat with scheduled prompts. Steps: inspect the picker
  width; compare saved and scheduled card surface/spacing; check a scheduled
  card before and after expanding its prompt disclosure. Expected: picker uses
  available dialog width without overflow; card grammar is consistent while
  metadata differs appropriately; collapsed cards show only the localized
  disclosure label and expanded cards show the full prompt.

**Results / evidence:**

- RED: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — failed on the new width/card/disclosure assertions before implementation; exit 1.
- GREEN: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 3 files, 52 tests passed, exit 0.
- Source review confirms saved prompt cards remain title/tag/action only; scheduled prompt full text remains in `<pre>` and is hidden until disclosure; Dialog/side-panel behavior is unchanged.

## Phase 2: Project option labels

### Task 010-02: Use readable project names in move choices

**Description:** Prevent the move-project picker from showing the full path as
both option title and description. Use a meaningful host project name or
cross-platform final-directory-name fallback for the title; retain canonical
path as description and selected destination.

**Dependencies:** None

**Files or interfaces:** `src/project-menu-targets.ts`,
`tests/project-menu-targets.test.ts`; callers in `src/gui.tsx` are inspected,
not expected to change.

**Acceptance criteria:**

- [x] A non-empty display name that is not itself a path remains the option
  title.
- [x] Missing, blank, or path-like names fall back to the final directory
  segment on Windows and POSIX paths.
- [x] Canonical path remains both the displayed description and selected
  destination value; current-project filtering is unchanged.
- [x] Both command and location-menu move flows continue using the same target
  labels and destination values.

**Verification:**

- [x] Automated: `npm test -- tests/project-menu-targets.test.ts`
- [x] Source review: confirm `src/gui.tsx` still supplies label, description,
  and value from the mapped target fields.

**User validation cases (manual):**

- [ ] Setup: Load the updated Toolkit build and open Move session to project.
  Steps: inspect projects with explicit names and projects whose names are
  paths/missing. Expected: human-readable project/folder name is on the left,
  full canonical path is on the right, and selecting it moves to that path.

**Results / evidence:**

- RED: `npm test -- tests/project-menu-targets.test.ts` — 2 failed, 1 passed,
  exit 1, confirming missing/path-like-name labels used full paths.
- GREEN: `npm test -- tests/project-menu-targets.test.ts` — 3 passed, exit 0.
- Source review confirmed `src/gui.tsx` continues to use `target.label` for the
  option title and `target.directory` for both description and selected value.

## Phase 3: Verification and handoff

### Task 010-03: Verify the settled update and document limitations

**Description:** Run focused and full automated checks after all writers finish,
review the final diff, and record Desktop validation as user-reported or
pending without implying installation or runtime verification.

**Dependencies:** `010-01`, `010-02`

**Files or interfaces:** All changed source/tests and update 010 records.

**Acceptance criteria:**

- [x] Focused tests, full tests, typecheck, GUI build, and whitespace check pass
  with exact commands and exit statuses recorded.
- [x] Final source/test changes match the approved scope; prior committed
  changes remain untouched.
- [x] Desktop results are attributed accurately; no unrun render, contrast, or
  assistive-technology checks are claimed.

**Verification:**

- [x] Automated focused checks as above.
- [x] Automated: `npm test`
- [x] Automated: `npm run typecheck`
- [x] Automated: `npm run build:gui`
- [x] Automated: `git diff --check`
- [ ] Manual: Desktop prompt surfaces and project picker cases above.

**User validation cases (manual):**

- [ ] The manual cases listed under Tasks `010-01` and `010-02`.

**Results / evidence:**

- Focused: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 3 files, 52 tests passed, exit 0.
- Focused: `npm test -- tests/project-menu-targets.test.ts` — 3 tests passed, exit 0.
- Full: `npm test` — 24 files, 223 passed, 1 skipped (224 total), exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0. At this initial phase the generated
  bundle was restored; Task `010-04` later rebuilt and retained the corrected
  artifact in the working tree.
- `git diff --check` — passed after final documentation edits, exit 0.
- Desktop interaction/rendering, contrast, and assistive-technology scenarios
  remain pending user validation; no install or host operation was performed.

## Phase 4: Distribution bundle correction

### Task 010-04: Include the current source behavior in the GUI bundle

**Description:** Rebuild the tracked GUI export after discovering that the
latest source commit left `dist/gui-experimental.cjs` unchanged. Verify that
the generated artifact changes and includes the updated prompt/project
behavior that OpenCode loads.

**Dependencies:** `010-01`, `010-02`

**Files or interfaces:** `package.json` GUI export
(`./gui-experimental` → `./dist/gui-experimental.cjs`) and
`dist/gui-experimental.cjs`.

**Acceptance criteria:**

- [x] Rebuilding creates a diff in the tracked GUI bundle for the approved
  source changes.
- [x] The bundle contains the current fixed scheduled-prompt disclosure text
  and updated picker/card behavior.
- [x] The user-facing package artifact can be included in a follow-up commit;
  no commit, publish, install, or host reload is performed by the agent.

**Verification:**

- [x] Automated: `npm run build:gui`
- [x] Inspect `git diff -- dist/gui-experimental.cjs` and verify changed bundle
  contains updated strings/styles from current source.
- [x] Re-run `npm test`, `npm run typecheck`, and `git diff --check` after the
  artifact and update records are settled.

**Results / evidence:**

- Diagnosis: `package.json` exports `./gui-experimental` from
  `./dist/gui-experimental.cjs`; latest commit `5e496fc` changed source and
  tests but did not change the tracked bundle. Installation docs say Git-based
  updates use the committed bundle and do not build locally.
- `npm run build:gui` — passed, exit 0; generated a tracked bundle diff
  (`4 insertions, 4 deletions`, minified output).
- Bundle comparison against `HEAD` confirmed:
  - `Show prompt`: absent in committed bundle, present in rebuilt bundle.
  - `.reusable-prompt-picker{width:100%;max-width:100%}`: absent in committed
    bundle, present in rebuilt bundle.
  - Reusable and scheduled card base rules with `gap:12px`: absent in committed
    bundle, present in rebuilt bundle.
  - Old picker width `width:min(440px,calc(100vw - 32px))` and scheduled
    preview `slice(0,160)`: present in committed bundle, absent in rebuilt
    bundle.
- `npm test` — 24 files passed; 223 passed, 1 skipped (224 total), exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- `git diff --check` — passed, exit 0 (including final record edits).
- The current GUI bundle is prepared in the working tree. A follow-up commit
  and plugin update/reload are still required; neither was performed here.

## Task 010-05: Correct the invocation dialog

Depends on 010-04. Verify the actual picker with focused UI regressions, a
layout check where available, full tests, typecheck, GUI build and diff review.

- [x] Full-width search with magnifier and localized placeholder; readable tag filter.
- [x] Left-aligned scheduled-style cards with wrapping tags, no excerpt, native button semantics.
- [x] One result fits without clipping; long lists scroll without hiding search.
- [x] Rebuild and retain the exported GUI; distinguish isolated checks from Desktop.

2026-12-14 evidence:

- `npm test -- tests/reusable-prompts-ui.test.ts`: RED 4 failed (exit 1); GREEN 19 passed (exit 0).
- `node check010.mjs` (temporary Vite/Chrome harness, removed after use): exit 0.
  Actual Solid picker and CSS, simulated host controls and 400px-high scrolling
  container. At 640/448/300px with one result, input widths were 608/416/268px,
  no scroll; with 40 results, one scroll container and sticky search. All six
  cases passed clipping, text/tag filtering, and click selection checks.
- `npm test`: 225 passed, 1 skipped, exit 0. `npm run typecheck` and
  `npm run build:gui`: exit 0 each. Export contains sticky search, magnifier,
  pressed tag controls and flex cards. `git diff --check`: exit 0.
- Desktop handoff: check one and many results, keyboard activation, wrapped tags
  and sticky search with real host styling. No installation or Desktop test.

## Final checkpoint

- [x] All implementation and automated acceptance criteria have evidence;
  manual Desktop cases remain a clearly recorded user handoff.
- [x] Registry, plan, execution, and history are synchronized.
- [x] Remaining risks and the no-install/no-deploy boundary are documented.

**Initial completion evidence (superseded by 010-04 and 010-05 above):**

- `npm test` — passed; 24 files, 223 passed, 1 skipped (224 total), exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- `npm run build:gui` — passed; Vite built `dist/gui-experimental.cjs`,
  exit 0. At that checkpoint, the generated tracked bundle was restored. The
  follow-up diagnosis and retained bundle correction are recorded in Task
  `010-04`.
- `git diff --check` — passed, exit 0.
- Read-only final source review — no actionable findings.
- Manual Desktop cases are pending; the agent did not install or launch the
  updated plugin and makes no rendered/contrast/AT claim.

## Task 010-06: Match the project picker dialog header

**Description:** Remove the visible saved-prompt dialog heading, subtitle, and
close button. Match the top search row to `ctx.dialogs.select` while keeping the
existing tag-filter buttons directly below the search.

**Dependencies:** `010-05`

**Files or interfaces:** `src/reusable-prompts/ui/register.tsx`,
`src/reusable-prompts/ui/invocation.tsx`,
`src/reusable-prompts/ui/invocation.css`,
`tests/reusable-prompts-ui.test.ts`, and the host `UiDialogProps` contract.

**Acceptance criteria:**

- [x] No visible “Escolher um prompt” heading, description, or close X.
- [x] Search stays at the top with the existing localized placeholder and
  accessible label; left magnifier and input resemble the project picker.
- [x] Tag filters remain directly under search.
- [x] The dialog remains accessibly named and dismissible by Escape/outside
  behavior; selection, keyboard operation, filtering, localization, and
  scrolling remain intact.

**Verification:**

- [x] Focused UI regression: `npm test -- tests/reusable-prompts-ui.test.ts`
- [x] Full suite, `npm run typecheck`, `npm run build:gui`, and
  `git diff --check` after the final UI and record updates.
- [x] Preserve an explicit limitation: host-rendered Desktop appearance remains
  unverified; do not imply the plugin was installed.

**Results / evidence:**

- RED: `npm test -- tests/reusable-prompts-ui.test.ts` — 1 header assertion
  failed, 19 passed, exit 1; confirms the dialog still displayed the title,
  subtitle, and close control.
- GREEN: Same command — 20 passed, exit 0.
- Implementation retains the localized `title` prop (host API documents it as
  the accessible dialog name), omits the visible description, disables only
  the close button, and hides the host header for this dialog. Escape/outside
  dismissal remains the host behavior.
- The search row uses the host `SearchList`/`TextInput` component data-slot
  contract and the existing host theme styles; tag controls remain immediately
  beneath it. The native title remains available to name the dialog.
- Final verification is recorded under Task `010-07` below.

## Task 010-07: Add picker details, actions, and usage timeline

**Description:** On each saved-prompt card in the invocation dialog, show a
short excerpt, disclose the full prompt and bounded usage timeline, and provide
explicit Use, Edit, and Delete buttons. Use must be first; clicking the card
background must not invoke. Persist only the latest 20 timestamps for successful
insertions into the draft.

**Dependencies:** `010-05`, `010-06`

**Files or interfaces:** Picker UI, shared `PromptEditor`, translation catalog
and tests; `src/reusable-prompts/{types,core,store,contract,main}.ts` for usage
metadata and recording; `src/reusable-prompts/ui/register.tsx` for insertion
success and delete confirmation.

**Acceptance criteria:**

- [x] Each card shows a compact prompt excerpt (up to 160 characters), followed
  by a localized “Show full prompt” disclosure that reveals the complete body.
- [x] Use, Edit, Delete actions appear on the card in that order; the card is
  not itself an action.
- [x] Use follows the existing prompt insertion/variable flow; Edit opens the
  existing editor; Delete retains confirmation and refreshes the list.
- [x] Filtering, keyboard activation, and route-change dismissal still work.
- [x] A localized usage-history disclosure lists the latest 20 timestamps,
  newest first; cards with no usage show a localized empty state. Legacy prompts
  without history remain readable and edits preserve history.
- [x] Only successful Use insertions are recorded; failed insertions do not
  create events. History contains no session IDs or prompt content.

**Verification:**

- [x] Focused UI, storage, core, and registration tests (RED/GREEN recorded).
- [x] Full suite, typecheck, GUI build, bundle inspection, and
  `git diff --check`.

**User validation cases (manual):**

- [ ] Setup: Load the rebuilt Toolkit GUI in OpenCode Desktop with a saved
  prompt. Steps: expand the prompt disclosure, expand use history, edit it,
  cancel, delete another prompt after confirmation, and use a prompt with and
  without variables. Expected: only Use inserts; edit/delete use existing flows;
  successful insertions add a timestamp; failed insertions do not; no content
  or session identifier is displayed in the history.

**Results / evidence:**

- User selected a timeline (2026-12-14): record successful draft insertions,
  not message sends; retain timestamps only and cap each prompt at 20 entries.
- Storage/core TDD: `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts` — RED had 5 failures (exit 1); GREEN passed 2 files, 30 tests passed, 1 skipped (exit 0). Added legacy-file compatibility, timestamp validation/cap, history preservation on edit, and content-revision independence coverage.
- UI/registration/i18n TDD: `npm test -- tests/reusable-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts tests/i18n.test.ts` — RED had 5 failures and 45 passed (exit 1); final GREEN passed 3 files and 51 tests (exit 0). The UI tests cover the bounded visible excerpt, full-body disclosure, empty-history status, action order, host confirmation, insertion tracking boundary, and all locales.
- Excerpt regression RED: `npm test -- tests/reusable-prompts-ui.test.ts` — 1 failed, 19 passed (exit 1), because no visible excerpt existed. Follow-up runs exposed a too-short nested-list test slice and the missing 12px article gap; corrected the test boundary and card spacing before final GREEN.
- Final full suite: `npm test` — 24 files passed; 235 passed, 1 skipped (236 total), exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- `npm run build:gui` — passed; rebuilt `dist/gui-experimental.cjs`, exit 0.
- Bundle content check: `node -e "const fs=require('node:fs'),b=fs.readFileSync('dist/gui-experimental.cjs','utf8');const checks=[['full prompt disclosure','Show full prompt'],['Portuguese prompt disclosure','Exibir prompt completo'],['empty use history','Not used yet'],['Portuguese empty state','Ainda n'+String.fromCharCode(0xe3)+'o usado'],['usage metadata','use-history'],['usage failure notice','Prompt inserted, but its use could not be recorded.']];let failed=false;for(const [label,needle] of checks){const ok=b.includes(needle);console.log((ok?'FOUND: ':'MISSING: ')+label);failed ||= !ok;}if(failed)process.exitCode=1"` — all six required content checks found, exit 0.
- `git diff --check` — passed, exit 0.
- Source review found the requested disclosure/action hierarchy, localized newest-first timestamps, no-use empty state, success-only history writes, no session/content fields, and no additional dependencies. Search/header/tag ordering and dialog accessible title remain.
- Desktop render, contrast, and assistive-technology verification remain pending user validation. No install, host operation, or commit was performed.

## Task 010-08: Prevent initial route settling from dismissing the dialog

**Description:** The user reports that the saved-prompt picker closes
immediately when opened from the Actions button or by entering `/prompt`.
Defer the initial route comparison until the dialog's first render has settled;
continue dismissing on a subsequent route change.

**Dependencies:** `010-06`, `010-07`

**Acceptance criteria:**

- [x] A transient unavailable or mismatched initial route does not immediately
  dismiss the dialog before the initial route snapshot settles.
- [x] Once settled, a route that differs from the captured origin still
  triggers the route-change notification and dismisses exactly once.
- [x] Both the prompt picker and variable form use the guarded lifecycle.
- [x] A route that becomes unavailable after initialization still dismisses.

**Verification:**

- [x] Focused route-monitor and registration tests, with RED/GREEN evidence.
- [x] Full test suite, typecheck, GUI build, and `git diff --check`.

**Results / evidence:**

- Host contract `node_modules/@opencode/plugin/dist/gui/host-apis.d.ts`
  documents `Sessions.current()` as reactive and potentially undefined during
  the screen's first render; `Dialogs.open()` defers opening to a transition.
  This supports (but does not prove) a transient initial route mismatch as the
  Desktop cause. The UI has not been independently reproduced in Desktop.
- The previous route effect closed on any initial mismatch, including an
  unavailable snapshot. The fix establishes a baseline on the next animation
  frame and only then watches subsequent route changes. Both the picker and
  variable form use the same monitor, and cleanup prevents a queued check from
  acting after close.
- TDD RED: `npm test -- tests/reusable-prompts-invocation.test.ts` — 2 new
  route-monitor tests failed (7 passed, exit 1) because the monitor was not yet
  implemented.
- Focused GREEN: `npm test -- tests/reusable-prompts-invocation.test.ts tests/reusable-prompts-registration.test.ts tests/reusable-prompts-ui.test.ts` — 3 files and 42 tests passed, exit 0.
- Full suite: `npm test` — 24 files passed; 238 passed, 1 skipped (239 total),
  exit 0.
- `npm run typecheck` — `tsc --noEmit` passed, exit 0.
- `npm run build:gui` — passed and rebuilt `dist/gui-experimental.cjs`, exit 0.
- Bundle check — `settleInitial`, `routeChanged`, and `requestAnimationFrame` were all
  found in the built bundle, exit 0. (Locals are minified.)
- `git diff --check` — passed after the final documentation edits, exit 0.
- Desktop runtime retry remains pending. The leading cause is not confirmed
  without a Desktop repro; no install or host operation was performed.
