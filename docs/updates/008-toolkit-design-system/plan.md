# Update Plan — 008: Toolkit Plugin Design System and Visual Audit

## Update status

- **ID:** `008`
- **Status:** `completed`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** Static UI source audit and host-contract cross-check are documented in `DESIGN.md`; the checklist and documentation verification are complete. No Toolkit UI source has been changed. Desktop-rendered appearance remains unverified.
- **Next action:** None for this documentation-only scope. Any UI adoption or Desktop visual review is a separately authorized follow-up.
- **Dedicated session title:** `Atualização 008 - Design System do Toolkit - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Update 005 — Reusable Prompt Library](../005-reusable-prompt-library/plan.md) · [OpenCode GUI plugin API v2.5.1](https://github.com/anomalyco/opencode/blob/v2.5.1/services/site/src/docs/content/build/plugins/gui/index.mdx)

## 1. Request, proposal, and scope

### Request and context

User request, verbatim:

> Pois bem, então comece a fazer a revisão, tá? Faça uma revisão completa. E eu preciso que você defina um design system para. Pro app, pro plugin.

Interpretation: review every GUI surface owned by the OpenCode Toolkit plugin and define an actionable design system for those surfaces. Treat OpenCode Desktop as the host and source of truth for native components and theme tokens; this update does not redesign OpenCode itself.

### Objective

Deliver an evidence-based review of the Toolkit plugin's current UI and a root `DESIGN.md` that establishes consistent, host-compatible design rules for its features and future UI work.

### Scope

- Included:
  - Inventory all first-party UI entry points and custom styles for provider usage/quotas, scheduled prompts, reusable prompts, session Actions, side panels, dialogs, and Settings.
  - Review current hierarchy, density, spacing, typography, color/token usage, surfaces, borders, radii, icons, component states, localization, accessibility, and compact/responsive contexts.
  - Record findings with severity, file/symbol evidence, and a clear boundary between source evidence, user-reported tests, and unverified host/runtime behavior.
  - Create root `DESIGN.md` as the visual source of truth for the Toolkit plugin, defining foundations, semantic token aliases, surface recipes, component specifications, interaction/accessibility rules, exceptions, and contribution guidance.
  - Include a phased adoption proposal that keeps future visual implementation reviewable and independently verifiable.
- Excluded:
  - Changing OpenCode Desktop or any host-owned component, theme, or token implementation.
  - Editing feature source, CSS, layouts, icons, or runtime behavior to roll out the design system. Those changes require a separately approved implementation update.
  - Adding a new font, icon, styling dependency, or independent brand palette without evidence and separate approval.
  - Installing, publishing, deploying, or claiming visual/runtime verification without a real authorized test.

## 2. Procedure, conditions, and authorization

- Authorized by the user's request: complete UI source review and local design-system documentation for the Toolkit plugin.
- Not authorized by this request: visual refactoring or source/CSS changes, changes to OpenCode itself, installation/cutover, publication, or deployment.
- Implementation gate: this update's deliverables are review and documentation. Any code adoption remains blocked until a technical rollout plan and explicit user authorization exist.
- Evidence boundary: source inspection can establish declared styles, components, and tokens, but cannot prove the rendered Desktop result. Preserve that distinction in the audit.
- Current session title was set to `Atualização 008 - Design System do Toolkit - Pendente`; the rename operation returned that exact title.

## 3. Analysis and decisions

### Current state and affected contracts

- No existing root `DESIGN.md` was found. `docs/brand-guidelines.md` does
  already define the Toolkit's independent community-plugin identity, logo
  usage, Graphite/Ivory/Coral palette, and preference for host typography and
  colors in embedded host UI; `DESIGN.md` must extend and reference this guide,
  not replace or contradict it.
- The plugin uses `SolidJS` and pins `@opencode/plugin` / `@opencode/client` to `2.5.1`.
- UI surfaces include `src/gui.tsx`, `src/provider-usage/ui/`, `src/scheduled-prompts/ui/`, and `src/reusable-prompts/ui/`.
- Four feature stylesheets exist: provider usage dashboard, scheduled prompts, reusable prompt management, and reusable prompt invocation.
- An initial design-system heuristic returned an FAQ/landing-page pattern and an unrelated independent palette/font recommendation, even after a narrower query. That output is not suitable evidence for an embedded desktop plugin and will not be adopted. Use repository source and the pinned host API as authority.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Define a Toolkit plugin system that aliases supported OpenCode host tokens and composes host-native primitives. | Invent a separate palette, fonts, and controls; restyle host components. | The plugin is embedded in the host and must remain theme-compatible. `docs/brand-guidelines.md` already says host UI should prefer host colors and fonts. Local aliases can express semantic meaning without taking over host-owned values. |
| Make `DESIGN.md` the normative source and include the audit matrix there. | Separate, potentially drifting visual policy and audit documents. | One durable source can record both findings and the rules intended to prevent recurrence. |
| Keep this update documentation-only; scope code adoption separately. | Immediately refactor all feature styles. | The user requested a review and system definition, not an unreviewed visual rollout. A staged follow-up allows the user to approve priorities and implementation. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Host theme variables and GUI APIs are versioned and experimental. | Incorrect aliases or component guidance could break theme compatibility. | Audit the pinned `2.5.1` declarations and actual repository usage; label any unsupported runtime behavior as unverified. |
| Static CSS review does not show the rendered app. | Visual inconsistencies or responsive defects may be missed. | Make source-based findings only; record runtime inspection as a separate future validation need. |
| A broad system may accidentally become a redesign. | Unrequested code, branding, or dependency changes. | Limit this update to audit and `DESIGN.md`; require explicit approval for source adoption. |

### Open questions

- None blocking the plugin-owned audit and design definition. The scope assumes the OpenCode host itself is not being redesigned.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Inventory and audit | `008-01` | Every Toolkit-owned GUI surface and custom stylesheet is inventoried; findings cite evidence and severity without claiming unobserved runtime behavior. |
| 2. Design-system definition | `008-02` | Root `DESIGN.md` establishes host-compatible tokens, component/surface rules, interaction states, accessibility and contribution guidance. |
| 3. Review and handoff | `008-03` | Design rules are internally consistent, source-referenced, linked from records, and separate implementation recommendations from approved work. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/gui.tsx` | Read-only inventory of session header Actions, slots, host menu usage, and shared GUI composition. | Pinned host API v2.5.1; no source edit. |
| `src/provider-usage/ui/` | Audit dashboard, analytics, panels, visualizations, and `dashboard.css`. | Preserve current business and data behavior; no source edit. |
| `src/scheduled-prompts/ui/` | Audit panel, editor, session selection, host components, and `scheduled-prompts.css`. | Preserve scheduler semantics; no source edit. |
| `src/reusable-prompts/ui/` | Audit manager, picker, variable form, registration, and both CSS files. | Respect the recently user-validated behavior; no source edit. |
| `src/i18n.ts`, tests, `package.json`, lockfile, `node_modules/@opencode/plugin` declarations | Verify localization, tested contracts, installed dependencies, host theme variables, and actual component APIs. | Treat generated design heuristics as suggestions only; pinned source and repository behavior take precedence. |
| `DESIGN.md` (new) | Define the plugin's foundations, host-token semantic aliases, typography/spacing/surface rules, surface patterns, component states, accessibility, localization, responsive constraints, exceptions, and adoption procedure. | Must use evidence from `008-01`; no CSS or runtime code is generated by this task. |
| `docs/updates/008-toolkit-design-system/` | Maintain conceptual/technical plan, stable checklist, and chronological history. | Keep the registry and dedicated session title synchronized. |

