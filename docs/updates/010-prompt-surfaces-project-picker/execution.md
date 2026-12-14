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

- [x] User-reported complete: Setup: Load the updated Toolkit build in OpenCode Desktop. Open the saved
  prompt picker and a chat with scheduled prompts. Steps: inspect the picker
  width; compare saved and scheduled card surface/spacing; check a scheduled
  card before and after expanding its prompt disclosure. Expected: picker uses
  available dialog width without overflow; card grammar is consistent while
  metadata differs appropriately; collapsed cards show only the localized
  disclosure label and expanded cards show the full prompt. The owner reports
  Update 010 validation complete; no case-level result was included here.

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

- [x] User-reported complete: Setup: Load the updated Toolkit build and open Move session to project.
  Steps: inspect projects with explicit names and projects whose names are
  paths/missing. Expected: human-readable project/folder name is on the left,
  full canonical path is on the right, and selecting it moves to that path. The
  owner reports Update 010 validation complete; no case-level result was
  included here.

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
- [x] Manual: Desktop prompt surfaces and project picker cases above
  (user-reported complete; not independently observed by the agent).

**User validation cases (manual):**

- [x] The manual cases listed under Tasks `010-01` and `010-02` (user-reported
  complete).

**Results / evidence:**

- Focused: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts` — 3 files, 52 tests passed, exit 0.
- Focused: `npm test -- tests/project-menu-targets.test.ts` — 3 tests passed, exit 0.
- Full: `npm test` — 24 files, 223 passed, 1 skipped (224 total), exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0. At this initial phase the generated
  bundle was restored; Task `010-04` later rebuilt and retained the corrected
  artifact in the working tree.
- `git diff --check` — passed after final documentation edits, exit 0.
- At this phase checkpoint, Desktop interaction/rendering, contrast, and
  assistive-technology scenarios were pending. The owner's final validation
  report is recorded below. No install or host operation was performed by the
  agent.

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
- At this checkpoint, the current GUI bundle was prepared in the working tree;
  a follow-up commit and plugin update/reload were outside agent actions. The
  owner's final Desktop validation report is recorded below.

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
- [x] Attribute Desktop validation accurately; do not represent user-reported
  results as agent-observed.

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

- [x] User-reported complete: Setup: Load the rebuilt Toolkit GUI in OpenCode Desktop with a saved
  prompt. Steps: expand the prompt disclosure, expand use history, edit it,
  cancel, delete another prompt after confirmation, and use a prompt with and
  without variables. Expected: only Use inserts; edit/delete use existing flows;
  successful insertions add a timestamp; failed insertions do not; no content
  or session identifier is displayed in the history. The owner reports Update
  010 validation complete; no case-level result was included here.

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
- At this task checkpoint, Desktop render, contrast, and assistive-technology
  verification were pending user validation. The owner's final validation
  report is recorded below. No install, host operation, or commit was performed
  by the agent.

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
- At this investigation checkpoint, a Desktop runtime retry remained pending
  and the leading cause was not confirmed without a Desktop repro. The owner's
  final validation report is recorded below; no install or host operation was
  performed by the agent.

## Corrective scope — Tasks 010-09–010-14

See the [scope and diagnostic findings](corrective-scope.md). These cases were
open at the investigation checkpoint; the owner's final validation report below
supersedes that status. Earlier local results alone did not confirm the reported
Desktop behavior.

| Task | Depends on | Acceptance cases and verification |
|---|---|---|
| `010-09` Renderer and data contract | Affected build and stack | **CT-01** identify and reproduce the failing expression; matching corrected build loads without the exception. **CT-07** empty library shows its empty state. **CT-08** legacy omission normalizes to empty history. **CT-35** malformed or failed IPC produces a recoverable error with retry. Verify codec/renderer boundaries and storage with synthetic fixtures. |
| `010-10` Dialog lifecycle and origin safety | Host version/source and renderer findings | **CT-02/03** Actions and the Toolkit `/prompt` suggestion open the same picker and keep it open. **CT-04** temporary missing context does not close the dialog regardless of frame count. **CT-05/06** real navigation and A→B→A prevent insertion into a different visit. Verify native dismissal, focus, and variable/editor/confirmation transitions. |
| `010-11` Shared layout and visual primitives | Captures 1–4 and host API | **CT-09–15** newest-first history, title/tag/combined filters, prompt open/close and history disclosure without dismissal. **CT-27–32** long titles/tags/body, narrow window, light/dark, keyboard. **CT-33** scheduled visual/functional parity. Compare actual rendering for count/create parity, search/filter proportions, search-first modal, zoom, reduced motion, long translations, focus and overflow. |
| `010-12` Shared prompt actions | `010-09`, `010-10`; coordinate with `010-11` | **CT-16–20** draft-only insertion, variable validation, no history on cancel/failure, one event per successful use. **CT-21–24** edit/delete and cancellations update or preserve data across surfaces as appropriate. **CT-25/26 (revised)** Settings hides Use whether or not an eligible composer exists; chat-facing surfaces retain Use with eligibility checks and an accessible reason when unavailable. Verify draft preservation, history cap and revision semantics. |
| `010-13` Design System governance | `010-11`, `010-12` | `AGENTS.md` requires reuse, host-first controls, binding references, justified exceptions and rendered evidence. `DESIGN.md` names actual paths, consumers and states/variants; separates proposals, exceptions, debt and Desktop validation status. |
| `010-14` Final integration and distribution | `010-09`–`010-13` | **CT-34** move-session flow still works. **CT-36** final exported bundle matches validated source. Run `npm test`, `npm run typecheck`, `npm run build:gui`, `git diff --check`; record exact results, artifact identity, Desktop cases and remaining limits. |

**Diagnostic protocol:** Match the sanitized stack to the installed artifact, including any evaluation offset. Check whether closure precedes IPC completion, follows first card render, or accompanies a route toast, host error, or Retry state. Compare Actions, the selected Toolkit `/prompt` suggestion and Move Project on the same build. With synthetic fixtures distinguish empty, legacy and populated libraries and codec rejection versus a value bypassing the codec. Capture only route availability and same-key/same-visit booleans, not session IDs or prompt content.

### Preliminary evidence and focused lifecycle checks

- Desktop read-only provenance (`010-09`, `010-10`, `010-14`): Windows executable metadata and `opencode-cli.exe --version` identify 2.5.1 (exit 0). `opencode-cli.exe debug paths config`, `cache`, `state` (exit 0 each) locate metadata; inspection was filtered to the Toolkit entry. `git -c credential.helper= ls-remote --exit-code https://github.com/sandroneves/opencode-toolkit.git refs/heads/main` and `git rev-parse HEAD` both returned `4a2d4d2a83e3a3bf1913143c3ab7ebe2d3ea7527` (exit 0). The newest available cache for `github:sandroneves/opencode-toolkit#main` resolves the same commit and SHA-256 `9ff2083a1847235d8cbde15a1923514b4f1818445fea9994c413adaf51c01631` as the repository bundle. Read-only unauthenticated `/api/plugin` and Toolkit `/api/plugin/gui` returned HTTP 401. The cache appeared after Desktop startup and is not proof of adoption. No authentication, reload or new service start was attempted.
- Byte-faithful historical/HEAD synthetic render (`node --input-type=module --conditions=browser` with an inline harness, exit 0, ten assertions per artifact): `5cdb4d9` blob `e7a0fad6c4776cf3d3d04a4bdae392e5ee0abdee`, SHA-256 `9896f896f96856c267022b719005d632fbb5d4a3ea77e36fb089924f4453c5c2`, reproduced `:15:27801` and `:15:27746` when missing history bypassed the codec; HEAD reproduced at `:15:28139` and `:15:28084`. With version-matched decode, both instead reached Reload and recovered after a valid retry. This identifies the failing condition and strongly supports an artifact prior to 010-08 for the captured stack. It does not identify how the incomplete value bypassed the effective Desktop boundary or prove the live revision.
- Same synthetic render separates the route path: `5cdb4d9` closed on an unavailable initial session without throwing; HEAD only tolerated recovery before the first frame and delayed genuine cancellation until a frame when initialization was pending. This confirms two independent failure mechanisms under controlled inputs, not their exact sequence in Desktop.
- Lifecycle RED: `npm test -- tests/reusable-prompts-invocation.test.ts` — 3 failed, 8 passed, exit 1. GREEN after removing frame scheduling: `npm test -- tests/reusable-prompts-invocation.test.ts tests/reusable-prompts-registration.test.ts` — 22 passed, exit 0 (before subsequent UI/invocation integration changes).
- Live Desktop and final artifact visual/runtime verification remain open. No historical image containing user data was copied into the repository.

