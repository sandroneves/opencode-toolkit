# Execution Checklist — 014: Side Panel, Prompt Surfaces, and Provider Panel Polish

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
Cover every approved deliverable with stable task IDs, dependencies,
acceptance criteria, and planned checks. Record actual evidence only during
authorized execution. See the [implementation gate](../README.md#planning-and-implementation-gate).

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 0: Records and recon verification

### Task 014-01: Update records and chat migration

**Description:** Reserve ID `014`, create this folder from `_template/`,
draft the conceptual+technical plan from the owner's seven requests and
the recon findings, register the update, and migrate kickoff to a
dedicated new chat (013 chat title untouched, per owner instruction).

**Dependencies:** None

**Files or interfaces:** `docs/updates/014-side-panel-prompt-provider-polish/`,
`docs/updates/README.md`

**Acceptance criteria:**

- [x] Plan covers all seven owner items with concrete findings (§3).
- [x] Registry shows `014` pending; next ID `015`.
- [x] Dedicated-chat title recorded for the NEW chat only.

**Verification:**

- [x] Automated: folder/registry read-back; placeholder scan clean.

**User validation cases (manual):**

- [x] N/A — documentation-only; owner opens the dedicated chat.

**Results / evidence:**

- Created 2026-12-16 in the Update 013 chat kickoff (records only; no
  product code changed). Implementation authorization outstanding.

### Task 014-02: Recon verification (dedicated chat)

**Description:** Re-verify plan §3 findings in the dedicated chat:
`PanelTab.label` declaration + stable-object requirement, dashboard
section-title component usages, scheduled core/editor/storage touchpoints
for `tags`, CSS test patterns, and any test asserting the old
"Actions"/"Ações" label.

**Dependencies:** `014-01`

**Files or interfaces:** `node_modules/@opencode/plugin/dist/gui/registries.d.ts`,
`src/provider-usage/ui/dashboard.tsx`, `src/scheduled-prompts/{core,main,contract}.ts`,
`src/scheduled-prompts/ui/editor.tsx`, `tests/*`

**Acceptance criteria:**

- [x] Each §3 finding confirmed or corrected with file/line evidence in
  `history.md`; any correction that changes scope is recorded as a plan
  amendment before implementation.

**Verification:**

- [x] Automated: declaration/source inspection notes recorded; no code
  changes in this task.

**User validation cases (manual):**

- [x] N/A — evidence gathering only.

**Results / evidence:**

- Completed 2026-12-16 in the dedicated 014 chat (read-only inspection;
  no product code changed, no builds/tests run per the stage-gate
  instruction). This session was renamed first to exactly
  `Atualização 014 - Painéis, Prompts e Provedor - Pendente` (rename
  returned that title; 013 chat untouched). Full evidence in
  `history.md` (2026-12-16 dedicated-chat entry). Summary:
  - `PanelTab.label(state)` confirmed (`registries.d.ts:161-215`, list
    caching rule `:304-308`); Q2 resolved: `clock`/`file-document` are
    host icon names, `quota` is plugin-declared (`ctx.icons.quota`).
  - Launchers/header/panel registrations, reusable filters, spacing,
    provider tabs/accounts confirmed at the cited lines.
  - Scheduled `tags` touchpoints enumerated (types/core/contract/main/
    editor/panel/i18n+tests); storage compat mechanism pinpointed in
    `scheduledTaskStorage` + `normalizeTask` restore path.
  - One §3 correction applied: no dashboard section-title component —
    header-icon sites identified; implementation retains per-window icons
    per the plan's documented default.
  - Only test asserting the old label: `tests/i18n.test.ts:72`.
  - Readiness: recon complete; the owner authorized local implementation
    on 2026-12-16, and the update is now `in_progress`.

## Phase 1: Launchers, header button, panel tabs

### Task 014-03: Provider launcher account count

**Description:** Mirror scheduled/reusable launchers for provider usage:
factory reads connected-account count and passes a localized
`connectedAccountCountLabel(locale, count)` description (all accounts,
unfiltered; omitted before first load).

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/gui.tsx` (provider `MenuItem` registration)

**Acceptance criteria:**

- [x] With usage loaded, the side-panel launcher row for provider usage
  shows the localized connected-account total and correct account unit in
  the muted description (same compact format as the prompt rows).
- [x] Before first load, no description (no misleading "0").

**Verification:**

- [x] Automated: focused tests and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop with ≥1 provider account connected.
  Steps: open the right-side panel launcher (`+`/panel list) on a session.
  Expected: "Cotas e uso" row shows the account count like the prompt rows.

**Results / evidence:**

- `npm test -- tests/update-014-launchers-tabs.test.ts` — exit 0, 4 tests
  passed. The assertion covers the localized account count and omission before
  usage loads.
- `npm test -- tests/i18n.test.ts` — exit 0, 23 tests passed, including
  singular/plural account units.
- `npm run typecheck` — exit 0.
- Desktop launcher appearance was not verified.

### Task 014-04: Rename header menu button to "Toolkit"

**Description:** Change `menu.sessionActions` strings to `Toolkit` in all
locales; keep the compact icon trigger; update any test asserting the old
label.

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/i18n.ts`, affected tests

**Acceptance criteria:**

- [x] Session header button reads "Toolkit" (wide) in every locale; menu
  items inside unchanged.
- [x] i18n tests pass with the updated assertions.

**Verification:**

- [x] Automated: focused i18n tests and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop session header wide (not compact).
  Steps: look at the plugin menu button added by Toolkit.
  Expected: label "Toolkit" instead of "Actions"/"Ações".

**Results / evidence:**

- `npm test -- tests/i18n.test.ts` — exit 0, 23 tests passed across all nine
  supported locale catalogs.
- `npm run typecheck` — exit 0.
- Desktop header appearance was not verified.

### Task 014-05: Side-panel tab labels (icon left, title left)

**Description:** Hoist stable `PanelTab` objects for provider/scheduled/
reusable panels and give each a `label(state)` rendering host Icon
(quota/clock/file-document) + title in a left-aligned flex row
(`width:100%`, `justify-content:flex-start`, `text-align:left`).

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/gui.tsx`, `src/scheduled-prompts/ui/register.tsx`,
`src/reusable-prompts/ui/register.tsx`

**Acceptance criteria:**

- [x] All three Toolkit side-panel tabs register stable `PanelTab` objects
  with icon-left/title-left flex labels.
- [ ] The host-rendered tab strip visibly aligns the icon and title to the
  left (Desktop visual check).
- [x] No host-internal CSS targeting the tab strip was added. If a Desktop
  check shows the host ignores the label alignment, document that limitation
  with evidence instead.

**Verification:**

- [x] Automated: `npm run typecheck`; focused registration tests pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop with ≥2 side-panel tabs open (e.g. Browser + a
  Toolkit panel), narrow and wide panel.
  Steps: inspect the tab strip titles for Cotas/Uso, Prompts agendados,
  Prompts reutilizáveis.
  Expected: icon left of title, titles start at the left edge of each tab
  (browser-like), no centered grouping.

**Results / evidence:**

- `npm test -- tests/update-014-launchers-tabs.test.ts` — exit 0, 4 tests
  passed; asserts stable object registrations and label contents.
- `npm run typecheck` — exit 0.
- Host-rendered tab alignment is not established by source tests and remains
  unverified in Desktop; no host-internal CSS was added.

## Phase checkpoint: Launchers, header button, panel tabs

- [x] Counts and label verified by automated checks; stable tab-label
  registrations are implemented.
- [ ] Host-rendered tab alignment confirmed in Desktop.

**Evidence and remaining work:**

- Automated evidence is recorded under tasks `014-03`–`014-05`.
- Desktop tab alignment remains unverified.

## Phase 2: Prompt surfaces parity

### Task 014-06: Reusable filters — tags pinned right, search grows

**Description:** Change `.reusable-prompts-filters` from 7fr/3fr grid to
flex: search `flex:1 1 auto; min-width:0`, tags
`flex:0 1 220px; min-width:140px; margin-left:auto`; keep the
`@container (max-width:460px)` stacking.

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/reusable-prompts/ui/reusable-prompts.css`

**Acceptance criteria:**

- [x] CSS uses a growing search control, right-pinned tags control, and
  narrow-container stacking rules.
- [ ] Rendered wide/narrow alignment confirmed in Desktop.

**Verification:**

- [x] Automated: CSS-source assertions and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Reusable Prompts panel open; widen the right panel stepwise.
  Steps: watch search vs tags widths.
  Expected: tags stay flush right at every width; search absorbs growth;
  at narrow width they stack as before.

**Results / evidence:**

- `npm test -- tests/scheduled-prompts-core.test.ts tests/scheduled-prompts-main.test.ts tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-ui.test.ts`
  — exit 0, 105 tests passed.
- `npm run typecheck` — exit 0.
- Desktop layout at wide and narrow widths remains unverified.

### Task 014-07: Scheduled prompts — tags model/editor + search/tag filter

**Description:** Add optional `tags` to scheduled task model/core/storage
schema (legacy ⇒ `[]`, still schedulable); add tags field to the editor
(mirroring reusable chip input); add search (title/prompt) + tag-select
filter row to the panel mirroring reusable markup/classes, client-side
filtering, filtered-count text; toolbar/launcher counts stay totals.

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/scheduled-prompts/types.ts`, `core.ts`,
`contract.ts`, `main.ts`, `ui/editor.tsx`, `ui/panel.tsx`,
`ui/scheduled-prompts.css`, `src/i18n.ts`, tests

**Acceptance criteria:**

- [x] Legacy stored task without `tags` loads, remains schedulable, and
  shows no tags (regression test).
- [x] Editor can add/remove tags; saved tags persist and appear on the card.
- [x] Panel search filters by title/prompt text; tag select filters by
  tag (All-tags default); filtered count shown while filtering; clear
  state returns the full list; launcher count unchanged (total).

**Verification:**

- [x] Automated: focused core, lifecycle, UI-contract tests and typecheck
  pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop with existing scheduled prompts.
  Steps: add tags to one prompt via Edit; filter panel by that tag, then
  search a title substring, then clear filters.
  Expected: results match reusable-prompts behavior; existing prompts
  unaffected; counts behave as in reusable (total in toolbar).

**Results / evidence:**

- Focused command listed under `014-06` passed 105 tests, including
  legacy-record scheduling, tag persistence, normalization, filtering,
  filtered count, and empty-result coverage.
- `npm run typecheck` — exit 0.
- Desktop editing and filter interaction remain unverified.

### Task 014-08: Standardize scheduled/reusable panel spacing

**Description:** Align root padding (both `12px`) and header/list spacing
between scheduled and reusable prompt panels, using shared prompt-surface
rhythm; remove the scheduled `clamp(12px,4%,16px)` divergence.

**Dependencies:** `014-06`, `014-07`, implementation authorization

**Files or interfaces:** `src/scheduled-prompts/ui/scheduled-prompts.css`,
`src/reusable-prompts/ui/reusable-prompts.css`, possibly
`src/ui/prompt-surfaces.css`

**Acceptance criteria:**

- [x] Both panel roots declare identical `12px` padding and `12px` gap.
- [ ] Rendered spacing matches visually at narrow and wide widths (Desktop
  check).

**Verification:**

- [x] Automated: CSS-source assertions and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: both panels opened side by side (sequentially is fine).
  Steps: compare top/left/right spacing against the panel border.
  Expected: indistinguishable padding rhythm between the two surfaces.

**Results / evidence:**

- Focused prompt-surface tests listed under `014-06` passed 105 tests and
  assert the shared root padding/gap and header spacing declarations.
- `npm run typecheck` — exit 0.
- Rendered spacing comparison remains unverified.

## Phase checkpoint: Prompt surfaces parity

- [x] Prompt filter rules, scheduled legacy compatibility, and spacing
  declarations are covered by automated checks.
- [ ] Wide/narrow rendered layout and spacing confirmed in Desktop.

**Evidence and remaining work:**

- Automated evidence is recorded under tasks `014-06`–`014-08`.
- Desktop layout and spacing remain unverified.

## Phase 3: Provider panel

### Task 014-09: Remove section-title icons; strengthen selected tab

**Description:** Remove icons from dashboard section titles (keep
`PanelTabs` tab icons); strengthen `.codex-panel-tab-active` with a
background layer token while retaining the accent underline and
`aria-selected`; preserve the full keyboard tab pattern.

**Dependencies:** `014-02`, implementation authorization

**Files or interfaces:** `src/provider-usage/ui/dashboard.tsx`,
`dashboard.css`, possibly `panel.tsx` (icons kept)

**Acceptance criteria:**

- [x] Section titles are text-only; Cotas/Uso tabs keep their icons.
- [x] Selected-tab CSS combines a host background token, accent underline,
  and text color; ARIA and keyboard handlers remain present.
- [ ] Light/dark contrast and visible selection confirmed in Desktop.

**Verification:**

- [x] Automated: focused provider panel/layout tests and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop light and dark themes.
  Steps: open Cotas/Uso (pill popover and side panel), click each tab,
  then keyboard-navigate (arrows); repeat in a narrow side panel and at
  increased zoom.
  Expected: active tab obviously marked; section titles icon-free; tabs
  keep icons; the tabs and refresh action remain visible without clipping.

**Results / evidence:**

- `npm test -- tests/update-014-provider-groups.test.ts tests/provider-usage-ui-adoption.test.ts tests/provider-usage-layout.test.ts tests/provider-usage-format.test.ts`
  — exit 0, 43 tests passed.
- `npm run typecheck` — exit 0.
- Independent source review found no remaining required design-conformance
  issue; Desktop theme and narrow/zoom layout checks remain unverified.

### Task 014-10: Collapsible account groups (In use + per provider)

**Description:** Group quota accounts: "In use" group (active/best
accounts) + one group per provider (all its connected accounts), each a
chevron toggle button (`aria-expanded`, rotating chevron) with count in
the header. Defaults: In use open, providers closed. Pure grouping
function tested; `AccountCard` unchanged.

**Dependencies:** `014-09`, implementation authorization

**Files or interfaces:** `src/provider-usage/ui/dashboard.tsx`,
`src/provider-usage/ui/dashboard.css`, `src/i18n.ts`, tests

**Acceptance criteria:**

- [x] Grouping function: active accounts land in In use; every account
  appears in exactly its provider group (plus In use when active);
  provider order/counts deterministic (tested).
- [x] Group controls wire state to conditional rendering and `aria-expanded`;
  defaults and counts match membership, with host chevrons and 12px counts.
- [ ] Group expansion/rotation and membership display confirmed in Desktop.

**Verification:**

- [x] Automated: focused provider-usage tests (grouping + panel/layout
  patterns) and typecheck pass.

**User validation cases (manual):**

- [ ] **Unverified by agent.** Setup: Desktop with accounts across ≥2 providers, one active.
  Steps: open Cotas; expand/collapse In use and a provider group.
  Expected: active account(s) under In use; each provider group lists its
  accounts; toggling is smooth and counts are correct.

**Results / evidence:**

- The focused provider command recorded under `014-09` passed 43 tests,
  including deterministic grouping, membership, defaults, accessible state,
  host chevrons, reduced motion, and count typography.
- `npm run typecheck` — exit 0.
- Desktop interaction and rendered group contents remain unverified.

## Phase checkpoint: Provider panel

- [x] Title-icon removal, selected-tab rules, group logic, and toggle source
  contracts are covered by automated checks.
- [ ] Visible tab state in both themes and group interaction confirmed in
  Desktop.

**Evidence and remaining work:**

- Automated evidence is recorded under tasks `014-09`–`014-10`.
- Desktop rendering, theme contrast, narrow/zoom layout, and interaction
  remain unverified.

## Phase 4: Closeout

### Task 014-11: Documentation sync and final verification

**Description:** Sync README (scheduled tags/filter) and DESIGN.md
(panel-tab label pattern / any host-bound limitation) with shipped
behavior; run full automated suite once at settled state; synchronize
registry/plan/history; record remaining limitations.

**Dependencies:** `014-03`–`014-10`

**Files or interfaces:** `README.md`, `DESIGN.md`,
`docs/updates/README.md`, `docs/updates/014-*/`

**Acceptance criteria:**

- [x] Docs describe shipped behavior accurately (no overstated host
  alignment if host-bound).
- [x] Registry/plan/history agree on status/situation/next action.

**Verification:**

- [x] Automated full-suite, typecheck, and GUI-build outcomes are recorded
  below with exact commands and exit statuses.
- [x] Earlier user validation cases are explicitly recorded as unverified;
  none are presented as user-reported.

**User validation cases (manual):**

- [x] N/A — closeout records prior cases; no new case introduced here.

**Results / evidence:**

- `npm test` — exit 1; four tests in `tests/quota-adapters.test.ts` timed
  out at the default 5-second limit during the parallel run.
- `npm test -- tests/quota-adapters.test.ts` — exit 0, 19 tests passed in
  isolation; the timeout was not reproduced in that file-only run.
- Regression reproduction: `npm test -- tests/i18n.test.ts -t "scheduled-cleanup category"`
  — exit 1 before the fix; the `orphan-keys` and `tool-output` cases threw
  `TypeError: Cannot read properties of undefined (reading '1')`.
- After the fix, the same focused command passed 5 cases; full
  `npm test -- tests/i18n.test.ts` passed 28 tests.
- `npm test -- --maxWorkers=1` — exit 0, 43 files passed; 484 tests passed,
  1 skipped (485 total).
- `npm run typecheck` — exit 0.
- `npm run build:gui` — exit 0; Vite built the final
  `dist/gui-experimental.cjs` (369.42 kB, 101.08 kB gzip).
- No Desktop or installed-host validation was performed.

## Final checkpoint

- [x] Local source and automated acceptance criteria have evidence.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining Desktop validation and install/commit/publish boundaries are
  recorded.

**Completion evidence:**

- Local source completion is supported by the automated evidence above.
  Desktop validation remains explicitly unverified; this is not a claim of
  full visual/runtime verification. No install, commit, publish, or push was
  performed.

## Post-closeout follow-up — prompt tag-filter parity (2026-12-17)

- Shared the tag selector and its non-empty “All tags” value encoding between
  reusable and scheduled prompts, aligned the localized selector labels, and
  centralized right-aligned responsive filter layout.
- Owner confirmed that the dropdowns should share presentation and behavior,
  while each keeps the tags belonging to its own collection.
- Regression reproduction: `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts`
  — exit 1 before the fix; the shared codec was missing, scheduled prompt
  markup/layout did not match the reusable selector, and pt-BR labels differed.
- `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts`
  — exit 0, 3 files / 85 tests passed.
- `npm run typecheck` — exit 0.
- `npm test -- --maxWorkers=1` — exit 0, 51 files passed; 586 tests passed,
  1 skipped (587 total).
- `npm run build:gui` — exit 0; Vite built `dist/gui-experimental.cjs`
  (460.77 kB, 128.02 kB gzip).
- `git diff --check` — exit 0.
- Desktop verification remains unperformed. Owner validation: open both prompt
  panels, confirm “All tags” is visible while each selector is closed, the
  selectors align at the right edge, and the controls stack in a narrow panel.

## Post-closeout follow-up — provider quota footer anchoring (2026-12-17)

- The quota tab content frame now fills its host-provided height in both the
  side panel and ComposerPill panel. The account body remains the scroll owner;
  the header and status/action footer do not shrink with collapsed groups.
- Regression reproduction: `npm test -- tests/provider-usage-ui-adoption.test.ts -t "quota dashboard stretches"`
  — exit 1 before the fix; the quota frame lacked the flex-column layout.
- `npm test -- tests/provider-usage-ui-adoption.test.ts tests/update-014-provider-groups.test.ts tests/provider-usage-layout.test.ts`
  — exit 0, 3 files / 25 tests passed.
- `npm test -- --maxWorkers=1` — exit 0, 54 files passed; 604 tests passed,
  1 skipped (605 total).
- `npm run typecheck` — exit 0.
- `npm run build:gui` — exit 0; Vite built `dist/gui-experimental.cjs`
  (484.83 kB, 135.09 kB gzip).
- `git diff --check` — exit 0.
- Desktop rendering remains unverified. Owner validation: open the quota
  panel, expand/collapse **Em uso**, and confirm only the account scroller
  changes height while the status/actions remain at the panel bottom.

## Post-closeout follow-up — quota heading parity (2026-12-17)

- Matched the Cotas header to detailed usage: shared title/subtitle treatment,
  neutral panel surface, muted divider, centered header contents, and 14px
  inset; removed the distinct background band.
- Regression reproduction: `npm test -- tests/provider-usage-ui-adoption.test.ts -t "quota heading uses the detailed-usage"`
  — exit 1 before the fix because `.codex-header` had a separate surface
  background and misaligned header treatment.
- `npm test -- tests/provider-usage-ui-adoption.test.ts tests/provider-usage-layout.test.ts tests/update-014-provider-groups.test.ts`
  — exit 0, 3 files / 26 tests passed.
- `npm test -- --maxWorkers=1` — exit 0, 54 files passed; 605 tests passed,
  1 skipped (606 total).
- `npm run typecheck` — exit 0.
- `npm run build:gui` — exit 0; Vite built `dist/gui-experimental.cjs`
  (484.77 kB, 135.09 kB gzip).
- `git diff --check` — exit 0.
- Desktop screenshot comparison remains unverified.
