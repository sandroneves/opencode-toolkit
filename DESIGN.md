# OpenCode Toolkit Design System

**Status:** Normative visual guidance for Toolkit-owned UI. Shared prompt
compositions have a scoped stylesheet; the general alias inventory below is
not a promise that those aliases exist across the Toolkit.

## 1. Scope and source of truth

This system covers every first-party Toolkit interface rendered inside the
OpenCode app: the session Actions menu contribution, provider quotas and
analytics, scheduled prompts, reusable prompts, dialogs, side panels, and
Settings pages. “App UI” here means the Toolkit’s surfaces inside the app; it
does not redefine OpenCode’s own navigation, chrome, or global design system.

The OpenCode host owns the theme, typography, and native controls. Use its GUI
components and theme values wherever possible, and make any Toolkit-only
styling adapt to the current host theme. The pinned local GUI contract is
`@opencode/plugin` 2.5.1. Its declarations document component APIs, but do not
provide an exhaustive CSS theme-token registry or a complete text-size scale.
Existing use of a CSS variable in this repository is evidence of consumption,
not proof that every host version and theme defines it.

The Toolkit’s identity remains governed by
[`docs/brand-guidelines.md`](docs/brand-guidelines.md). It is a quiet,
independent community plugin, not an official OpenCode product. Keep the mark
and coral accent modest; in embedded UI, prefer the host’s monochrome icon,
colors, and fonts. Do not use the brand coral as a status color or introduce a
separate font or functional palette.

The canonical inventory below describes implementation. The historical static
audit is separate and does not establish the current rendered result. For
Desktop evidence and outstanding checks see
[Update 010](docs/updates/010-prompt-surfaces-project-picker/execution.md).

## 2. Design principles

1. **Host first:** use `ctx.ui` and host theme values instead of recreating
   controls, typography, or the theme.
2. **Quiet, task-focused hierarchy:** keep the feature content primary; use
   borders and host surface layers rather than decorative effects or nested
   cards.
3. **Readable at panel density:** compact layouts may reduce whitespace, not
   the legibility or discoverability of essential information.
4. **State is explicit:** distinguish loading, empty, error, stale, partial,
   success, and disabled states with text or an accessible name as well as
   color.
5. **Accessible and localizable by default:** keyboard use, focus, translated
   names, long strings, zoom, and reduced motion are part of component design.

## 3. Foundations

### 3.1 Color and semantic aliases

The following aliases are **proposed local naming guidance**, not variables
that already exist in Toolkit CSS. Their host mappings are confirmed in the
OpenCode `v2.5.1` theme source, which declares the semantic variables for light
and dark modes. This is version-matched source evidence, not a guarantee about
every custom theme or a rendered Desktop appearance. Keep any local aliases
scoped to a Toolkit feature root; do not write them to global `:root`.

Reference: [OpenCode `v2.5.1` semantic theme tokens](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/ui/src/styles/tokens/theme.css).

| Proposed semantic alias | Confirmed OpenCode `v2.5.1` host variable | Intended use |
|---|---|---|
| `--toolkit-text-primary` | `--v2-text-text-base` | Main content and headings |
| `--toolkit-text-secondary` | `--v2-text-text-muted` | Supporting labels and descriptions |
| `--toolkit-text-tertiary` | `--v2-text-text-faint` | Nonessential metadata only |
| `--toolkit-text-accent` | `--v2-text-text-accent` | Host accent emphasis and focus |
| `--toolkit-icon-accent` | `--v2-icon-icon-accent` | Accent icon, where appropriate |
| `--toolkit-surface-panel` | `--v2-background-bg-layer-01` | Panel-level custom surface |
| `--toolkit-surface-card` | `--v2-background-bg-layer-02` | Custom card or inset content |
| `--toolkit-surface-raised` | `--v2-background-bg-layer-03` | Raised/hovered custom surface |
| `--toolkit-border-subtle` | `--v2-border-border-muted` | Dividers and custom outlines |
| `--toolkit-border-strong` | `--v2-border-border-strong` | Hover or emphasized outline |
| `--toolkit-state-success` | `--v2-state-fg-success` | Success text/icon |
| `--toolkit-state-warning` | `--v2-state-fg-warning` | Warning text/icon |
| `--toolkit-state-danger` | `--v2-state-fg-danger` | Error/destructive text/icon |

