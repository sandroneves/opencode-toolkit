# Update Plan — 014: Side Panel, Prompt Surfaces, and Provider Panel Polish

## Update status

- **ID:** `014`
- **Status:** `completed`
- **Created:** `2026-12-16`
- **Last updated:** `2026-12-17`
- **Situation:** Local implementation and automated closeout are complete.
  Post-closeout fixes addressed the storage-cleanup translation crash,
  reusable/scheduled tag-filter parity, and provider quota-footer anchoring;
  automated checks pass. The earlier default parallel suite had four
  quota-adapter timeouts, not reproduced in isolation or with one worker.
  Desktop rendering and interaction remain unverified. The Update 013 chat
  remains untouched.
- **Next action:** The owner may run the Desktop validation cases in
  `execution.md`, including the scheduled and reusable tag filters and the
  scheduled-cleanup category labels and the provider footer after collapsing
  groups; installation, commit, publishing, and push were not performed.
- **Dedicated session title:** `Atualização 014 - Painéis, Prompts e Provedor - Concluída`
  (use the [label for the current status](../README.md#dedicated-session-title);
  this is the dedicated 014 chat only — never rename the 013 chat)
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [013 — OpenCode Storage Monitor and
  Cleanup](013-opencode-storage-monitor-cleanup/plan.md) (context origin;
  closed `completed` for local source scope). Provider tab alignment was
  previously scoped in Update 011; this update extends the same treatment
  to side-panel tab titles (owner reports it was not fully attended).

**Status rule:** Keep the update `pending` throughout planning, including
discovery, feasibility analysis, drafting, review, and plan approval.
Use **Situation** to describe the current planning activity. Move to
`in_progress` only when authorized execution work actually begins. Synchronize
the registry, plan, and history when the status changes.

Follow the [implementation gate](../README.md#planning-and-implementation-gate).

## 1. Request, proposal, and scope

### Request and context

Owner requests (2026-12-16, migrated verbatim in substance from the 013
chat kickoff message):

1. **Provider launcher count.** In the right-side expandable panel area
   (the strip with entries like Review/Browser/Terminal), next to the
   provider quotas/usage entry ("Cotas e Uso do provedor"), show the number
   of connected accounts, in the same format as the Scheduled Prompts and
   Reusable Prompts launcher rows.
2. **Rename the header menu button.** Change the session-header menu button
   label from "Actions" ("Ações") to "Toolkit", so it is obvious the button
   comes from this plugin.
3. **Side-panel tab titles left-aligned with icon.** Toolkit section titles
   in the right-side multi-window strip should be left-aligned with the icon
   on the left, like browser new-tab entries. (Previously requested in
   another update; owner reports it was not attended.)
4. **Reusable Prompts filters stay pinned.** When the right panel is widened,
   the tags filter must stay at the right edge and the search field should
   expand instead. Today, past a certain width, the tags dropdown drifts
   left with the search field leaving dead space on its right.
5. **Search + tag filter for Scheduled Prompts.** Enable the same
   search-by-title and tag filtering in Scheduled Prompts, using the same
   design/model as Reusable Prompts, including tags on scheduled prompts.
6. **Standardize modal/panel spacing.** Scheduled and Reusable prompt
   surfaces are not identically spaced (top/left/right); align them.
7. **Provider panel polish.** (a) Remove the icons from section titles,
   keeping only the tab icons (the tab icon itself is good). (b) The
   selected Cotas/Uso tab needs a visible selected state. (c) With many
   connected accounts, add collapsible groups: one for accounts currently
   in use (the green-check/active ones), expanded/collapsed via a chevron;
   and one group per provider containing its connected accounts, also
   collapsible.

### Objective

Make the Toolkit's right-side panel entries, prompt surfaces, and provider
panel read as one consistent, left-aligned, scannable system: counts on
launchers, a recognizable "Toolkit" header button, icon+title panel tabs,
pinned filters that grow correctly, scheduled prompts with search/tags at
parity with reusable prompts, uniform panel padding, and a provider panel
with clear tab selection and collapsible account groups.

### Scope

- Included (tasks in `execution.md`):
  - `014-03` provider launcher account count (all accounts, unfiltered).
  - `014-04` session-header menu label "Actions" → "Toolkit" (all locales;
    compact icon trigger unchanged).
  - `014-05` side-panel `PanelTab.label` renderers (icon left + title,
    left-aligned) for provider-usage, scheduled-prompts, and
    reusable-prompts tabs, with stable tab objects; DESIGN.md note.
  - `014-06` reusable filters layout: search grows, tags pinned right at
    wide widths; existing narrow-container stacking preserved.
  - `014-07` scheduled prompts parity: `tags` on the task model
    (backward-compatible), tags editor field, panel search-by-title/prompt
    + tag filter mirroring Reusable Prompts, filtered-count text; launcher
    count stays the unfiltered total.
  - `014-08` spacing standardization between scheduled and reusable prompt
    panels (same root padding and header spacing tokens from the shared
    prompt surfaces).
  - `014-09` provider panel: remove section-title icons (keep tab icons),
    strengthen the selected-tab visual state within host tokens, preserve
    the existing tab keyboard pattern.
  - `014-10` provider accounts collapsible groups: "In use" group +
    per-provider groups, chevron toggles with `aria-expanded`, sane
    defaults (In use open, providers closed), counts in headers. Pure
    grouping function unit-tested; account cards unchanged.
- Excluded:
  - Any host-owned chrome changes beyond what the pinned GUI declarations
    allow (e.g. if the host tab strip ignores label alignment, that part is
    recorded as host-bound with evidence instead of CSS hacks on host
    internals — see DESIGN.md forbidden patterns).
  - New scheduled-prompt execution semantics; tags are organizational only.
  - Changing provider quota/clone/failover behavior; grouping is display-only.
  - Storage work from Update 013 (closed) beyond reusing its patterns.
  - Installing, publishing, committing, or reloading the Desktop host as
    part of planning.

## 2. Procedure, conditions, and authorization

- Required approvals:
  - Owner approval of this plan before implementation.
  - Explicit owner authorization to implement, recorded in `history.md`
    (in the dedicated 014 chat, not the 013 chat).
- Implementation gate: **Open** — `014-02` is complete and the owner
  authorized the planned local implementation on 2026-12-16.
- Operations explicitly covered by the request:
  - Creating these update records and migrating kickoff context into the
    dedicated 014 chat.
  - Read-only inspection of Toolkit/host sources for the plan.
  - Local implementation, tests, documentation updates, and local GUI build
    for the approved tasks in this plan.
- Operations requiring separate approval:
  - Installing/publishing the updated plugin, committing, or pushing.
- Preconditions, environments, and rollback constraints:
  - UI work follows `DESIGN.md` (read before changing UI): host controls
    first, confirmed theme tokens only, no new local palettes/fonts,
    complete tab keyboard pattern preserved, all strings localized.
  - Scheduled-task `tags` addition must be backward-compatible: legacy
    stored records without `tags` normalize to `[]` and keep scheduling
    (pattern: `scheduledTaskStorage` in
    `src/scheduled-prompts/main.ts` keeps incompatible records unscheduled
    rather than dropping them — new field must not make old records
    incompatible).
  - Rollback: each change is UI/model-additive; reverting the tags field
    leaves stored tags inert.

## 3. Analysis and decisions

### Current state and affected contracts

- **Launchers.** Scheduled (`src/scheduled-prompts/ui/register.tsx:123`)
  and reusable (`src/reusable-prompts/ui/register.tsx:191`) launchers pass
  `description: () => promptCountLabel(locale, count)` (all records,
  unfiltered) via the shared `promptPanelLauncher`
  (`src/ui/prompt-panel-launcher.ts`, description is a getter). The
  provider launcher (`src/gui.tsx:858`) passes **no description** — item 1
  is adding one fed by `usage()?.accounts.length`, with a localized account
  unit (not the prompt-specific singular/plural copy).
- **Header button.** The "Actions" button is Toolkit's own `ui.Menu` in the
  `session.header` slot (`src/gui.tsx:979-1016`),
  `label={t("menu.sessionActions")}`, `trigger` button (or icon when
  compact). Renaming = changing the `menu.sessionActions` catalog strings
  to `Toolkit` in every locale (the word is invariant). Check i18n/runtime
  tests that may assert the current label.
- **Panel tabs.** All three panels register tabs as plain
  `{ id, title, fallback: false }` objects (provider:
  `src/gui.tsx:840`; scheduled: `register.tsx:120`; reusable:
  `register.tsx:188`). The pinned `PanelTab` contract
  (`registries.d.ts:164`) supports an optional `label(state)` renderer
  with reactive `active`/`preview`/`session`, and warns to return the
  same object while unchanged. Item 3 = stable tab objects with `label`
  rendering host `Icon` (quota / clock / file-document, matching the
  launchers) + title in a left-aligned flex row (`width:100%`,
  `justify-content:flex-start`, `text-align:left`).
- **Reusable filters.** `.reusable-prompts-filters` is
  `grid-template-columns: minmax(0,7fr) minmax(0,3fr)` with children
  `width:100%` (`reusable-prompts.css:43`), collapsing to one column under
  `@container (max-width:460px)`. The host Select's intrinsic max-width is
  the likely cause of the right-side gap at wide widths. Fix direction:
  flex row — search `flex:1 1 auto; min-width:0`, tags
  `flex:0 1 220px; min-width:140px; margin-left:auto` (right-pinned),
  keeping the narrow stacking behavior.
- **Scheduled prompts.** `ScheduledTask` (`types.ts:14`) has **no `tags`**
  field; panel (`panel.tsx`) has no search/filter UI; editor
  (`editor.tsx`) has no tags input. Reusable pattern to mirror:
  `PromptRecord.tags`, manager filter row (`manager.tsx:108`), tag chip
  editor (`manager.tsx:187-282`), filtered-count line
  (`manager.tsx:94`), `library.ts` filtering logic. Scheduled storage
  schema lives in `main.ts`/`contract.ts` — adding optional `tags`
  must keep legacy records schedulable.
- **Panel spacing.** Reusable root `.reusable-prompts { padding:12px }`
  (fixed). Scheduled root uses `padding: clamp(12px, 4%, 16px)`
  (`scheduled-prompts.css:9`) — the visible divergence. Standardize both
  roots and header spacing on the shared prompt-surfaces rhythm
  (DESIGN.md §3.3: 4 px-based spacing tokens; feature root-scoped).
- **Provider panel.** Tabs are native `<button role="tab">` with icon +
  label (`panel.tsx`), full keyboard pattern already implemented
  (roving tabindex, arrows/Home/End). Selected state CSS exists
  (`.codex-panel-tab-active`: accent text + 2px accent bottom border,
  `dashboard.css:635`) but is subtle at panel zoom. Title icons in the
  provider views are separate sites, not one section-title component
  (corrected by `014-02`): the Dashboard header renders a large
  `props.icon` beside "Cotas por provedor" (`dashboard.tsx:113-119`), the
  analytics header renders the same icon beside "Uso detalhado"
  (`analytics-view.tsx:161-164`), and each `WindowCard` renders a small
  clock/calendar icon beside its per-window title
  (`dashboard.tsx:430,465-467`). Item 7a targets the two view-header
  icons; the documented default is to keep the per-window clock/calendar
  icons because they distinguish the 5-hour/weekly windows. The owner
  authorized implementation without overriding that default. Keep the `PanelTabs` icons (`speed-test`,
  `window-analytics`, `panel.tsx:51,68`). Accounts render as a flat
  `<For each={accounts()}>` (`dashboard.tsx:198`); the in-use flag is
  already computed for `AccountCard`'s "Em uso" badge (`:323`) and the
  selection (`bestID()`).

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Provider launcher description = localized connected-account count (all accounts) | Show only active count; show provider count; reuse prompt-specific count text | Mirrors scheduled/reusable launcher format while preserving the correct account unit. Owner asked for "quantidade de contas conectadas". |
| Rename via catalog strings `menu.sessionActions` → `Toolkit` in all locales | New i18n key; custom button | Smallest change; key name stays stable for tests/types. Compact (icon-only) header unchanged. |
| Panel tabs: stable objects + `label(state)` with host Icon + title, left-aligned flex | Title-string only (status quo); CSS targeting host tab strip | Declaration-supported path; no host-internal CSS (DESIGN.md forbids relying on host internals). If the host strip still centers content, record as host-bound after owner visual check. |
| Reusable filters: flex with search growing and tags right-pinned (140–220 px) | Keep grid but change ratios; fixed-width both | Ratios still let the host Select's intrinsic max-width strand it left-of-column at wide widths. Flex + `margin-left:auto` pins the right edge at every width. |
| Scheduled tags: optional `tags?: string[]`, legacy ⇒ `[]`; editor mirrors reusable chip input (simplified if needed) | Derive tags from prompt text; separate tag store | Owner explicitly wants tags on scheduled prompts. Optional field keeps old records schedulable; storage schema change is additive. |
| Scheduled filtering is client-side over the already-loaded task list (title + prompt text search; single-tag select like reusable) | Server-side query; multi-tag AND/OR | Panel already loads all tasks; mirrors reusable exactly. Launcher/toolbar counts stay unfiltered totals; filtered count shown separately. |
| Spacing standard: both panel roots `padding:12px`, headers aligned to shared rhythm | Leave clamp in scheduled | The clamp is the divergence the owner sees. 12 px matches reusable and DESIGN.md spacing rhythm. |
| Provider grouping: "In use" group (active/best accounts) + per-provider groups (all their accounts), duplicates allowed across the two views; defaults: In use open, providers closed | Providers only; In use replaces provider groups; exclude active from provider groups | Literal reading of the request. Duplication is intentional (shortcut group vs full inventory); headers carry counts so it reads clearly. Owner may correct at approval. |
| Selected tab: strengthen with background layer token + accent underline retained; keep `aria-selected` and keyboard pattern | Color-only change | Background + underline survives zoom/themes better than text color alone; uses confirmed host tokens only. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Host tab strip may not honor label alignment (host-owned rendering) | Item 3 partially impossible from the plugin | Use the declared `label(state)` API only; no host-internal CSS. `014-02` confirms declaration surface; owner Desktop visual check is the gate. If host-bound, record limitation in execution/DESIGN.md. |
| Returning new `PanelTab` objects each `list()` re-renders labels (declaration warning) | Flicker/perf regression in the strip | Hoist stable tab objects per panel (provider already does); scheduled/reusable currently inline objects — fix as part of `014-03`. |
| Scheduled `tags` schema change could make legacy records "incompatible" and unschedule them (existing storage policy keeps incompatible records unscheduled) | Silent loss of scheduled prompts | Additive optional field with default `[]` in normalize + storage schema; regression test: legacy fixture without `tags` still loads and schedules. |
| Renaming `menu.sessionActions` strings breaks tests asserting "Actions"/"Ações" | Test failures in i18n/runtime suites | Update assertions deliberately; search tests for the old strings during `014-04`. |
| Grouping duplicates the active account (In use + its provider group) | Confusion about totals | Headers show per-group counts; In use title makes the shortcut nature explicit. Owner decision noted above; revisit only if owner asks. |
| Wide-panel filter fix interacts with pinned host Select max-widths | Tags still not flush right at some widths | Flex pinning + `justify-self`/margin auto tested at container widths via existing CSS-source test patterns; final proof is owner Desktop widening check. |
| Tab selected-state strengthening hurts contrast in some themes | A11y regression | Confirmed tokens only (`--v2-background-bg-layer-02`, accent); no literal fallbacks (DESIGN.md). Owner checks light/dark in validation cases. |
| Cotas/Uso tab strip plus refresh action may exceed a very narrow panel or high zoom | Internal tabs could be clipped by the panel's overflow boundary | Verify narrow-width and zoom behavior in Desktop before attempting any layout adjustment; do not target host internals speculatively. |

### Open questions

- **Q1 (014-02, non-blocking for plan approval):** Does the host tab strip
  left-align custom `label` content as-is, or does the trigger center it?
  Owner: builder verifies declaration + owner visual gate in `014-03`.
- **Q2 (014-03):** Exact host icon names for the three tabs beyond the
  launcher icons already used (quota/clock/file-document are the current
  launcher icons — reuse them for one consistent identity).
- **Q3 (014-10):** Should provider groups be closed by default even when a
  provider has a single account? Default: yes (uniform), owner may correct.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 0 — Recon verification in dedicated chat | `014-02` | Findings in §3 re-verified against source (tab label API, dashboard section-title usages, scheduled core/editor/storage touchpoints, CSS test patterns); gaps recorded before implementation. |
| 1 — Launchers, header button, panel tabs | `014-03`, `014-04`, `014-05` | Provider launcher shows a localized connected-account count; header label is "Toolkit"; stable `PanelTab.label` objects provide icon-left/title-left content. Host-rendered alignment remains Desktop-unverified. |
| 2 — Prompt surfaces parity | `014-06`, `014-07`, `014-08` | Reusable filters use the right-pinned flex layout; scheduled prompts gain tags + search/tag filtering with legacy compatibility; panel padding/gap declarations match. Rendered layout remains Desktop-unverified. |
| 3 — Provider panel | `014-09`, `014-10` | Section-title icons removed (tab and window icons retained); selected state strengthened; accounts grouped under collapsible "In use" + per-provider groups with counts and host chevrons. Desktop appearance/interaction remains unverified. |
| 4 — Closeout | `014-11` | README/DESIGN.md synced; full automated suite, typecheck, and GUI build pass; Desktop validation is explicitly recorded as unverified. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/gui.tsx` | Provider launcher: factory reads `usage()?.accounts.length`, passes a localized connected-account count description. Header menu: catalog label change only. Provider `PanelTab`: add `label` renderer (quota icon + title), keep stable object. | Depends on `promptPanelLauncher` description getter (already supports reactive count via factory re-invocation, as scheduled/reusable rely on). |
| `src/i18n.ts` | `menu.sessionActions` → `Toolkit` in all 9 locale strings; add localized connected-account count and scheduled search/tag/filter/editor strings in all 9 locales. Provider groups reuse the existing localized `"Em uso"` string and provider names with counts. | Existing catalog tests must pass; update any assertions on the old label. |
| `src/scheduled-prompts/ui/register.tsx`, `src/reusable-prompts/ui/register.tsx` | Hoist stable `PanelTab` objects; add `label(state)` (clock / file-document icons). | Host declaration: same object while unchanged. |
| `src/reusable-prompts/ui/reusable-prompts.css` | Filters: grid → flex (`search flex:1`, tags `flex:0 1 220px; min-width:140px; margin-left:auto`); narrow container stacking preserved. | CSS-source tests in the repo's adoption-test style assert the pinned rules. |
| `src/scheduled-prompts/types.ts`, `core.ts`, `contract.ts`, `main.ts` | Additive `tags?: string[]` on task + input; normalize defaults `[]`; storage schema accepts legacy records. | Backward-compatible; legacy scheduled records must keep scheduling (regression test). |
| `src/scheduled-prompts/ui/editor.tsx`, `panel.tsx`, `scheduled-prompts.css` | Tags chip/input in editor (mirror reusable); search input + tag select row in panel (mirror reusable classes/semantics); client-side filter (title/prompt/tags) with filtered-count text; root padding → `12px` to match reusable. | Reuse shared prompt-surface classes where they exist; keep count semantics (toolbar/launcher = total). |
| `src/reusable-prompts/ui/reusable-prompts.css` (spacing pass) | Align header/root spacing tokens with scheduled after `014-08` (single source: both roots `12px`). | DESIGN.md §3.3 rhythm; no global `:root` writes. |
| `src/provider-usage/ui/dashboard.tsx`, `analytics-view.tsx`, `format.ts`, `dashboard.css` | Remove icons from the Dashboard/analytics view headers (keep `PanelTabs` and per-window icons); strengthen `.codex-panel-tab-active` (background token); accounts grouping: pure `groupAccounts` helper + collapsible group headers (chevron rotation, `aria-expanded`, counts) wrapping the existing `AccountCard` list. | Keyboard tab pattern untouched. `AccountCard` props/behavior unchanged. |
| `tests/*` | Launcher/label assertions where patterns exist; grouping + scheduled-filter pure-function tests; legacy-tags regression; CSS-source assertions for filter pinning and tab states following existing adoption tests. | `npm test`, `npm run typecheck`, `npm run build:gui` per task. |
| `DESIGN.md`, `README.md` | Document panel-tab label pattern + any exception if host-bound; README: scheduled search/tags note. | Only if behavior/exception actually changes. |

## 6. Completion boundary

- Required criteria:
  - All seven owner items demonstrably addressed or explicitly recorded as
    implemented in local source; item 3 uses the declared `PanelTab.label`
    API, but host-rendered alignment is unverified and is not claimed as
    host-bound.
  - Scheduled legacy records without `tags` still load and schedule
    (regression test).
  - Automated checks green; owner Desktop validation cases recorded per
    task as user-reported or unverified — never upgraded.
- Required verification: `npm test`, `npm run typecheck`,
  `npm run build:gui` recorded per task in `execution.md`; manual Desktop
  cases listed separately (wide-panel filter behavior, tab alignment,
  selected-tab visibility in both themes, grouping collapse/expand).
- Documentation to update: `DESIGN.md` (tab-label pattern/exceptions if
  any), `README.md` (scheduled search/tags), update records + registry on
  status changes.
- Rollback or cutover boundary: local source only until owner separately
  authorizes install/commit. Each item reverts independently; stored
  scheduled `tags` become inert if the field is removed.
- Conditions for `completed`: all phase checkpoints in `execution.md` have
  evidence; local-scope completion with unverified Desktop validation is
  acceptable per precedent but must never be described as fully verified.
  If stopped early, use `cancelled` and record gaps.
