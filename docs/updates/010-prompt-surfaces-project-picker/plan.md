# Update Plan — 010: Prompt Surfaces and Project Picker Polish

## Update status

- **ID:** `010`
- **Status:** `completed`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-14`
- **Situation:** The source changes and tracked GUI bundle are synchronized in the working tree. Bundle inspection confirms the previously missing width, disclosure, and card styles are now present; tests, typecheck, build, and diff checks pass.
- **Next action:** User must commit the prepared bundle, update the installed plugin using the matching installation method, and reload/restart OpenCode. No commit, install, or host operation was performed.
- **Dedicated session title:** `Atualização 010 - Polimento de Prompts e Projetos - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Update 009 — Complete Toolkit Design System Adoption](../009-toolkit-design-system-adoption/plan.md) · [DESIGN.md](../../../DESIGN.md)

**Status rule:** Source implementation and the package GUI artifact now match
in the working tree. The follow-up commit and installation/reload are user
actions outside this session's authorization. Desktop visual/accessibility
checks remain an external validation handoff and are not claimed as performed.

## 1. Request, proposal, and scope

### Request and context

User's reported observations and requests:

> Vou te passar aqui alguns ajustes que eu ainda julgo necessários. Eu já implantei, já fiz o commit, baixei a nova versão do plugin, ok? Mas o que eu ainda observo aqui no layout que precisa ser ajustado? Segue:
> - @image.png Com o espaço enorme do lado direito desse modal, eu acredito que ele deveria se ajustar à largura do modal, concorda? Outra coisa que eu não achei interessante aparecer no cartão dos prompt o início do texto deles? Outra coisa, será que não tem como deixar o cartão dos prompt cadastrados no mesmo design do cartão dos prompt agendados? Tentar deixá-los o mais, digamos assim idênticos possível, sabe? Na verdade, o próprio todo o o modal eu acho também poderia ficar bem idêntico né assim como o modal de mover sessão para outra pasta outro projeto deveria também seguir o mesmo padrão do modal de prompts agendados, entende?
> - @image-2.png Quando eu abro, quando eu chamo aquela opção do plugin para mover a sessão para outra pasta, outro projeto. ele aparece o caminho da pasta do projeto, e in seguida o caminho da pasta do projeto. Não deveria aparecer o nome do projeto. Do lado esquerdo e do lado direito o caminho da pasta?
> - Outra coisa, eu notei que promptes salvos abre no modal. na frente do do app aqui né do do open code o modal para mover a sessão para outra pasta é a mesma coisa. Mas o modal de prompts agendados abre aqui do lado direito. Dentro da própria janela aqui do Open Code, mas nessa seção do lado direito. Eu estou pensando o que você acha melhor que a gente padronize? Todos em modal suspenso ou todos em modal aqui do lado direito? Na verdade, não sei nem se isso é um problema, tá? Eu só tô pensando se. faz sentido ficarem essas diferenças, sabe? Tu pode até de repente me ajudar a definir se. Determinar se isso essa mudança é necessária mesma ou não.

The user accepted the design recommendation and explicitly authorized planning
and implementation:

> De acordo, pode atualizar o plano e fazer a implementação.

### Objective

Polish the existing Toolkit prompt and project-selection surfaces in line with
the approved `DESIGN.md`, remove the scheduled-card content preview from its
collapsed state, and make project choices identifiable without repeating a
full path as both title and description.

### Scope

- Included:
  - Let the saved-prompt picker use the available width of its host large
    dialog instead of leaving a fixed-width content column.
  - Keep reusable prompt cards concise (title, tags, actions; no body preview).
  - Make scheduled prompt cards show a fixed localized disclosure summary while
    collapsed; retain the full prompt behind the existing native `<details>`.
  - Align the reusable and scheduled card base styling (surface, border, radius,
    spacing, and action placement) while preserving feature-specific metadata
    and actions.
  - Display the project name in the move-project option title, use the final
    directory name when the host provides a path/empty name, and retain the
    canonical path as the option description and selected value.
  - Preserve host-native interaction patterns: the prompt picker and
    move-project command remain dialogs; scheduled-prompt management remains a
    side panel.
  - Keep tracked `dist/gui-experimental.cjs` synchronized with source in the
    working tree because it is the package's exported GUI entry point; prepare
    it for a follow-up commit.