Do **not** use `--v2-text-text-weak`: it appears in two Toolkit stylesheets but
is not declared by the version-matched OpenCode `v2.5.1` theme source. Do not
add literal color fallbacks to make a missing theme token appear to work. If a
token is unavailable, use a confirmed host token or raise the compatibility
gap.

Use success, warning, and danger only for those meanings. Do not use status
colors as arbitrary chart-series colors. For data visualizations, prefer a
host-supported chart palette after it is verified. If one is unavailable, use
the accent plus labels, ordering, and non-color distinctions; verify contrast
and distinguishability in both themes before introducing additional colors.

### 3.2 Typography and data

- Inherit the OpenCode host’s font family, text styles, and theme behavior.
  Do not load Geist or another brand font solely for embedded Toolkit UI.
- Use semantic hierarchy (page/section heading, body, field label, supporting
  text) rather than assigning unrelated pixel sizes per feature.
- Avoid custom body-size overrides where host components or inherited styles
  can provide the correct scale. Current styles include 9–12 px text; keep
  information that users need to understand or act on out of sub-12 px text.
  A sub-12 px chart axis is an exception only when its values also have an
  accessible equivalent, such as a readable table or summary.
- The pinned GUI API defines icon sizes of 14, 16, and 20 px and semantic
  button sizes (`small`, `normal`, `large`); these are component contracts, not
  evidence of a host text-size scale. Do not infer text sizes from them.
- Use tabular numerals for aligned metrics, counts, currency, and timestamps.
  Use the host’s monospace treatment only where code or a technical identifier
  benefits from it.

### 3.3 Spacing, shape, and surfaces

Where the host does not provide a suitable layout primitive, use a consistent
4 px rhythm:

| Proposed local spacing token | Value | Typical use |
|---|---:|---|
| `--toolkit-space-1` | 4 px | Icon/label or compact item gap |
| `--toolkit-space-2` | 8 px | Related controls and list rows |
| `--toolkit-space-3` | 12 px | Compact panel/card padding |
| `--toolkit-space-4` | 16 px | Comfortable panel inset or section gap |
| `--toolkit-space-5` | 20 px | Separation between major groups |
| `--toolkit-space-6` | 24 px | Major section spacing |
| `--toolkit-space-8` | 32 px | Rare, broad separation |

These are proposed tokens, not current CSS. Prefer host control sizing over
setting custom control heights or padding. For custom UI only, use a consistent
8 px card radius and subtle border; keep controls host-rendered. Use the host’s
surface layers for depth, avoid stacked card-in-card containers, and do not add
shadows unless a host pattern requires them.

### 3.4 Icons and actions

- Use `ctx.ui.Icon` with supported host icon names; do not redraw host icons.
- Use `ctx.ui.IconButton` for icon-only actions and provide a translated
  `label`. Add a host tooltip where the action would otherwise be unclear.
- Use `ctx.ui.Button` for text actions. Use `contrast` for the primary action
  in a form/dialog, `neutral` for secondary actions, `danger` for destructive
  actions, and `ghost`/`ghost-muted` for toolbar actions.
- Use `small` only for genuinely dense rows; use the host’s normal size by
  default. Do not style primary actions differently from one feature to
  another.
- Icons supplement labels; they do not carry status or action meaning alone.

## 4. Component and surface specifications

