# Execution Checklist — 009: Complete Toolkit Design System Adoption

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Source implementation is explicitly authorized. Tasks are ordered so that
interaction regressions are specified first, followed by component and visual
adoption, then full verification. Preserve feature behavior and unrelated
working-tree changes.

## Phase 1: Accessibility and interaction gaps

### Task 009-01: Close accessibility and interaction gaps

**Description:** Add focused regression tests and implement the source-backed
interaction gaps: localized icon-only action names, complete tab keyboard
behavior, and host-native asynchronous confirmation for scheduled-prompt
deletion. Record authoritative component/token evidence.

**Dependencies:** None

**Files or interfaces:** `src/provider-usage/ui/dashboard.tsx`,
`src/provider-usage/ui/panel.tsx`, `src/scheduled-prompts/ui/register.tsx`,
`src/scheduled-prompts/ui/panel.tsx`, relevant UI tests,
`node_modules/@opencode/plugin/dist/gui/host-apis.d.ts`,
`node_modules/@opencode/plugin/dist/gui/registries.d.ts`,
OpenCode `v2.5.1` theme source.

**Acceptance criteria:**

- [x] Footer icon actions use the active locale's translated accessible name
  and tooltip.
- [x] Provider tabs support Left/Right Arrow selection, roving `tabIndex`,
  synchronized focus, `aria-selected`, and tab-to-panel association.
- [x] Scheduled deletion awaits `ctx.dialogs.confirm`; cancel leaves the task
  intact and confirmation invokes the existing delete behavior.
- [x] Host APIs used by the changes match the pinned 2.5.1 declarations;
  supported token mappings are cited from the version-matched theme source.

**Verification:**

- [x] Automated: focused provider and scheduled-prompt tests passed; full
  `npm test` also passed (see results below).
- [x] Manual/source: inspect the pinned GUI declarations and the OpenCode
  `v2.5.1` theme source; token set includes the mappings used by the design
  system and excludes `--v2-text-text-weak`.

**User validation cases (manual):**

- [x] N/A — code interactions have focused automated checks; rendered behavior
  is in Task 009-04.

**Results / evidence:**

- `npm test -- provider-usage` — passed; 9 files, 53 tests, exit 0.
- `npm test -- tests/scheduled-prompts-ui.test.ts` — passed; 15/15, exit 0.
- `npm test -- tests/reusable-prompts-ui.test.ts` — passed; 15/15, exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- Token source and pinned GUI declarations inspected; `DESIGN.md` records the
  versioned theme source and unsupported `--v2-text-text-weak` token.

## Phase 2: Complete UI system adoption

### Task 009-02: Adopt host-native components across Toolkit UI

**Description:** Migrate compatible buttons, icon buttons, fields, selects,
switches, and dialogs to the pinned host UI API across all in-scope Toolkit
surfaces, including quota popover content, analytics, scheduled-prompt
editor/Settings, reusable-prompt manager/picker/Settings, and both session
movement entry points. Preserve documented native-control exceptions and
feature behavior.

**Dependencies:** `009-01`

**Files or interfaces:** `src/provider-usage/ui/`,
`src/scheduled-prompts/ui/`, `src/reusable-prompts/ui/`, `src/gui.tsx`,
focused tests.

**Acceptance criteria:**

- [x] Compatible controls use the host component API and preserve their
  labels, busy/disabled state, validation, focus behavior, and form semantics.
- [x] Every retained native control is listed in `DESIGN.md` with file/path and
  its semantic/API reason. Keep a native multiline textarea; keep native
  date/time or grouped select only if the host component cannot preserve the
  required input semantics.
- [x] Both session movement entry points retain their existing command/menu
  behavior and use host dialog/menu framing rather than custom chrome.
- [x] Existing CRUD, quota, analytics, prompt invocation, and localization
  behavior remains covered and unchanged.

**Verification:**

- [x] Automated: focused provider, scheduled-prompt, and reusable-prompt tests
  passed; full `npm test` also passed (see results below).
- [x] Automated: `npm run typecheck`
- [x] Automated: `npm run build:gui`

**User validation cases (manual):**

- [x] N/A — rendered component adoption is covered by the explicit Desktop
  matrix in Task 009-04.

**Results / evidence:**

- Feature checks passed: provider usage 53 tests, scheduled prompts 15 tests,
  reusable prompts 15 tests; each focused command exited 0.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed; Vite built `dist/gui-experimental.cjs`,
  exit 0.
- Desktop visual verification remains in Task `009-04`.

## Phase 3: Visual foundations and responsive states

### Task 009-03: Normalize styling and apply DESIGN.md

**Description:** Normalize typography, density, spacing, surfaces, action
hierarchy, host tokens, container behavior, and reduced motion across feature
stylesheets; update `DESIGN.md` to cite the verified token source and note the
unsupported `text-weak` token.

**Dependencies:** `009-01`, `009-02`

**Files or interfaces:** `src/provider-usage/ui/dashboard.css`,
`src/scheduled-prompts/ui/scheduled-prompts.css`,
`src/reusable-prompts/ui/reusable-prompts.css`,
`src/reusable-prompts/ui/invocation.css`, `DESIGN.md`, styling tests.

**Acceptance criteria:**

- [x] All four scoped feature stylesheets use only confirmed host semantic
  tokens for colors; no `--v2-text-text-weak` or literal/fallback functional
  colors remain. Use a confirmed host chart palette if one exists; otherwise
  use the host accent plus labels/order/non-color distinctions.
- [x] Essential body, field-label, status, and action text is not styled below
  12px. Smaller chart-axis text has an accessible equivalent.
- [x] Spacing follows the 4px rhythm in `DESIGN.md`; actions use one primary
  treatment per form; decorative nested card-in-card surfaces are absent
  unless a documented exception is necessary.
