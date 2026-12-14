# Update Plan — 010: Prompt Surfaces and Project Picker Polish

## Update status

- **ID:** `010`
- **Status:** `completed`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-14`
- **Situation:** Implementation, automated checks, and bundle verification are complete. The owner reports that all Update 010 validation, including Desktop cases, is complete; the agent did not independently inspect Desktop.
- **Next action:** None within this update. Commit, installation, and host reload remain separate actions and were not performed by the agent.
- **Dedicated session title:** `Atualização 010 - Painéis de Prompts - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Corrective scope:** [corrective-scope.md](corrective-scope.md) · Tasks `010-09`–`010-14` extend this plan and its completion criteria. The owner's final Desktop validation report is recorded in `execution.md`; prior local checks alone did not confirm the Desktop behavior.
- **Related specs or updates:** [Update 009 — Complete Toolkit Design System Adoption](../009-toolkit-design-system-adoption/plan.md) · [DESIGN.md](../../../DESIGN.md)

**Follow-up:** Match the project dialog's full-width search row and scheduled
cards hierarchy in the actual invocation dialog. Replace the empty-looking tag
trigger with a legible filter. Avoid fixed-height action controls for multiline
options and nested scrolling. Keep selection, localization and variables intact.

### Additional request — invocation dialog header

> Eu quero que você remova do modal. De prompt salvos, o título, o subtítulo e o botão também de fechar o modal que fica do lado direito na extremidade. Tá bom? Eu quero que a parte de cima do modal. Idêntico ao modal em que a gente usa para mover a sessão para outro projeto. Idêntico, idêntico no sentido de que o texto pode mudar de dentro, permanece como tá agora, mas o campo de pesquisa, junto com o layout do ícone e lupa aqui pelo lado esquerdo precisam ficar idênticos e aí logo embaixo dele fica a opção de filtrar por tag como já está hoje.

Interpretation: remove the visible heading, subtitle, and close X from the
saved-prompt dialog. Keep the search's localized name/placeholder and magnifier,
match the host project-selector search row, and leave tag filters immediately
under it. Preserve a meaningful accessible dialog name and host keyboard/dismiss
behavior.

### Additional request — saved-prompt card content and actions

> Outra coisa que eu preciso que você inclua aí, tá? É o cartão que fica o prompt. Eu havia pedido para colocar nele parte do prompt. Assim como já acontece com o cartão de prompts agendados. Pode inclusive utilizar o mesmo exemplo que tem lá, por exemplo, também tem logo embaixo, tem exibir prompt. Se for possível, coloca também o botão editar, o botão excluir. Assim como já tem hoje também, tá? Ali no cartão de prompt agendados, usa o cartão de prompt agendados com referência de layout. Ok? Você pode também usar o botão usar do lado esquerdo de editar. Tudo bem? Ao invés de clicar no cartão, clicaria no tons. Pode ser? Eu também pensei embaixo ter o histórico de execuções, na verdade não de execuções mais de uso. Do mesmo jeito que tem hoje no cartão do prompt agendados. O que você acha?

User selections: “Linha do tempo (Recomendado)” for usage history and
“Trecho + expandir (Recomendado)” for card content.

Interpretation: show a short prompt excerpt on each saved-prompt invocation
card, followed by a localized native disclosure for the full prompt; provide
explicit Use/Edit/Delete buttons in that order instead of making the card itself
clickable. Show a localized, newest-first timeline of successful insertions.
Keep the separate scheduled-prompt disclosure behavior unchanged.

### Additional request — remove prompt management from Settings

> Agora que já tem a opção de cadastrar ou visualizar os prompts agendados e reutilizáveis. Aqui nessa barra do lado direito, eu acho que a gente pode remover eles ali de dentro da configuração. O que que tu acha?

The user agreed to remove only the Scheduled Prompts and Reusable Prompts
Settings pages, keeping their side panels and launchers. Management will require
an open conversation; the user accepted that trade-off. Preserve the `+` menu,
panel launchers, keyboard shortcuts, session Actions menu, and `/prompt` picker.

### Additional request — counts on prompt panel launchers

> inclua o numero de prompts dentro Dois. cartões de prompts reutilizáveis e prompts agendados do lado direito deles, assim como acontece aqui com a revisão. Pode usar o mesmo exemplo do design dele, tá bom? E aí você vai colocar só por exemplo um prompt ou dois prompt. Somente isso, entendeu?
>
> Beleza, isso mesmo. Continue o que você estava fazendo e inclui na boa na implementação. Esse é o meu último pedido também, tá?