| Surface/component | Standard |
|---|---|
| **Session Actions/menu** | Compose with `ctx.ui.Menu`/host menu items. The session-header trigger is labeled **Toolkit** to identify the plugin; keep menu items localized, concise, and ordered by task frequency. Do not recreate the host trigger or menu interaction. |
| **Side panel** | Use the host panel contribution and its available width and height. Apply container-based adaptation because a panel can be narrow or short even when the app viewport is wide. Keep one clear title/header; do not duplicate host chrome. Scheduled and reusable prompts use [`promptPanelLauncher`](src/ui/prompt-panel-launcher.ts) to expose their existing tabs in the native launcher and `+` menu. Provider usage exposes its complete Cotas/Uso experience in a native side panel from the Toolkit session menu, that launcher/`+`, and a dedicated keyboard shortcut; keep the ComposerPill popover independent, use unique IDs when both surfaces are mounted, and scope side-panel sizing to its wrapper. On both quota surfaces, fill the host-provided height with internal scrolling and keep the status/action footer anchored at the panel bottom outside the scrolling account area. Cotas and detailed usage share a neutral title/subtitle header and muted divider without a separate header-color band. The shared refresh action stays trailing and vertically centered in the tab row on both surfaces. Tabs use stable `PanelTab` objects and custom labels with a small leading host icon before each localized title; rely on the declared host API rather than CSS targeting host internals. Native launcher rows may show a localized total in the muted secondary description; count all connected accounts or prompts, not filtered results, and keep the count current after changes. |
| **Settings page** | Register through the host Settings API and use `ctx.ui.SettingsLayout` for title and description. Use host controls for Settings rows where available. |
| **Storage** | Keep the inventory, retention rules and scheduled history collapsed initially. Place guidance inside the relevant block. Use separate host dialogs for review and backup with actions in native footers. Distinguish occupied, eligible, selected and removed sizes. Use a labeled `ctx.ui.TextInput` for the backup folder and validate the destination server-side. |
| **Dialog and confirmation** | Open with the host dialog service and frame content in `ctx.ui.Dialog`; use `ctx.dialogs.confirm` for destructive confirmation. Avoid browser-native `window.confirm`, which escapes the host visual and interaction system. |
| **Buttons** | Follow the action variants above. Keep one primary action per local form/dialog; place cancel/secondary actions consistently. Show a busy/disabled state while an action is pending and prevent duplicate submissions. |
| **Fields and forms** | Prefer `ctx.ui.TextInput` for one-line text, `ctx.ui.Select` for ordinary choice lists, and the host switch for booleans. A native textarea remains appropriate for multiline content; native date/time inputs or a native grouped select may remain when the host has no equivalent that preserves the required semantics. Label every field and associate errors with it. |
| **Tabs** | If a host tab primitive is unavailable, implement the complete tab keyboard pattern: one tab stop in the tab list, Left/Right Arrow navigation (Home/End where supported), selected state and panel association, and focus/selection kept in sync. A role declaration plus click handlers alone is insufficient. The provider Cotas/Uso tabs pair `aria-selected` with a visible host-surface background and accent underline. |
| **Card/list item** | Use a subtle host border and one surface layer. Keep hierarchy, status, metadata, and action positions consistent between features. Avoid accent rails as the only status indicator. |
| **Quota/analytics metrics** | Align numeric columns and use tabular numerals. Label units and ranges. Do not make a color-only chart. Keep data tables readable; horizontal scrolling is acceptable only when the table remains usable and its overflow is apparent. Group accounts under an expanded-by-default **In use** group and collapsed-by-default per-provider groups; expose each toggle's expanded state, active accounts may appear in both views, and counts match each group's membership. Keep the existing 5-hour/weekly window icons beside their titles. |
| **Status/feedback** | Provide a concise text status or accessible announcement for loading, errors, stale data, and partial results. Pair an icon/color with text; preserve the last good data visibly when a refresh fails. |

### Canonical prompt compositions

| Pattern | Canonical implementation | Consumers and rules |
|---|---|---|
| Count and create | `PromptToolbar` and `PromptCreateButton` in [`prompt-surfaces.tsx`](src/ui/prompt-surfaces.tsx) | Scheduled and reusable management share the same 12 px root inset and gap rhythm. The count leads; the native contrast/normal create button trails. Do not repaint or resize it in a feature stylesheet. Launcher and toolbar counts remain totals separate from filtered results. |
| Card, action row and history | `PromptCard`, `PromptActions`, `promptCardActionSize`, `PromptDisclosure`, `PromptHistory` and [`prompt-surfaces.css`](src/ui/prompt-surfaces.css) | Share border, surface, spacing, wrapping and disclosure behavior. Card actions use the native compact button size; Edit is neutral and Delete is destructive. Scheduled retains status, execution metadata, fixed prompt label and conditional execution history. |
| Reusable card | [`prompt-card.tsx`](src/reusable-prompts/ui/prompt-card.tsx) | The side-panel manager and picker share title/tags, preview, disclosure, Edit/Delete, divider and expandable usage history including zero. Use is available only in chat-facing surfaces; disabled Use on those surfaces has a localized explanation. |
| Management facilities | [`manager.tsx`](src/reusable-prompts/ui/manager.tsx), [`library.ts`](src/reusable-prompts/ui/library.ts), [`panel.tsx`](src/scheduled-prompts/ui/panel.tsx), and shared [`PromptTagFilter`](src/ui/prompt-surfaces.tsx) / `.toolkit-prompt-filters` (`prompt-surfaces.css`) | Reusable prompts are managed in the right-side panel, opened from its native launcher or `Ctrl+Alt+U` while a conversation is open; search by title and filter by tag. Scheduled prompts add optional tags, search by title/prompt text, and filter by one tag. Both panels use the same localized tag selector, encode “All tags” with a non-empty option value so its selected label remains visible, and keep the selector right-aligned as search expands; stack the controls in narrow containers. Filtering is client-side and does not change total launcher/toolbar counts or scheduling semantics; legacy records without tags normalize to an empty list. |
| Search dialog | [`invocation.tsx`](src/reusable-prompts/ui/invocation.tsx) and [`invocation.css`](src/reusable-prompts/ui/invocation.css) | Host dialog with an accessible name and scoped hidden visual header. Full-width search comes first, then wrapping pressed-state chips and a single list. Do not emulate flat option semantics when cards contain their own controls. |