- Excluded:
  - Converting all dialogs to panels or all panels to dialogs.
  - Replacing the host `ctx.dialogs.select` or `ctx.ui.Dialog` primitives with
    custom overlays.
  - Changing scheduling, prompt invocation, project movement, or stored data
    semantics.
  - Installing/updating a plugin copy, publishing, deploying, or modifying the
    OpenCode host.
  - New dependencies or unrelated design-system changes.

## 2. Procedure, conditions, and authorization

- **Required approvals:** User approved the proposed scope and implementation
  in this conversation: “De acordo, pode atualizar o plano e fazer a implementação.”
- **Implementation gate:** Conceptual plan, source/contract analysis, technical
  approach, stable tasks, and verification checklist are recorded here and in
  `execution.md`. No product decision blocks implementation. Authorization is
  recorded in `history.md`.
- **Operations explicitly covered by the request:** Local source, test, and
  update-record changes in this repository.
- **Operations requiring separate approval:** Commit, push, plugin
  installation/update, publishing, deployment, and any OpenCode host/runtime
  change.
- **Preconditions and rollback:** The working tree was clean at
  `04e1945 Adopt host design system across Toolkit UI`; changes are limited and
  reversible through the update's local source/test diff. No user data is
  migrated or changed.

## 3. Analysis and decisions

### Current state and affected contracts

- `src/reusable-prompts/ui/register.tsx` opens the picker in
  `ctx.ui.Dialog` with `size="large"`. `src/reusable-prompts/ui/invocation.css`
  then constrains `.reusable-prompt-picker` to
  `width: min(440px, calc(100vw - 32px))`, which explains the unused right-side
  area in the supplied screenshot.
- `src/reusable-prompts/ui/invocation.tsx` renders picker options with title and
  tags only. Reusable prompt cards in `manager.tsx` likewise have no body
  preview; do not add one.
- `src/scheduled-prompts/ui/panel.tsx` renders a `<details>` summary containing
  the first 160 characters of each scheduled prompt. The expanded `<pre>`
  already retains the full prompt.
- `src/reusable-prompts/ui/reusable-prompts.css` uses 9px card radius, 10px
  internal gap, and an inset accent rail. `scheduled-prompts.css` uses 8px
  radius and 12px gap without the decorative rail. `DESIGN.md` specifies one
  surface layer and consistent card/list hierarchy.
- `src/project-menu-targets.ts` currently uses `project.name || project.canonical`
  as the title. `src/gui.tsx` correctly passes `target.label` as the option
  title and `target.directory` as both description and value. If the host's
  `name` is a path, the path is repeated; the existing tests cover a human name
  and a missing-name fallback.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Picker width | Keep 440px; force viewport-wide modal; fill host content width | Use `width: 100%` with `max-width: 100%` inside the host dialog. This removes the fixed inner cap without exceeding host/viewport bounds. |
| Scheduled prompt disclosure | Keep a 160-character preview; remove access to body; use a fixed disclosure label | Use a localized fixed summary such as “Show prompt”. Keep the full prompt accessible by expanding `<details>`. No body excerpt appears while collapsed. |
| Card alignment | Clone all markup; leave current differences; align shared visual grammar | Align base surface, border, 8px radius, 12px spacing, and action rhythm. Keep tags/actions for reusable prompts and schedule/status/destination metadata for scheduled prompts. Remove the reusable card's decorative inset rail. |
| Dialog vs side panel | Convert all surfaces to dialogs or all to panels | Preserve differentiated host patterns: one-shot selection/invocation remains a dialog; ongoing scheduled-prompt management remains a side panel. |
| Project label | Always show canonical path; trust a path-like `name`; use a readable label fallback | Preserve a meaningful non-path `project.name`; otherwise use the final path segment. Keep canonical path as description and actual destination value. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Summary string must be localized in all supported locales | Hard-coded English would regress localization | Reuse or update the scheduled-prompt translation key/catalog and extend `tests/i18n.test.ts`. |
| Host `project.name` may be empty or path-like on Windows/POSIX | Duplicate paths or poor labels | Make fallback path-separator agnostic; test Windows and POSIX paths and preserve canonical destination. |
| Wider picker may overflow at narrow dialog/viewport sizes | Clipped controls or excessive horizontal scrolling | Keep `max-width: 100%`, min-width handling, and existing container behavior; manually inspect the dialog if available. |
| Card styling is in separate feature stylesheets | Visual drift remains possible | Use matching documented base values in both sheets and source-level regression assertions; avoid a shared component abstraction for two domain-specific cards. |
| Desktop appearance cannot be established by source/build tests | Host-rendered surfaces may differ at runtime | Record manual Desktop validation separately; make no visual-runtime claim unless observed. |