Show only a localized item count after each native side-panel launcher title,
matching the muted secondary description used by Revision (for example,
“1 prompt” or “2 prompts”). Count all saved reusable prompts and scheduled
prompts, with correct singular/plural and a zero count when the collection is
empty. Do not add status, prompt titles, or any other summary text.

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
  - In the invocation picker, show a short prompt excerpt and a localized
    disclosure for the full prompt, with explicit Use/Edit/Delete actions; do
    not make the card background itself select the prompt.
  - Keep a bounded timeline of successful prompt insertions, with timestamps
    only; do not record chat/session identifiers, prompt content, or claim that
    an insertion was sent.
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
  - Remove Scheduled Prompts and Reusable Prompts from Settings while retaining
    their side panels, launchers, keyboard shortcuts, session Actions entry, and
    `/prompt` picker.
  - Show a localized, singular/plural count of all reusable and scheduled
    prompts in their respective native side-panel launcher rows; show zero when
    a collection is empty and no other detail.
  - Keep tracked `dist/gui-experimental.cjs` synchronized with source in the
    working tree because it is the package's exported GUI entry point; prepare
    it for a follow-up commit.
- Excluded:
  - Converting all dialogs to panels or all panels to dialogs.
  - Replacing the host `ctx.dialogs.select` or `ctx.ui.Dialog` primitives with
    custom overlays.
  - Changing scheduled-prompt behavior, project movement, or how the existing
    prompt insertion/variable flow works.
  - Tracking scheduled executions as saved-prompt use, or recording a use when
    insertion fails.
  - Installing/updating a plugin copy, publishing, deploying, or modifying the
    OpenCode host.
  - New dependencies or unrelated design-system changes.

## 2. Procedure, conditions, and authorization

- **Required approvals:** User approved the proposed scope and implementation
  in this conversation: “De acuerdo, pode atualizar o plano e fazer a implementação.”
  The user separately approved removing both prompt-management Settings pages
  and accepted that management requires an open conversation.
  The user also approved adding only the current item counts to the two launcher
  rows, in the same muted secondary style as the Revision description.
  User additionally requested prompt-card disclosures and explicit actions, and
  selected a bounded timeline that records successful draft insertions only.
- **Implementation gate:** Conceptual plan, source/contract analysis, technical
  approach, stable tasks, and verification checklist are recorded here and in
  `execution.md`. No product decision blocks implementation. Authorization is
  recorded in `history.md`.
- **Operations explicitly covered by the request:** Local source, test, and
  update-record changes in this repository.
- **Operations requiring separate approval:** Commit, push, plugin
  installation/update, publishing, deployment, and any OpenCode host/runtime
  change.
- **Preconditions and rollback:** The original worktree baseline was clean at
  `04e1945 Adopt host design system across Toolkit UI`; preserve the current
  task's unrelated changes. No existing prompt data is migrated. After the new
  behavior is loaded, an explicit Use action may append one timestamp to that
  prompt's Markdown metadata, capped at the latest 20 entries; revert only the
  task's source/test/bundle delta to remove this behavior.

## 3. Analysis and decisions

### Current state and affected contracts

- `src/reusable-prompts/ui/register.tsx` opens the picker in
  `ctx.ui.Dialog` with `size="large"`. `src/reusable-prompts/ui/invocation.css`
  then constrains `.reusable-prompt-picker` to
  `width: min(440px, calc(100vw - 32px))`, which explains the unused right-side
  area in the supplied screenshot.