Use the scoped shared styles for card gaps, borders and disclosures; feature
styles are for genuine layout or domain needs. Style owned elements, not all
descendant `button`, `input` or `select` elements. Use confirmed host semantic
variables, inherited typography and host control variants. Do not introduce
literal color fallbacks, a parallel palette or `!important` to force parity.

Validate the scheduled panel count/button hierarchy, reusable card order and
composition between the side-panel manager and picker, and picker search-first
appearance against the references in [Update 010](docs/updates/010-prompt-surfaces-project-picker/corrective-scope.md).
Use both themes, a narrow window, long translated labels, zoom, keyboard and
focus, reduced motion, empty/retry states and destructive confirmation.
Capture evidence without user content. Source checks and synthetic renderer
results are not screenshots or proof that the installed Desktop renders the
same artifact.

### Documented native-control exceptions

Use a host control when its API preserves the required semantics. The following
controls remain native because the pinned host API does not provide an
equivalent or because native semantics are required:

| Control | Source | Reason |
|---|---|---|
| Prompt title `<input>` | `src/scheduled-prompts/ui/editor.tsx` | The host `Ui.TextInput` contract does not expose the form's native `required` and `maxLength` constraints; retain the browser-enforced validation and 120-character bound. |
| Grouped server/session `<select>` | `src/scheduled-prompts/ui/editor.tsx` | The host `Ui.Select` contract accepts a flat option list and cannot preserve the native `optgroup` relationship between server labels and session choices. |
| Interval `<input type="number">` | `src/scheduled-prompts/ui/editor.tsx` | The host `Ui.TextInput` does not support `number`, `min`, `max`, or `step`; retain native numeric validity for the 1–43,200 minute interval. |
| Local date/time `<input type="datetime-local">` | `src/scheduled-prompts/ui/editor.tsx` | The host has no date/time picker; retain the locale-aware native date/time control. |
| Prompt `<textarea>` | `src/scheduled-prompts/ui/editor.tsx` | The native multiline control is appropriate for long prompt content and preserves multiline editing semantics. |
| Provider analytics tab `<button>` elements | `src/provider-usage/ui/panel.tsx` | Native buttons implement the tablist's required roving focus, `aria-selected`, arrow-key navigation, and tab/panel association; the host Button does not expose the needed tab semantics. |
| Reusable prompt body `<textarea>` | `src/reusable-prompts/ui/manager.tsx` | Native multiline editing is appropriate for reusable prompt content. |
| Reusable prompt variable `<textarea>` | `src/reusable-prompts/ui/invocation.tsx` | Native multiline editing is appropriate for variable values supplied to prompts. |
| Prompt picker `<input type="search">` | `src/reusable-prompts/ui/invocation.tsx` | A native search field shares one borderless row with the host magnifier. Match the pinned compact project selector's spacing, autofocus, caret and focus-independent full-width hairline without adopting internal search slots. Forced-colors mode retains an explicit outline. |
| Prompt picker filter `<button>` elements | `src/reusable-prompts/ui/invocation.tsx` | Chips expose `aria-pressed`; the host button contract does not expose that toggle state. Cards themselves are not buttons. |
| Native `<details>` and dialog header suppression | `src/ui/prompt-surfaces.tsx`, `src/reusable-prompts/ui/invocation.css` | Native disclosure preserves keyboard semantics. The pinned host has no hide-heading prop; a picker-only header hook retains the accessible title and must be checked when the host version changes. |
| Meeting-capture settings/panel native controls | `src/meeting-capture/ui/settings.tsx`, `src/meeting-capture/ui/panel.tsx` | Presentational components receive data/callbacks only (no injected host `Ui`), so semantic native buttons/inputs/selects/textareas with labels are used; host-control parity requires extending the props with `ui` at wiring time (Update 015 integration debt, recorded in `docs/meeting-capture.md`). Prompt-reference `<select>` elements are the same exception until then. |