## Task 010-15: Remove prompt management from Settings

**Description:** Remove the Scheduled Prompts and Reusable Prompts Settings
pages. Keep their existing side panels and all menu, command, keyboard, and
`/prompt` entry points. Remove Settings-only rendering branches made obsolete
by the change.

**Dependencies:** `010-11`, `010-12`; user-approved scope and accepted
conversation requirement recorded in `plan.md`.

**Files or interfaces:** `src/scheduled-prompts/ui/register.tsx`,
`src/scheduled-prompts/ui/panel.tsx`,
`src/reusable-prompts/ui/register.tsx`,
`src/reusable-prompts/ui/manager.tsx`,
`tests/scheduled-prompts-ui.test.ts`,
`tests/reusable-prompts-registration.test.ts`, `docs/reusable-prompts.md`,
`DESIGN.md`, and the exported GUI bundle.

**Acceptance criteria:**

- [x] Neither feature registers a `SettingsPage` or renders a Settings layout.
- [x] Settings-only manager/header variants are removed without changing panel
  content and behavior.
- [x] Side panels, native `+` launchers, keyboard shortcuts, scheduled-prompt
  Actions entry, and reusable `/prompt` picker remain registered.
- [x] Prompt data, persistence, CRUD, and invocation behavior are unchanged.
- [x] The reusable-prompts guide and design inventory no longer describe
  Settings as a current management path.