### Audit result summary

The source audit found a good host-first foundation: session Actions use the
host menu; quota UI uses a host composer pill; the session-location submenu and
move-session selector use host menu/dialog primitives; several Settings and
dialog surfaces use host components; feature areas reference host theme
variables; and panels use container queries.
The main follow-up themes are typography legibility, custom controls that
duplicate host components, unverified `text-weak`/hard-coded color use,
incomplete reduced-motion coverage, tab keyboard behavior, fixed-language
accessible names, and inconsistent deletion confirmation / primary actions.
See the evidence matrix in `DESIGN.md`.

The pinned plugin API documents component behavior and icon sizes, but its
TypeScript declarations do not establish a complete host typography scale or
an exhaustive CSS theme-token registry. Consequently, `DESIGN.md` will require
host inheritance and runtime confirmation rather than present undocumented
font sizes or token availability as facts. The audit is static; no Desktop
rendered review has been performed.

## 6. Completion boundary

- Required criteria: `008-01`, `008-02`, and `008-03`.
- Required verification: source/path audit; check every named path and token against the repository; validate links/references in `DESIGN.md`; `git diff --check`. No Desktop runtime or visual-render test is claimed.
- Documentation to update: root `DESIGN.md`, update registry, and this update's plan/execution/history. Feature specs are updated only if the audit identifies conflicting rules.
- Rollback or cutover boundary: no source/runtime behavior changes, no migration, and no installation/cutover. Removing the documentation is the only rollback.
- Conditions for `completed`: all audit and system-document criteria have evidence; the scope boundary and limitations are recorded; final documentation checks pass; source/UI implementation remains unmodified.