### Required component states

Specify and test these states wherever the component supports them:

- **Default / hover / pressed / selected:** host component behavior where
  available; clear selected state for custom tabs and filters.
- **Keyboard focus:** visible host focus treatment. Do not remove the outline
  without a replacement that is at least as visible.
- **Disabled / busy:** visibly unavailable, not color-only; prevent repeated
  activation while busy.
- **Loading:** host loader or a restrained skeleton with an accessible status.
  Motion must respect `prefers-reduced-motion`.
- **Empty:** explain what is absent and provide a relevant next action where
  one exists.
- **Error:** explain the failure and recovery action; use an alert/status
  semantic appropriate to whether the message is urgent.
- **Stale / partial:** distinguish outdated or incomplete data from a hard
  error and label it in text.
- **Success:** confirm the completed action without relying on a transient
  color or animation alone.

## 5. Accessibility, localization, and responsive behavior

- Target WCAG 2.2 AA practices where applicable to the embedded interface;
  this is a design requirement, not a claim of current conformance.
- Keep text contrast at 4.5:1 for ordinary text and 3:1 for large text and
  meaningful UI graphics/boundaries. Verify actual theme combinations rather
  than assuming a token name guarantees contrast.
- Preserve native keyboard behavior. For custom composites, implement their
  expected keyboard pattern and test focus entry, movement, activation, and
  exit.
- Localize all visible labels, tooltips, confirmation text, announcements, and
  accessible names. Never hard-code a user-facing `aria-label` or `title` in
  one language.
- Use semantic headings, labels, button types, roles, and relationships.
  Announce asynchronous status changes without repeatedly announcing every
  progress update.
- Respect `prefers-reduced-motion` across the entire feature surface, including
  skeleton pulses, quota/progress transitions, charts, and dialogs—not only
  the analytics subtree.
- Use `@container` for panel-local layout changes. Allow labels and translated
  strings to wrap; avoid fixed heights that clip content. Support text zoom
  and long localized labels.
- Horizontal table scrolling may be retained for dense analytics data, but
  must be tested at narrow panel widths and zoom. Keep an accessible table
  header and do not make scrolling the only way to discover critical status.

## 6. Historical static UI audit

### Method and evidence boundary

This is an earlier baseline, not an inventory of current defects; the canonical
inventory above takes precedence where the code has evolved. The audit reviewed
the first-party GUI source/styles and localization along
with the pinned GUI declarations in
`node_modules/@opencode/plugin/dist/gui/host-apis.d.ts` and
`node_modules/@opencode/plugin/dist/gui/registries.d.ts`.
Update 010 Task `010-15` (2026-12-14) subsequently removed the Scheduled Prompts
and Reusable Prompts Settings pages. The Settings findings below remain
historical observations, not current entry points. This audit did not run the
Desktop app, inspect rendered screenshots, measure contrast, or execute an
accessibility scanner. Severity describes source-level priority:
**P2** is a meaningful usability/accessibility/consistency risk; **P3** is
polish or follow-up verification.

### Surface inventory and findings

