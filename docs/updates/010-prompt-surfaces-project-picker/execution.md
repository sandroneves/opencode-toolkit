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
- `npm run build:gui` — passed, exit 0; generated tracked bundle was restored.
- `git diff --check` — passed after final documentation edits, exit 0.
- Desktop interaction/rendering, contrast, and assistive-technology scenarios
  remain pending user validation; no install or host operation was performed.

## Final checkpoint

- [x] All implementation and automated acceptance criteria have evidence;
  manual Desktop cases remain a clearly recorded user handoff.
- [x] Registry, plan, execution, and history are synchronized.
- [x] Remaining risks and the no-install/no-deploy boundary are documented.

**Completion evidence:**

- `npm test` — passed; 24 files, 223 passed, 1 skipped (224 total), exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- `npm run build:gui` — passed; Vite built `dist/gui-experimental.cjs`,
  exit 0. The generated tracked bundle was restored; no build artifact remains
  in the working diff.
- `git diff --check` — passed, exit 0.
- Read-only final source review — no actionable findings.
- Manual Desktop cases are pending; the agent did not install or launch the
  updated plugin and makes no rendered/contrast/AT claim.