- [x] Reduced-motion rules cover all feature animations/transitions; all panels
  retain container-based adaptation and do not clip translated labels or
  essential content.
- [x] Inline `style` props remain geometry-only (progress width and chart bar
  height); no inline colors or surfaces are introduced.
- [x] `DESIGN.md` identifies the exact versioned token source and no longer
  treats verified mappings as merely candidate tokens.

**Verification:**

- [x] Automated: focused tests, `npm run typecheck`, `npm run build:gui`
- [x] Source audit: inspect all four feature stylesheets for unsupported tokens,
  literal functional colors/fallbacks, essential sub-12px text, and reduced
  motion coverage; inspect inline style props for geometry-only use.

**User validation cases (manual):**

- [x] N/A — styling source checks are automated/static; rendered appearance is
  checked in Task 009-04.

**Results / evidence:**

- Source audit: inspected all four feature stylesheets and scoped TSX. The
  documented native exceptions are listed in `DESIGN.md`; no unsupported
  `text-weak` or literal color values remain in the scoped CSS. Scheduled and
  reusable prompt styles inherit host typography; no local sub-12px overrides
  remain there. Provider chart-axis/metadata sizing remains small only where
  readable data equivalents or nonessential metadata are provided.
- `npm run typecheck` — passed, exit 0.
- `npm run build:gui` — passed, exit 0.

## Phase 4: Verification and handoff

### Task 009-04: Run full checks and record Desktop validation

**Description:** Run focused and full automated checks, inspect the final diff,
and record user-run Desktop validation separately from source/build evidence.

**Dependencies:** `009-01`, `009-02`, `009-03`

**Files or interfaces:** All changed source/tests, `DESIGN.md`, update 009
records.

**Acceptance criteria:**

- [x] Focused tests, full tests, typecheck, GUI build, and whitespace check pass
  with exact commands and exit statuses recorded.
- [x] Final diff is limited to approved UI source/tests and update 009 docs;
  pre-existing update 005/008 working-tree changes remain intact.
- [x] Desktop observations are user-reported or agent-observed with clear
  attribution; unrun visual, contrast, or assistive-technology checks are not
  claimed.

**Verification:**

- [x] Automated focused tests as above.
- [x] Automated: `npm test`
- [x] Automated: `npm run typecheck`
- [x] Automated: `npm run build:gui`
- [x] Automated: `git diff --check`
- [ ] Manual: Desktop light/dark and accessibility/responsive scenarios below.

**User validation cases (manual):**

- [ ] Theme and surfaces. Setup: Open the built plugin in OpenCode Desktop once
  in a light theme and once in a dark theme. Steps: Inspect provider composer
  pill/popover, bottom quota strip, quota dashboard, analytics charts/table,
  scheduled-prompt panel/editor/Settings, reusable-prompt manager/picker/forms/
  Settings, and both session-move entry points. Expected: all surfaces inherit
  the host theme; no independent palette, clipped essential labels, decorative
  nested cards, or inconsistent primary-action treatment.
- [ ] States and actions. Steps: Inspect loading, empty, error, stale/partial,
  success, busy/disabled, delete-confirm/cancel, and session-menu loading/
  failure/empty states wherever available. Expected: text/semantics accompany
  color; cancellation leaves records unchanged; pending actions prevent
  duplicate activation.
- [ ] Compact layout and zoom. Steps: Inspect the composer popover, bottom
  strip, analytics table, and scheduled/reusable panels at narrow container
  widths and 200% text zoom. Expected: scrolling remains usable, translated
  text wraps, and essential content/focus is not clipped.
- [ ] Keyboard and motion. Steps: Use keyboard only to enter/leave tabs, move
  between tabs with Left/Right Arrow, activate actions, operate menus/dialogs,
  and enable OS reduced motion. Expected: visible focus, standard tab sequence,
  synchronized tab selection/panel, and no motion beyond the static state.
- [ ] Localization. Steps: Inspect long labels and accessible names in `en`,
  `pt-BR`, `pt-PT`, `es`, `it`, `fr`, `de`, `zh-CN`, and `zh-TW`. Expected:
  names use the active catalog and labels wrap without losing meaning.
- [ ] Contrast/assistive technology. Steps: Measure relevant text and non-text
  contrast and inspect with a screen reader only if available. Expected:
  record tools/observations; otherwise leave these checks explicitly
  unverified.

**Results / evidence:**

- `npm test` — passed; 24 files, 217 passed, 1 skipped (218 total), exit 0.
- `npm run typecheck` — passed (`tsc --noEmit`), exit 0.
- `npm run build:gui` — passed; Vite built `dist/gui-experimental.cjs`,
  exit 0.
- `git diff --check` — passed, exit 0.
- Desktop manual matrix has not been run by the agent. No rendered Desktop,
  contrast-measurement, or assistive-technology result is claimed; user
  validation remains outstanding.

## Phase checkpoint: Complete adoption

- [x] Every scoped Toolkit surface follows `DESIGN.md` or has a documented
  exception.
- [x] Automated checks and Desktop evidence/limitations are recorded.

**Evidence and remaining work:**

- Automated implementation and source criteria are evidenced above. Desktop
  light/dark, responsive, keyboard/motion, and localization observations remain
  for user validation; contrast and assistive-technology checks are unverified.

## Final checkpoint

- [x] All required acceptance criteria have evidence.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining risks, limitations, and external installation/cutover boundary
  are recorded.

**Completion evidence:**

- Source/test implementation, full automated checks, and final diff review are
  complete. No install, publish, deploy, host configuration change, or
  cutover was performed. Desktop rendering/contrast/AT validation remains
  outstanding and is explicitly handed off to the user.