| Surface | Evidence and finding | Priority / disposition |
|---|---|---|
| **Global session Actions** | `src/gui.tsx` registers the session header contribution using `ctx.ui.Menu`, with host icons and localized menu labels. | **Strength:** keep this host-native pattern; no redesign finding. |
| **Composer quota pill and popover** | `src/gui.tsx` registers the `provider-usage` `ComposerPill` (`137–216`), with a quota summary, status tone, and a popover containing analytics and quota views. The pinned `@opencode/plugin` 2.5.1 registry contract says the host owns the pill and popover frame, placement, focus, and dismissal; Toolkit owns the content. | **P2:** audit the popover content against panel density, keyboard/focus behavior, and responsive constraints; do not duplicate host-owned framing. |
| **Bottom quota strip** | `src/gui.tsx:217–221, 447–469` contributes a `window.bottom` slot showing provider names, account labels, quota windows, and plan. This is separate from the composer pill and dashboard. | **P2:** verify the strip's density, narrow-window behavior, text/status semantics, and accessibility in Desktop; the source audit alone cannot establish its rendered fit. |
| **Move-session command and menus** | `src/gui.tsx:254–312` registers the session move command and opens the host `ctx.dialogs.select`; `:314–412` adds the session Actions menu and a `session.location.menu` submenu with loading, error, empty, and project choices. | **Strength:** host menu/dialog primitives and localized labels are used. **P3:** include both entry points and their asynchronous states in future rendered verification; the session-location submenu is distinct from the Actions menu. |
| **Provider quota dashboard** | `src/provider-usage/ui/dashboard.tsx` covers loading, error, empty, partial, stale, and account states and uses host `Button`, `Icon`, and `Loader` in several places. `dashboard.css` uses host theme variables and container queries. The footer's two custom icon buttons use fixed Portuguese `aria-label`/`title`. Local text includes 9–12 px sizes; state/chart styles also include literal hex values. | **P2:** localize accessible names; align custom controls and text hierarchy to the host; confirm token and color availability. **P2:** extend reduced-motion coverage to the entire quota dashboard (see below). |
| **Provider analytics** | `src/provider-usage/ui/analytics-view.tsx` and `dashboard.css` provide range/provider filters, metrics, charts, a detail table, and narrow-container rules. The detail table has a 570 px minimum width and horizontal overflow; chart/table labels include 9–10.5 px text. Reduced motion currently targets `.codex-analytics` only. | **P2:** preserve an accessible alternative for dense chart labels and verify legibility. **P3:** validate horizontal scrolling at narrow widths and zoom; do not remove it without preserving dense data access. |
| **Provider panel tabs** | `src/provider-usage/ui/panel.tsx` declares `tablist`, `tab`, `aria-selected`, controls, and panel relationships, but the shown interaction uses click handlers without arrow-key navigation or roving focus. | **P2:** complete the keyboard tab pattern or use a host tab component if one becomes available. |
| **Scheduled prompts panel/editor** | Original audit snapshot: `src/scheduled-prompts/ui/panel.tsx`, `editor.tsx`, and `scheduled-prompts.css` contained custom buttons and control styling, a native form editor, loading/error/empty/status UI, a 420 px container breakpoint, and reduced-motion rules. Task 010-15 later removed the Settings contribution; the panel uses the host confirmation service. | **Historical findings:** prefer host controls where compatible and maintain complete focus/reduced-motion behavior; review remaining items against the current side-panel implementation. |
| **Reusable prompts manager** | Original audit snapshot: `src/reusable-prompts/ui/manager.tsx`, `register.tsx`, and `reusable-prompts.css` provided a Settings/panel contribution, custom field/button/card styling, and host `ctx.dialogs.confirm` for deletion. Task 010-15 later removed the Settings contribution; the right-side panel is the sole management surface. | **Historical findings:** converge custom controls and type/density with scheduled prompts and host controls; review remaining items against the current side-panel implementation. |
| **Reusable prompt picker and variable form** | `src/reusable-prompts/ui/invocation.tsx`, `invocation.css`, and registration render feature-specific filters, prompt choices, variable entry, and status/error states inside the host dialog flow. These views style native controls locally; the stylesheet includes reduced-motion handling. | **P2:** prefer host controls when the API matches; preserve native textarea/other controls only for a documented semantic gap. Verify dialog focus and long-content behavior in Desktop. |
| **Settings integrations** | Scheduled and reusable prompt Settings pages were removed by Update 010 Task `010-15`; the prior prompt-specific Settings observations above are historical, not current entry points. | No prompt-management Settings integration remains. |
| **Shared theme and layout** | Feature stylesheets use host text, background, border, and state variables; custom panels use container queries. `--v2-text-text-weak` is referenced in `dashboard.css` and `scheduled-prompts.css` but could not be confirmed as a supported token. `dashboard.css` also includes literal state/chart color values, some as fallbacks. | **P2:** verify tokens in supported light/dark host themes before adding dependencies; remove or replace unknown token and literal fallbacks only through a separately approved implementation. |
| **Motion** | `dashboard.css:999–1007` scopes reduced-motion overrides to `.codex-analytics`; the quota skeleton pulse and quota progress transitions are outside that subtree. Scheduled and reusable prompt styles have reduced-motion rules. | **P2:** make reduced-motion coverage feature-root-wide, including all pulsing and progress transitions. |
| **Type, spacing, and surfaces** | `dashboard.css`, `scheduled-prompts.css`, `reusable-prompts.css`, and `invocation.css` set local 9–12 px text and use slightly different gaps, control radii, card radii, and button treatments. The host API declaration confirms component contracts and icon sizes, but not an exhaustive text scale. | **P2:** inherit host typography and normalize content hierarchy; reserve sub-12 px text for nonessential chart axes with an equivalent. **P3:** consolidate custom spacing/card values using the proposed local rhythm. Do not claim an undocumented host text scale. |
| **Responsive analytics table** | `dashboard.css` gives `.codex-analytics-table` a `570px` minimum width inside an overflow-x container; filters and metric grids adapt at 520 px. | **P3:** an explicit scroll container is an acceptable dense-data exception, subject to Desktop verification at narrow widths and zoom. |