### Open questions

- None blocking. The user approved the recommendation to keep dialog and panel
  patterns distinct and to align card visuals without erasing domain metadata.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Prompt surfaces | `010-01` | Picker uses dialog width; cards share the agreed visual foundation; scheduled prompt text is hidden until disclosure opens; domain-specific content/actions remain. |
| 2. Project option labels | `010-02` | A readable project/folder name is shown at left, canonical path at right, and choosing an option still targets the canonical path in both move entry points. |
| 3. Verification and handoff | `010-03` | Focused/full tests, typecheck, GUI build, source review, and whitespace check are recorded; Desktop validation remains clearly attributed/pending. |
| 4. Distribution artifact | `010-04` | Tracked GUI bundle contains the current source behavior and is ready for a user-authorized follow-up commit. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/reusable-prompts/ui/invocation.css` | Remove the hard-coded 440px picker width; fill available host dialog content width with a safe max-width and preserve max-height/scroll behavior. | Task `010-01`; keep host Dialog `size="large"` and viewport constraints. |
| `src/reusable-prompts/ui/reusable-prompts.css` and `src/scheduled-prompts/ui/scheduled-prompts.css` | Normalize list/card spacing, radius, and base surface/border; remove only the decorative reusable-card accent rail; preserve each card's metadata and action layout. | Task `010-01`; follow `DESIGN.md`; do not alter host panel/dialog contracts. |
| `src/scheduled-prompts/ui/panel.tsx`, `src/i18n.ts`, `tests/scheduled-prompts-ui.test.ts`, `tests/i18n.test.ts` | Replace interpolated preview text in the collapsed `<summary>` with a fixed localized reveal label; retain full content in expanded `<pre>`. | Task `010-01`; preserve native disclosure semantics and all nine locale catalogs. |
| `src/project-menu-targets.ts`, `tests/project-menu-targets.test.ts` | Preserve meaningful display names; use a cross-platform directory-basename fallback for empty/path-like names; preserve canonical directory. | Task `010-02`; existing GUI passes these target fields to title/description/value. |
| `dist/gui-experimental.cjs` and `package.json` GUI export | Rebuild the tracked GUI bundle so the `./gui-experimental` entry point contains the approved source changes. | Task `010-04`; artifact is included in the local worktree and ready for a follow-up commit; do not commit or install without authorization. |
| `docs/updates/010-prompt-surfaces-project-picker/*`, `docs/updates/README.md` | Keep scope, checklist, decisions, evidence, status, and next step synchronized. | Orchestrator-owned. |

## 6. Completion boundary

- **Required criteria:** All acceptance criteria in Tasks `010-01`, `010-02`,
  and `010-04`.
- **Required verification:** Focused tests for changed modules, full test suite,
  typecheck, GUI build, source review, `git diff --check`, and a concrete
  Desktop validation handoff in `execution.md`. Executing the manual Desktop
  scenarios requires the user's updated app/runtime and is not part of local
  implementation completion because installation/cutover is out of scope.
  Automated/source success does not claim rendered Desktop, contrast, or
  assistive-technology verification.
- **Documentation to update:** This plan, execution checklist, chronological
  history, update registry; update `DESIGN.md` only if the implementation
  changes a durable design rule (not expected).
- **Rollback or cutover boundary:** Revert only the 010 source/test/doc/bundle
  delta. No installation, host operation, or cutover is included.
- **Conditions for `completed`:** All stated implementation and automated
  criteria pass, evidence is recorded, manual observations/limitations are
  attributed accurately, and the GUI bundle in the working tree reflects the
  approved source changes. Commit/install/reload remain separate user actions.