**Verification:**

- [x] Focused scheduled/reusable registration and UI tests (RED/GREEN).
- [x] `npm test`
- [x] `npm run typecheck`
- [x] `npm run build:gui`
- [x] Verify the rebuilt bundle omits the Settings registrations and preserves
  the panel commands/shortcuts.
- [x] `git diff --check`; review the task diff without incorporating unrelated
  working-tree changes.
- [x] Record that the agent did not install or reload the host and attribute
  Desktop validation to its actual source.

**User validation cases (manual):**

- [x] User-reported complete: In OpenCode Desktop, open Settings and confirm neither prompt-management
  page is listed. In a conversation, open each side panel from the `+` menu or
  panel launcher and verify the existing prompt records and management actions
  remain available. Confirm the keyboard shortcuts and `/prompt` still work.
  The owner reports Update 010 validation complete; no case-level result was
  included here.

**Results / evidence:**

- TDD RED: `npm test -- tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts --reporter=dot` — 2 files, 4 failed and 26 passed, exit 1. The updated regression assertions detected both Settings registrations and their settings-only rendering paths.
- TDD GREEN: same command — 2 files, 30 tests passed, exit 0.
- Full suite: `npm test` — 26 files passed; 273 passed, 1 skipped (274 total), exit 0.
- `npm run typecheck` — `tsc --noEmit` passed, exit 0.
- `npm run build:gui` — passed; rebuilt `dist/gui-experimental.cjs` (247.29 kB), exit 0.
- Bundle inspection: `node -e "const fs=require('node:fs'),b=fs.readFileSync('dist/gui-experimental.cjs','utf8');const absent=['SettingsPage','SettingsLayout','reusable-prompts-settings'];const present=['scheduled-prompts-open-panel','reusable-prompts-open-panel','ctrl+alt+a','ctrl+alt+u','reusable-prompts-open'];let failed=false;for(const s of absent){const ok=!b.includes(s);console.log((ok?'ABSENT: ':'UNEXPECTED: ')+s);failed ||= !ok}for(const s of present){const ok=b.includes(s);console.log((ok?'PRESENT: ':'MISSING: ')+s);failed ||= !ok}if(failed)process.exitCode=1"` — all three Settings markers absent and all five panel/shortcut/picker markers present, exit 0. Artifact SHA-256: `04B695ECC07DF2ED7470696CFBBFB5D512D6998134A0ADEB54616BE35D203F8A`.
- `git -c core.safecrlf=false diff --check` — passed, exit 0. Source review confirms the store, CRUD, invocation, data contracts, and non-Settings entry points were not removed.
- At this task checkpoint, OpenCode Desktop validation was pending. The owner's
  final validation report is recorded below. No plugin install/update, host
  reload, or commit was performed by the agent.

## Task 010-16: Add counts to prompt panel launchers

**Description:** Show the current total after each native side-panel launcher
title using the same muted secondary-description treatment as Revision. Display
only the localized prompt count, including zero, with singular/plural grammar.

**Dependencies:** `010-15`; user approved the count-only treatment and
implementation. The Settings-page removal and existing launch paths remain
unchanged.

**Files or interfaces:** `src/ui/prompt-panel-launcher.ts`,
`src/ui/prompt-count.ts`,
`src/scheduled-prompts/ui/register.tsx`,
`src/scheduled-prompts/ui/panel.tsx`,
`src/reusable-prompts/ui/register.tsx`,
`src/reusable-prompts/ui/manager.tsx`,
translation catalogs, `tests/prompt-count.test.ts`,
`tests/prompt-panel-launcher.test.ts`, `tests/i18n.test.ts`,
`tests/scheduled-prompts-ui.test.ts`,
`tests/reusable-prompts-registration.test.ts`,
`DESIGN.md`, `docs/reusable-prompts.md`, and `dist/gui-experimental.cjs`.