- `src/reusable-prompts/ui/invocation.tsx` renders picker options with title and
  tags; the whole option was an action. `manager.tsx` already owns editable
  library state and Use/Edit/Delete flows, so picker actions should reuse those
  existing behaviors rather than duplicate CRUD semantics.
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
| Saved prompt preview | Hide all prompt content until expanded; show the whole prompt in every card | Show a compact excerpt (up to 160 characters) and a localized “Show full prompt” disclosure. This keeps prompt context visible without losing access to the complete body. |
| Card alignment | Clone all markup; leave current differences; align shared visual grammar | Align base surface, border, 8px radius, 12px spacing, and action rhythm. Keep tags/actions for reusable prompts and schedule/status/destination metadata for scheduled prompts. Remove the reusable card's decorative inset rail. |
| Dialog vs side panel | Convert all surfaces to dialogs or all to panels | Preserve differentiated host patterns: one-shot selection/invocation remains a dialog; ongoing scheduled-prompt management remains a side panel. |
| Project label | Always show canonical path; trust a path-like `name`; use a readable label fallback | Preserve a meaningful non-path `project.name`; otherwise use the final path segment. Keep canonical path as description and actual destination value. |
| Saved prompt actions | Keep whole-card selection; duplicate CRUD logic; wire explicit card actions into existing library flows | Use explicit Use/Edit/Delete buttons in that order, reuse the existing prompt editor and confirmation path, and retain the current Use insertion/variable behavior. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Summary string must be localized in all supported locales | Hard-coded English would regress localization | Reuse or update the scheduled-prompt translation key/catalog and extend `tests/i18n.test.ts`. |
| Host `project.name` may be empty or path-like on Windows/POSIX | Duplicate paths or poor labels | Make fallback path-separator agnostic; test Windows and POSIX paths and preserve canonical destination. |
| Wider picker may overflow at narrow dialog/viewport sizes | Clipped controls or excessive horizontal scrolling | Keep `max-width: 100%`, min-width handling, and existing container behavior; manually inspect the dialog if available. |
| Card styling is in separate feature stylesheets | Visual drift remains possible | Use matching documented base values in both sheets and source-level regression assertions; avoid a shared component abstraction for two domain-specific cards. |
| Usage metadata shares Markdown files with prompt content | A malformed or unbounded history could hide a prompt or grow storage | Treat missing history as empty, validate timestamps, preserve history on edits, and retain only the last 20 entries; deleting a prompt deletes its history. |
| Desktop appearance cannot be established by source/build tests | Host-rendered surfaces may differ at runtime | Record manual Desktop validation separately; make no visual-runtime claim unless observed. |

### Confirmed policy

- The user approved a timeline of uses. Record only successful insertions made
  by the Use action; do not treat later message submission as observable. Keep
  the latest 20 timestamps per prompt; do not persist session identifiers or
  prompt text in the history.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Prompt surfaces | `010-01` | Picker uses dialog width; cards share the agreed visual foundation; scheduled prompt text is hidden until disclosure opens; domain-specific content/actions remain. |