### Copy and localization findings (separate from visual findings)

| Evidence | Finding / follow-up |
|---|---|
| `src/provider-usage/ui/dashboard.tsx`, footer action buttons | “Uso no site” and “Adicionar provedores” are hard-coded in Portuguese for both `aria-label` and `title`; route these through the active locale. This also affects accessible names. |
| `src/i18n.ts` and provider-usage translation helpers/catalogs | Review the pt-PT provider-usage wording for consistency with the pt-PT shared catalog (for example, “Quotas por fornecedor”). Do a linguistic pass across provider labels rather than treating visual tokens as the fix. |
| Feature translation catalogs and UI components | Keep visible and assistive text in the same locale. Check long translations for wrapping instead of truncating essential text. |

These findings are recommendations; no copy or code was changed as part of this
audit.

## 7. Adoption and verification

Design documentation does not itself change the product. Implement this system
only through a separately scoped and authorized update:

1. **Confirm host contracts:** verify candidate CSS variables in supported
   OpenCode light/dark themes; establish the supported host component APIs for
   the release target. Do not build on `text-weak` or unverified hard-coded
   fallbacks.
2. **Close accessibility/localization gaps:** localize icon-only names,
   implement complete tabs keyboard behavior, cover all feature motion, and
   use host confirmation dialogs. Add focused tests for the changed behavior.
3. **Unify foundations and controls:** migrate compatible buttons, icon
   buttons, fields, and selectors to `ctx.ui`; normalize type hierarchy,
   spacing, surfaces, and action variants. Keep only documented native-control
   exceptions.
4. **Verify the rendered app:** inspect Desktop in light/dark themes, quota and
   analytics states, scheduled/reusable prompt panels and dialogs, narrow
   panels, zoom, keyboard-only navigation, reduced motion, and long strings in
   supported locales. Record screenshots or reproducible observations and
   accessibility findings; do not infer rendered correctness from source tests.

## 8. Contribution checklist

Before adding or changing a Toolkit UI surface:

- [ ] Reuse host theme, typography, icons, and GUI components before adding
  custom styling.
- [ ] Scope any proposed semantic aliases to the feature root and verify their
  host mappings in supported themes.
- [ ] Follow the spacing/type/action patterns in this document; document
  unavoidable exceptions.
- [ ] Design loading, empty, error, stale/partial, busy, disabled, focus, and
  success states that apply to the feature.
- [ ] Localize visible copy and accessible names; test long strings.
- [ ] Verify keyboard behavior, focus visibility, reduced motion, contrast,
  zoom, and narrow-container behavior.
- [ ] Add automated behavior/accessibility checks where practical and perform
  actual Desktop visual verification for UI changes.
- [ ] Update this audit/system if the host contract, Toolkit branding, or a
  deliberate product decision changes.
