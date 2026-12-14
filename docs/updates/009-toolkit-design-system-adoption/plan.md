# Update Plan — 009: Complete Toolkit Design System Adoption

## Update status

- **ID:** `009`
- **Status:** `completed`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** Full adoption and documented native-control exceptions are complete. Focused tests, the full test suite, typecheck, GUI build, source review, and whitespace checks passed. Desktop visual, contrast, and assistive-technology validation remain explicitly unverified and are handed off to the user.
- **Next action:** User may run the Desktop validation matrix in `execution.md`; no install, publish, deployment, or host change was performed.
- **Dedicated session title:** `Atualização 009 - Adoção Completa do Design System - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Update 008 — Toolkit Plugin Design System and Visual Audit](../008-toolkit-design-system/plan.md) · [DESIGN.md](../../../DESIGN.md)

**Status rule:** Implementation and all stated automated/source acceptance
criteria are complete. Desktop visual/accessibility checks are an explicit
external validation handoff and are not claimed as performed.

## 1. Request, proposal, and scope

### Request and context

User request, verbatim:

> OK na sequência você já pode concluir o plano teórico e também o plano técnico pra dar início logo na sequência implementação tá e já autorizo a fazer todas as três coisas

Scope selected in response to the clarification question:

> Adoção completa

The preceding update 008 completed a static UI audit and established root
`DESIGN.md` as the visual source of truth for Toolkit-owned UI. This update
implements that complete design system across the current Toolkit UI.

### Objective

Bring every Toolkit-owned GUI surface into alignment with `DESIGN.md`, closing
the documented accessibility, localization, host-component, responsive,
motion, typography, spacing, surface, and action-consistency gaps without
changing OpenCode-owned UI or introducing an independent visual system.

### Scope

- Included:
  - Apply the approved `DESIGN.md` rules to the composer quota pill/popover,
    bottom quota strip, session Actions and location menus, move-session
    selector, provider quota dashboard and analytics, scheduled-prompt panel,
    editor and Settings page, and reusable-prompt manager, picker, forms,
    dialogs, and Settings page.
  - Correct the source-backed accessibility and localization findings,
    including keyboard-complete tabs, translated accessible names, and
    host-native destructive confirmation.
  - Adopt compatible host UI components, host typography and theme behavior,
    consistent spacing/surfaces/actions, responsive panel layouts, and
    feature-wide reduced-motion behavior; retain only documented semantic
    exceptions.
  - Add or update focused tests for changed interaction and UI contracts.
  - Complete local automated verification and provide reproducible Desktop
    manual scenarios for both supported themes and responsive/accessibility
    states.
- Excluded:
  - Changing OpenCode Desktop, host-owned components, host theme definitions,
    or upstream packages.
  - Dependency upgrades, new design/font/icon packages, and an independent
    palette or font stack.
  - Installing or replacing a user-facing plugin build, publishing, deploying,
    or changing external user data.
  - Claiming rendered Desktop, contrast, or assistive-technology verification
    without actually performing it.

## 2. Procedure, conditions, and authorization

- Required approvals: The user explicitly authorized the conceptual plan,
  technical plan, and implementation, and selected complete adoption.
- Implementation gate: Complete. The technical source/contract analysis,
  phase checklist, dependencies, risks, and verification are recorded in
  `execution.md`. The user explicitly authorized implementation and selected
  complete adoption; this authorization is recorded in `history.md`.
- Operations explicitly covered by the request: planning and local repository
  implementation of the complete UI adoption described above.
- Operations requiring separate approval: installing/copying the resulting
  plugin into a user's Desktop environment, publishing, deploying, changing
  OpenCode host source/theme, or other external writes.
- Preconditions, environments, and rollback constraints: Preserve unrelated
  working-tree changes. Use the pinned `@opencode/plugin` and
  `@opencode/client` 2.5.1 contracts unless evidence requires a separate
  proposal; do not add dependencies. Keep changes reversible in source and
  retain native controls only where the host lacks a semantically compatible
  component.

## 3. Analysis and decisions

### Current state and affected contracts

- `DESIGN.md` is the normative design source from update 008. It identifies
  accessibility/localization findings, custom controls, reduced-motion gaps,
  typography/density inconsistencies, and responsive analytics constraints.
- The pinned GUI package is `@opencode/plugin` 2.5.1 and exposes host UI
  contracts including Button, IconButton, TextInput, Select, Switch, Dialog,
  MenuSub, and SettingsLayout.
- The affected UI is distributed among `src/gui.tsx`,
  `src/provider-usage/ui/`, `src/scheduled-prompts/ui/`, and
  `src/reusable-prompts/ui/`; relevant UI contract tests live in `tests/`.
- The installed declarations do not include host theme values, but the
  authoritative version-matched OpenCode source
  [`packages/ui/src/styles/tokens/theme.css` at `v2.5.1`](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/ui/src/styles/tokens/theme.css)
  declares the mapped background, text, icon, border, and state variables for
  light and dark modes. It does not declare `--v2-text-text-weak`; remove that
  unsupported dependency rather than retaining it.
- The working tree contains existing documentation changes from update 005 and
  update 008. They are outside this implementation's write scope and must be
  preserved.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Apply the full existing `DESIGN.md` adoption scope across all Toolkit-owned UI. | Limit the work to the P2 accessibility findings or split visual adoption into a later update. | The user explicitly selected complete adoption. The implementation still must follow host contracts and document any token or Desktop-runtime limitation. |
| Keep the pinned host package versions and use host-native components where their semantics match. | Upgrade packages, add a component library, or create parallel Toolkit controls. | Avoids introducing dependencies or a second design language; component substitutions must preserve required semantics. |
| Use only the mapped host tokens verified in the official OpenCode `v2.5.1` theme source; remove `--v2-text-text-weak`. | Assume repository usage proves token availability or retain unverified fallbacks. | The tagged theme source defines the approved mappings in light and dark modes; it does not define `text-weak`. |
| Keep Desktop visual validation distinct from local automated checks. | Claim source tests prove rendered behavior. | Automated checks can prove source contracts; they cannot establish the actual light/dark Desktop rendering. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Host theme source could change independently of package declarations. | A future host release could remove or change a token. | Pin the verification to OpenCode `v2.5.1`; use only variables present in that theme source and keep version compatibility visible in the update evidence. |
| Several surfaces use custom controls and CSS. | Broad changes can regress keyboard behavior, compact layouts, or existing feature workflows. | Preserve feature behavior; add focused tests before/with behavior changes and use phase-level checks. |
| Desktop render cannot be inferred from local build/tests. | Visual or contrast regressions may remain undiscovered. | Provide a concrete user-run validation matrix; record Desktop review separately from automated evidence. |
| The working tree contains prior update documentation edits. | Broad staging or formatting could overwrite unrelated work. | Restrict edits to update 009's planned source/test paths; inspect final diff and preserve all pre-existing files. |

### Open questions

- None blocking implementation. The complete scope, verified token source,
  file mapping, native-control decision rule, risks, and verification path are
  recorded above and in `execution.md`.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Accessibility and interaction | `009-01` | The quota dashboard's two icon actions use translated accessible names; provider tabs support arrow-key navigation, roving focus, selected state and panel association; scheduled deletion uses the host confirmation dialog and preserves cancel/delete outcomes. |
| 2. Host component adoption | `009-02` | Compatible buttons, icon buttons, text inputs, selects, switches and dialogs use the pinned host components; every remaining native control is justified in `DESIGN.md`; existing workflows remain covered. |
| 3. Visual foundations and responsive states | `009-03` | Four feature stylesheets use the documented host tokens, readable type hierarchy, consistent spacing/surfaces/actions, chart non-color distinctions, feature-wide reduced motion and container adaptation; no `text-weak` or literal functional colors remain. |
| 4. Verification and handoff | `009-04` | Named focused/full tests, typecheck and GUI build pass; final diff is scoped; the Desktop matrix covers named surfaces, states, widths, keyboard and locales, and unperformed contrast/assistive-technology claims remain explicit. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/provider-usage/ui/dashboard.tsx`, `panel.tsx`, `analytics-view.tsx` | Replace custom icon-only controls with labeled host icon buttons where props match; implement arrow-key navigation and roving focus for tabs; retain clear chart/table labels and semantic states. | Task `009-01`; preserve quota refresh, analytics, and selection behavior. |
| `src/scheduled-prompts/ui/register.tsx`, `panel.tsx` | Replace injected synchronous `window.confirm` with `ctx.dialogs.confirm`; update the confirm contract to await the host result; migrate compatible actions and controls to host components. | Task `009-01` for async confirm; confirm is host-native in reusable prompts already. Preserve delete cancellation and prompt CRUD behavior. |
| `src/reusable-prompts/ui/manager.tsx`, `invocation.tsx`, registrations | Migrate compatible icon buttons, buttons, inputs, selects, switches, and dialog actions to the host API. Keep multiline textarea and any semantically necessary native controls as documented exceptions. | Task `009-02`; preserve form validation, failure recovery, prompt invocation, and existing host `ctx.dialogs.confirm`/`ctx.ui.Dialog`. |
| `src/gui.tsx` | Preserve the host composer pill, bottom strip, Actions menu, move-session selector, and session-location submenu; make only design-system changes required by the audited surfaces. | Task `009-02`; do not alter quota/session-move data behavior. |
| `src/provider-usage/ui/dashboard.css`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/reusable-prompts/ui/reusable-prompts.css`, `src/reusable-prompts/ui/invocation.css` | Normalize typography hierarchy, spacing, borders/surfaces/radii, action styles, responsive/container behavior, and feature-wide reduced motion; remove literal/fallback colors and unsupported `--v2-text-text-weak` in favor of confirmed host tokens. | Task `009-03`; map against the tagged v2.5.1 theme CSS; do not add a font or dependency. |
| `tests/provider-usage-layout.test.ts`, `tests/provider-usage-icons.test.ts`, `tests/scheduled-prompts-ui.test.ts`, `tests/reusable-prompts-ui.test.ts`, new focused tests if needed | Add assertions for accessible names, tabs keyboard behavior, async host confirmation, host component usage, supported token policy, and reduced-motion coverage. | Tasks `009-01`–`009-03`; test interaction behavior in existing Vitest suite; avoid adding dependencies. |
| `DESIGN.md` | Replace the candidate/unverified mapping caveat with the verified `v2.5.1` source citation and state that `text-weak` is absent; retain the rule that Desktop rendering/contrast still requires runtime verification. | Task `009-01`; documentation change must reflect exact official theme evidence. |

No schema, stored data, dependency, host application, or external account is
changed. The detailed stable task checklist and exact checks are in
[`execution.md`](execution.md).

## 6. Completion boundary

- Required criteria: all acceptance criteria in tasks `009-01` through
  `009-04`.
- Required verification: focused UI tests, full `npm test`, `npm run
  typecheck`, `npm run build:gui`, final whitespace/diff review, and a
  separately identified Desktop manual validation matrix. Commands and results
  belong in `execution.md`.
- Documentation to update: root `DESIGN.md` token evidence; update 009 records;
  do not rewrite update 008's historical audit.
- Rollback or cutover boundary: source changes are local and reversible.
  Installation, publishing, deployment, and host cutover are excluded.
- Conditions for `completed`: all local implementation criteria and automated
  verification pass, documentation is synchronized, and Desktop manual
  validation is either reported with evidence or explicitly left as a blocker
  to completion rather than claimed.