| 2. Project option labels | `010-02` | A readable project/folder name is shown at left, canonical path at right, and choosing an option still targets the canonical path in both move entry points. |
| 3. Verification and handoff | `010-03` | Focused/full tests, typecheck, GUI build, and source review are recorded; Desktop validation is recorded as user-reported, not agent-observed. |
| 4. Distribution artifact | `010-04` | Tracked GUI bundle contains the current source behavior and is ready for a user-authorized follow-up commit. |
| 5. Picker correction | `010-05` | Adapt `invocation.tsx`, `invocation.css` and dialog sizing in `register.tsx`; verify search, tag filtering, flexible card height and overflow in the picker, not the manager. |
| 6. Header parity | `010-06` | Remove the visible picker title/subtitle/close control and align the search header with the project picker, retaining the tag-filter row and accessible dialog name. |
| 7. Picker cards and usage timeline | `010-07` | Show a short excerpt plus localized prompt/history disclosures; replace whole-card click with explicit Use/Edit/Delete controls, preserving existing flows. |
| 8. Picker dialog lifecycle correction | `010-08` | Avoid dismissing the picker during its initial route-settling render; still dismiss once when the established route changes. |
| 9. Remove prompt management from Settings | `010-15` | Remove the two Settings page registrations and their Settings-only rendering branches while retaining panel-based management and all existing launch paths. |
| 10. Add counts to prompt panel launchers | `010-16` | Show only an accurate, localized singular/plural item count on each panel launcher and keep it current after prompt CRUD. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/reusable-prompts/ui/invocation.css` | Remove the hard-coded 440px picker width; fill available host dialog content width with a safe max-width and preserve max-height/scroll behavior. | Task `010-01`; keep host Dialog `size="large"` and viewport constraints. |
| `src/reusable-prompts/ui/reusable-prompts.css` and `src/scheduled-prompts/ui/scheduled-prompts.css` | Normalize list/card spacing, radius, and base surface/border; remove only the decorative reusable-card accent rail; preserve each card's metadata and action layout. | Task `010-01`; follow `DESIGN.md`; do not alter host panel/dialog contracts. |
| `src/scheduled-prompts/ui/panel.tsx`, `src/i18n.ts`, `tests/scheduled-prompts-ui.test.ts`, `tests/i18n.test.ts` | Replace interpolated preview text in the collapsed `<summary>` with a fixed localized reveal label; retain full content in expanded `<pre>`. | Task `010-01`; preserve native disclosure semantics and all nine locale catalogs. |
| `src/project-menu-targets.ts`, `tests/project-menu-targets.test.ts` | Preserve meaningful display names; use a cross-platform directory-basename fallback for empty/path-like names; preserve canonical directory. | Task `010-02`; existing GUI passes these target fields to title/description/value. |
| `src/reusable-prompts/ui/invocation.tsx`, `manager.tsx`, `register.tsx` | Render prompt detail and usage-history disclosures and Use/Edit/Delete controls in the picker; connect to the current insertion, shared editor, and delete-confirmation flows. | Task `010-07`; record usage only after successful insertion; preserve route-change dismissal, localization, and filter state. |
| `src/reusable-prompts/types.ts`, `core.ts`, `store.ts`, `contract.ts`, `main.ts` | Add a bounded per-prompt timestamp history to prompt metadata and a `recordUse` API; keep content revisions independent of usage metadata and preserve history on edits. | Task `010-07`; cap at 20, default legacy files to an empty history, and store no session IDs or prompt text in usage events. |
| Reusable-prompt UI styles, translation catalog, and tests | Align picker cards with the scheduled prompt hierarchy; cover disclosures, action order/behavior, use recording after insertion, localization, bounded persistence, and legacy-file compatibility. | Task `010-07`; no extra personal/session data. |
| `src/reusable-prompts/invocation.ts`, `src/reusable-prompts/ui/invocation.tsx` | Establish the initial route baseline after the dialog's first render settles, then preserve cancellation on later route changes for both picker and variable form. | Task `010-08`; never insert into a route other than the captured session visit. |
| `src/scheduled-prompts/ui/register.tsx`, `src/scheduled-prompts/ui/panel.tsx`, `src/reusable-prompts/ui/register.tsx`, `src/reusable-prompts/ui/manager.tsx` | Remove both Settings page contributions and Settings-only rendering variants; retain the existing side panels, menu launchers, keyboard commands, and prompt invocation. | Task `010-15`; management is available from a conversation, as approved by the user. |
| `src/ui/prompt-count.ts`, prompt launcher/menu integration, and translation catalog | Populate the native menu item's secondary description with the current scheduled-task or saved-prompt count, using localized singular/plural strings and reactive updates after CRUD. | Task `010-16`; do not add extra metadata or alter prompt management/invocation. |
| `docs/reusable-prompts.md`, `DESIGN.md` | Update the supported management path, document the launcher count and current prompt-surface inventory, and label former Settings findings as historical. | Tasks `010-15` and `010-16`; retain prior update records as historical evidence. |
| `dist/gui-experimental.cjs` and `package.json` GUI export | Rebuild the tracked GUI bundle so the `./gui-experimental` entry point contains the approved source changes. | Task `010-04`; artifact is included in the local worktree and ready for a follow-up commit; do not commit or install without authorization. |
| `docs/updates/010-prompt-surfaces-project-picker/*`, `docs/updates/README.md` | Keep scope, checklist, decisions, evidence, status, and next step synchronized. | Orchestrator-owned. |

## 6. Completion boundary

- **Required criteria:** All acceptance criteria in Tasks `010-01`, `010-02`,
  `010-04`, `010-05`, `010-06`, `010-07`, `010-08`, `010-15`, and `010-16`.
- **Required verification:** Focused tests for changed modules, full test suite,
  typecheck, GUI build, source review, `git diff --check`, and a concrete
  Desktop validation record in `execution.md`. Executing the manual Desktop
  scenarios required the user's updated app/runtime and remained outside the
  agent's local implementation scope. The owner now reports all Update 010
  validation complete; this is attributed as user-reported, not agent-observed.
- **Documentation to update:** This plan, execution checklist, chronological
  history, update registry; update `DESIGN.md` only if the implementation
  changes a durable design rule (not expected).
- **Rollback or cutover boundary:** Revert only the 010 source/test/doc/bundle
  delta. No installation, host operation, or cutover is included.
- **Conditions for `completed`:** All stated implementation and automated
  criteria pass, evidence is recorded, manual observations/limitations are
  attributed accurately, the owner reports all Desktop validation complete,
  and the GUI bundle reflects the approved source changes. Usage tracking was
  approved for successful draft insertions only. Commit/install/reload remain
  separate user actions.