**Acceptance criteria:**

- [x] Each launcher shows only its total count in the native secondary
  description, using localized singular/plural text, including `0`.
- [x] Scheduled count equals scheduled prompt records; reusable count equals
  saved prompt records.
- [x] The user guide and design inventory describe the count-only launcher
  behavior and clarify that reusable counts are independent of filters.
- [x] Counts update after create/delete and are initialized/refreshed with the
  current collection; no stale count survives a failed load as if current.
- [x] The two panel launchers, shortcuts, session Actions item and `/prompt`
  picker continue to work; no Settings pages return.
- [x] No prompt names, status summaries or other text are added to either row.

**Verification:**

- [x] Focused RED/GREEN tests for count formatting, menu descriptions and
  updates after collection changes.
- [x] `npm test`
- [x] `npm run typecheck`
- [x] `npm run build:gui`
- [x] Inspect the bundle for localized count strings and preserved entry points.
- [x] `git -c core.safecrlf=false diff --check`; review the task diff without
  incorporating unrelated working-tree changes.
- [x] Record that the agent did not install or reload the host and attribute
  Desktop validation to its actual source.

**User validation cases (manual):**

- [x] User-reported complete: After a user-managed update/reload, with zero, one, and two entries in
  each collection, inspect the two right-side launcher rows. Expected: only
  `0 prompts`, `1 prompt`, or `2 prompts` (localized) appears in the secondary
  description. Add/delete an entry and confirm the count refreshes. The owner
  reports Update 010 validation complete; no case-level result was included
  here.

**Results / evidence:**

- TDD/review RED: `npm test -- tests/prompt-panel-launcher.test.ts --reporter=dot`
  — 1 failed, 4 passed, exit 1. The dynamic-description regression exposed
  object spread snapshotting the getter and a non-reactive fixed menu-item
  registration.
- Focused GREEN: `npm test -- tests/prompt-count.test.ts tests/prompt-panel-launcher.test.ts tests/i18n.test.ts tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-registration.test.ts --reporter=dot`
  — 5 files, 62 tests passed, exit 0.
- Full suite: `npm test` — 27 files passed; 281 passed, 1 skipped (282 total),
  exit 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed; rebuilt `dist/gui-experimental.cjs` (248.89 kB),
  exit 0. SHA-256:
  `A469FFB17BF150D1847478464D5B7249E9BF94CDA7A77EDE93606EF9CC58BFB6`.
- Bundle marker check: `node -e "const fs=require('node:fs'),b=fs.readFileSync('dist/gui-experimental.cjs','utf8');const absent=['SettingsPage','SettingsLayout','reusable-prompts-settings'];const present=['scheduled-prompts-open-panel','reusable-prompts-open-panel','ctrl+alt+a','ctrl+alt+u','reusable-prompts-open','{count} prompt','{count} prompts'];let failed=false;for(const s of absent){const ok=!b.includes(s);console.log((ok?'ABSENT: ':'UNEXPECTED: ')+s);failed ||= !ok}for(const s of present){const ok=b.includes(s);console.log((ok?'PRESENT: ':'MISSING: ')+s);failed ||= !ok}if(failed)process.exitCode=1"` — `SettingsPage`, `SettingsLayout`, and `reusable-prompts-settings` absent; both panel launcher IDs, both shortcuts, `/prompt`, and both localized count templates present, exit 0.
- `Get-FileHash dist/gui-experimental.cjs -Algorithm SHA256` — `A469FFB17BF150D1847478464D5B7249E9BF94CDA7A77EDE93606EF9CC58BFB6`.
- `git -c core.safecrlf=false diff --check` — passed, exit 0. Existing unrelated
  Update 011 worktree changes were preserved.
- At this local-verification checkpoint, installed Desktop validation was
  pending. The owner's final validation report is recorded below. No plugin
  install/update, host reload, or commit was performed by the agent.

### Settled local implementation and evidence

- `010-09`: `contract.ts` accepts omitted legacy history, and `api.ts` validates and normalizes all record-producing renderer calls before assignment. Required tags and snapshot arrays remain required; malformed history/timestamps fail recoverably; legacy history defaults to an empty array. Shared timestamp validation and the history cap also drive the unchanged Markdown serialization logic. No real data was read or rewritten. `npm test -- tests/reusable-prompts-api.test.ts`: RED codec exit 1 (8 failed), RED adapter exit 1 (13 failed), GREEN exit 0 (23 passed).
- `010-10`: The native dialog owner is retained. No animation frame or timer gates origin checks. An unavailable mounted screen is inconclusive and disables Use/Insert; a different mounted visit or positively different active tab closes once. The exact origin and quotable composer are checked again at insertion. This **supersedes** 010-08's earlier unavailable-route dismissal criterion. Focus handoff failure after a successful insertion does not turn that insertion into an apparent failure. `npm test -- tests/reusable-prompts-invocation.test.ts` for this edge case: RED exit 1 (1 failed, 11 passed); covered by the final suite.
- `010-11` / `010-12`: `src/ui/prompt-surfaces.{tsx,css}` implements one toolbar/create style, card, action row, disclosure and history frame; scheduled Settings and reusable management use it. `prompt-card.tsx` implements one reusable card for Settings, side panel and picker. `library.ts` coordinates refresh, filter state, editor, confirmation and pending mutations; usage refreshes mounted consumers only after successful recording. Removed duplicate card rules, broad control repainting, `!important` overrides and copied host search slots. Existing scheduled domain controls and execution history remain. `npm test -- tests/scheduled-prompts-ui.test.ts`: RED exit 1 (4 failed), GREEN exit 0 (18 passed). For reusable UI/i18n, the first focused run after handoff exposed missing catalog entries and assertions for removed markup; the final suite includes the corrected expectations and history ordering.
- `010-13`: `AGENTS.md` now requires host-first canonical reuse, justified exceptions, binding visual references and rendered verification. `DESIGN.md` inventories the actual shared components and differentiates host/native exceptions, historic findings and pending Desktop evidence.
- `010-14`: `npm test` — 25 files, 267 passed, 1 skipped, exit 0. `npm run typecheck` — exit 0. `npm run build:gui` — two consecutive builds, each exit 0, SHA-256 identical: `fb153148087e9cdebed786dab91c27db1159a85c0759518f4079ded5a9bf38f7`. The exported `dist/gui-experimental.cjs` is the locally verified artifact, not the installed or published revision.
- `git diff --check` — exit 0; only Git's line-ending conversion notices. Reviewed tracked and untracked paths; no dependency, lock, installation or real-data changes.
- Compiled behavioral check: `node --conditions=browser --experimental-import-meta-resolve "$env:LOCALAPPDATA/Temp/opencode/update-010-compiled-renderer.mjs" dist/gui-experimental.cjs` — exit 0; entrypoints, legacy history, malformed Reload/recovery, empty library, origin recovery, real navigation and draft-only use all passed. Uses real compiled Toolkit/Solid with a fake DOM and host, not the installed Desktop. Earlier baseline failed the corrected history and route cases.
- Rendered Chromium preview: `node "$env:LOCALAPPDATA/Temp/opencode/toolkit-010-prompt-preview/launch.mjs"`; loopback `127.0.0.1:4310`, real Toolkit components/styles, synthetic in-memory fixtures and mocked host. Screenshots checked reusable and scheduled Settings in dark Portuguese (same 28 px create buttons; count left and action right), reusable filters at 589/253 px on wide Settings and stacked at 340 px, and the narrow light picker (338 px client and scroll width; no horizontal overflow). Accessibility snapshot showed named dialogue and initially focused search. In the narrow picker, tag + title search left one card; content and zero-history expanded independently, `Ocultar prompt` appeared, and collapsing left the history open. Narrow Settings showed ordered actions and an associated disabled-Use explanation; cancel returned focus to Edit. Preview tab and server were closed. Mock colors and controls do not establish host theme/token parity or Desktop semantics.

**Earlier Desktop checkpoint:** CT-01–06 and other host-dependent cases were open at the time of the preceding investigation and local verification. The owner’s final validation report below supersedes that pending status; it does not turn these into agent-observed results.

## Final validation and closure — user-reported

**Date:** 2026-12-14

> Atualização completamente validada, você já pode marcar ela como concluída

- The owner explicitly reports that Update 010 is completely validated. This
  closes the remaining manual/Desktop cases listed above and CT-01–CT-36 in
  [corrective-scope.md](corrective-scope.md), as user-reported.
- The per-case Desktop results, active Desktop version/artifact identity,
  screenshots, and logs were not supplied in this conversation. The agent did
  not independently inspect the Desktop UI, install/update the plugin, or
  reload the host; no independent rendering or accessibility claim is made.
- Update status is `completed` based on the owner’s report plus the locally
  recorded automated and bundle verification. No commit, push, installation,
  or host reload was performed by the agent.
