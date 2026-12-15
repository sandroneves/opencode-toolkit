# Update History — 011: Provider Usage Modal and Composer Pill Corrections

Chronological continuity record. Do not include credentials, transcripts, or personal account data.

## 2026-12-14 — Conceptual planning opened

- **Status:** `pending` (created).
- **Phase / situation:** Conceptual draft recorded from the supplied Desktop captures; responsive behavior and Gemini scope await confirmation.
- **Completed since prior entry:** Reserved ID `011`, started the three update records, and verified that the OpenCode session rename returned `Atualização 011 - Uso de tokens - Pendente`.
- **Decisions / blockers:** Planning only; the captures establish visible symptoms, not the Google quota failure's cause. No permission to implement or run authenticated checks was granted.
- **Verification:** Product tests and Desktop runtime checks not run.
- **Next action:** Confirm the pill overflow behavior and Google quota paths to cover; then complete the technical plan and checklist.

## 2026-12-14 — Read-only source review reconciled

- **Status:** `pending` → `pending`.
- **Phase / situation:** Conceptual decisions remain open; the plan records relevant UI, SDK and adapter findings.
- **Completed since prior entry:** Reconciled the read-only source review. The refresh layout hypothesis and the observed Google failure's exact cause remain unverified; the SDK does not expose a pill-width setting.
- **Verification:** `git diff --check` exited 0 for documentation edits; product tests, Desktop checks, and authenticated provider requests were not run.
- **Next action:** Confirm the pill overflow behavior and Google quota paths to cover; then complete the technical plan and checklist.

## 2026-12-14 — Toolkit settings grouping proposed

- **Status:** `pending` → `pending`.
- **Phase / situation:** Conceptual planning; the owner proposed a dedicated `Toolkit` Settings section with capability-grouped blocks and added an OpenRouter 100%-versus-insufficient-credit case. The first block's preference model, provider coverage and OpenRouter behavior await confirmation.
- **Decisions / blockers:** Recommended that the initial section contain only the currently needed usage/pill block; add blocks for other capabilities only when they gain configurable settings. Recommended provider selection with automatic fit and overflow, without a numeric cap for now. This is a proposal, not implementation authorization.
- **Next action:** Reconcile source behavior for OpenRouter availability versus request affordability; confirm the first block's provider-selection behavior and Google routes; then complete the technical plan and checklist.

## 2026-12-14 — OpenRouter request affordability added

- **Status:** `pending` → `pending`.
- **Phase / situation:** Source review reconciled: the OpenRouter percentage is derived from key-limit data; Toolkit does not evaluate request-specific affordability.
- **Completed since prior entry:** Inspected `quota-adapters.ts:650–663,985–993,1010–1024`, `format.ts:73–92`, `dashboard.tsx:421–448`, and OpenRouter-related test coverage. `limit_remaining / limit` (or `usage / limit`) is displayed as a generic quota; a positive value is classified `Disponível`.
- **Decisions / blockers:** The 100% is not a guarantee that a particular model request is affordable. The user confirmed clarifying the key-limit metric; plan labels it as the key's spending limit rather than generic credit/availability and excludes request-level prediction.
- **Verification:** Read-only source inspection only; no provider request and no product tests executed.
- **Next action:** Confirm the OpenRouter wording/behavior, first block's provider-selection behavior and Google routes; then complete the technical plan and checklist.

## 2026-12-14 — Conceptual choices confirmed

- **Status:** `pending` → `pending`.
- **Phase / situation:** Conceptual decisions confirmed; technical planning remains.
- **Decisions / blockers:** User selected clarifying the OpenRouter key-limit percentage (not predicting request affordability), selecting pill providers (not a numeric cap), and including both Gemini CLI and Google AGY. User confirmed all providers selected initially and no provider summaries when selection is empty.
- **Verification:** Decisions recorded from the user's answers; no product code changed and no tests or provider requests were run.
- **Next action:** Verify the host settings contribution and persistence contract; then complete affected-module analysis and the execution checklist.

## 2026-12-14 — Settings SDK contract reconciled

- **Status:** `pending` → `pending`.
- **Phase / situation:** Source review confirms the plugin can register a `Toolkit` Settings page and global preference store, but the SDK does not support an arbitrary navigation group with that name.
- **Completed since prior entry:** Inspected the pinned SDK's `SettingsPage` declaration (`registries.d.ts:387–423`), settings components (`host-apis.d.ts:1921–1940`), app-wide store (`core.d.ts:419–445`), synchronized storage (`host-apis.d.ts:1001–1013`), and native `Switch`/`Select` controls (`host-apis.d.ts:1810–1824,1894–1919`). Confirmed there is no current Toolkit settings page/store in `src/gui.tsx`, and prompt settings pages are not registered.
- **Decisions / blockers:** Recommend a standalone page titled `Toolkit`, one `SettingsSection`, and per-provider switches backed by a global store. Confirm the standalone page model and whether the switch list contains only connected providers or all supported providers.
- **Verification:** Read-only type/source inspection; no tests, installs, or host runtime checks.
- **Next action:** Confirm the standalone page and provider-option list; then finish the technical plan and checklist.

## 2026-12-14 — Settings page and provider list confirmed

- **Status:** `pending` → `pending`.
- **Phase / situation:** Product decisions and host contracts are confirmed; the technical plan and focused checklist are ready for owner review.
- **Decisions / blockers:** User approved a standalone `Toolkit` page, provider switches only for providers represented in quota-account results, and newly available providers selected by default. Implementation remains unauthorized.
- **Completed since prior entry:** Completed affected-module mapping, stable task checklist and project-specific planned verification commands.
- **Verification:** `git diff --check` — PASS (exit 0); inline PowerShell record/link/ID/status/whitespace assertions — PASS (exit 0). Product tests, typecheck, build, Desktop runtime verification and provider requests were not run.
- **Next action:** Owner reviews/approves the plan and checklist; implementation requires separate explicit authorization.

## 2026-12-14 — Implementation authorized

- **Status:** `pending` → `in_progress`.
- **Phase / situation:** Implementation is underway following the owner's explicit request, “pode realizar a implementação”.
- **Completed since prior entry:** Renamed the dedicated session to `Atualização 011 - Uso de tokens - Em andamento`; synchronized the registry, plan, and execution checklist with the authorized implementation state.
- **Decisions / blockers:** Local code, tests, and update records are in scope. Authenticated provider calls, credential changes, Desktop installation/cutover, publishing, and deployment remain unauthorized. Preserve unrelated working-tree changes.
- **Verification:** No product changes or tests verified yet in this checkpoint.
- **Next action:** Implement tasks 011-01 through 011-06, gather focused evidence, then run final checks after reconciling all writers.

## 2026-12-14 — Implementation and local verification complete

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** All six scoped implementation tasks are complete in source, tests, and the rebuilt GUI bundle. Local checks pass; rendered Desktop validation remains open.
- **Completed since prior entry:** Moved modal refresh to the trailing edge; removed the duplicate partial header state and added the footer warning icon; sanitized Google route diagnostics and added both Gemini CLI/Google AGY fixture paths; labeled OpenRouter's API-key spending limit and added ratio/fallback tests; registered the Toolkit Settings page with provider exclusions persisted through `Store.global`; filtered the pill by selected provider and fit at least three summaries within its 260 px formatter budget when data permits.
- **Verification:** `npm test -- tests/quota-adapters.test.ts` — PASS (exit 0; 19 tests). Final focused command `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts tests/provider-usage-settings.test.ts tests/provider-usage-summary.test.ts tests/provider-usage-format.test.ts tests/quota-adapters.test.ts` — PASS (exit 0; 6 files, 60 tests). `npm test` — PASS (exit 0; 28 files, 298 passed, 1 skipped). `npm run typecheck` — PASS (exit 0). `npm run build:gui` — PASS (exit 0; `dist/gui-experimental.cjs`, 256.14 kB, gzip 70.63 kB).
- **Decisions / blockers:** Google behavior is verified only with mocked credentials/responses; no authenticated provider calls were made. No Desktop installation or reload was performed. Source tests and the production build do not establish the host-rendered settings, modal, or composer pill layout.
- **Next action:** Owner validates the manual Desktop cases in this execution checklist, especially cross-window/restart preference persistence and the composer pill at default/narrow widths; then record results and close the update if all criteria pass.

## 2026-12-14 — Native provider-usage panel added to scope

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** The owner expanded Update 011 after the original six implementation tasks passed local checks. The owner requested: “Não pare o que já está fazendo, mas eu queria acrescentar aqui no escopo dessa atualização.” They clarified: “Todos os três (Recommended), Lembra de incluir também o atalho, tá?”, chose “Cotas e Uso completos (Recommended)” and specified “Tecla dedicada”.
- **Completed since prior entry:** Read-only mapping confirmed the existing host patterns: `Panel` with `region: "side"`, one `session.panel` launcher for the native panel list and `+` menu, a session Actions menu entry, and a session `Command.bind`. The pinned SDK supports the command's configurable shortcut and hiding it from the command palette.
- **Decisions / blockers:** Add tasks `011-07` and `011-08`. The side panel reuses the full `Cotas`/`Uso` composition; all four requested routes open the same panel (Actions, panel list, `+`, keyboard shortcut). Use `Ctrl+Alt+Q` as the default, following existing Toolkit shortcuts and leaving remapping to Settings → Shortcuts. Keep the ComposerPill popover independent; ensure simultaneous mounts have unique ARIA IDs. The owner said: “Sobre aquele pedido de autorização que você mandou ali, ó. Eu não vejo necessidade nela, tá? Deixa que eu faça a validação manualmente, entende? Depois de implementar, não tem problema não.” The owner will run manual Desktop validation after implementation; the agent does not install/reload the plugin or make authenticated provider requests.
- **Verification:** Scope and host extension points reviewed; no product code or tests changed for the extension yet.
- **Next action:** Implement tasks `011-07` and `011-08`, run their focused tests, then rerun the full suite, typecheck, and GUI build. Hand the manual Desktop cases to the owner.

## 2026-12-14 — Side-panel and shortcut implementation started

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Implementation of the newly scoped tasks `011-07` and `011-08` has started in the source/test lane.
- **Decisions / blockers:** Reuse the complete existing `Cotas`/`Uso` content in a native right-side panel, preserve the ComposerPill popover, and expose one panel through session Actions, the side-panel launcher/`+`, and `Ctrl+Alt+Q`. The command remains hidden from the palette and has no slash command. The owner will validate manually after delivery; the agent will not install/reload the plugin or make authenticated provider requests.
- **Verification:** No source/test changes from the extension have been reconciled or tested yet.
- **Next action:** Reconcile the implementation and focused evidence from the source/test lane, then run final checks once all writers have finished.

## 2026-12-14 — Side-panel implementation and automated checks complete

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Tasks `011-07` and `011-08` are implemented and automated verification passes. Native Desktop validation remains open for the owner.
- **Completed since prior entry:** Registered one native `Cotas`/`Uso` side panel and exposed it through session Actions, the side-panel launcher/`+`, and the hidden, remappable `Ctrl+Alt+Q` command. Preserved the ComposerPill popover, added per-instance IDs and persistent matching tabpanel targets, a shared visible-focus treatment for analytics overflow, and a stable localized `PanelTab` object that follows the pinned SDK identity contract. Updated `DESIGN.md` and `spec/SPEC-provider-usage.md`.
- **Verification:** TDD regression tests were run for missing entry points, inactive ARIA panel targets, and stable tab identity; full automated results and the concurrent storage-test timeout/recovery are recorded in `execution.md`. Final full suite, typecheck, and GUI build pass. No plugin install/reload, Desktop runtime validation, or authenticated provider request was performed.
- **Decisions / blockers:** The first full-suite invocation ran alongside typecheck/build and timed out in `tests/reusable-prompts-storage.test.ts`; that test passed alone and the full suite passed on a later standalone run. Do not close the update until the owner records Desktop evidence for panel fit, keyboard table scrolling, actions, and shortcut remapping.
- **Next action:** Owner performs the manual Desktop cases in `execution.md` and reports the observed results for the history/registry before closure.

## 2026-12-14 — Desktop layout feedback and Google failure reopened

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** The owner supplied Desktop screenshots after the previous automated checks. They requested: “Ajusta a altura, ele deve se ajustar conforme a altura. Do bloco onde o modal é chamado. E aí o outro print é a altura do botão de atualizar, ele deve ficar centralizado, ele está agrupado na parte de cima do modal” and added “Ah, peraí! Isso, como você observou também, tá? O Gemini continua não trazendo os limites e as cotas.”
- **Completed since prior entry:** Recorded the screenshot findings without copying account identifiers into repository documentation. Added failing source/CSS regressions for side-panel parent-height fill and vertical centering of the shared refresh control. The screenshot visibly confirms the Cotas side panel and tab row; it does not demonstrate Uso, shortcut behavior, or all entry points.
- **Decisions / blockers:** Scope the height override only to the native side panel and preserve the ComposerPill frame; center the refresh control in the shared tab row. Reopen Google route diagnosis because both shown Google entries still report unverified authentication and failed quota queries. The screenshot does not identify whether those connections have OAuth credentials or establish the live endpoint cause. Do not make authenticated provider calls or inspect credentials.
- **Verification:** `npm test -- tests/provider-usage-ui-adoption.test.ts` — expected RED, exit 1; 1 file, 11 tests, 2 failed and 9 passed for the new CSS expectations. Existing final suite/typecheck/build evidence precedes these new CSS tests and is not final evidence for the current tree.
- **Next action:** Reconcile designer CSS and read-only Google diagnosis; add/fix Google behavior only if a concrete, mock-verifiable code defect is established, then rerun final local checks and request Desktop revalidation.

## 2026-12-14 — Side-panel visual regression tests green

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** The requested side-panel height and refresh alignment changes are implemented in CSS and pass their focused assertions. The Google route diagnosis remains open.
- **Completed since prior entry:** Scoped quota-view flex sizing to the native side panel so it uses host block height and preserves internal card scrolling. Vertically centered the shared tab row and removed the refresh button's downward margin while preserving trailing alignment and the ComposerPill frame.
- **Verification:** `npm test -- tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 1 file, 11 tests. This covers the new height/frame and refresh-centering expectations. No Desktop screenshot after the change is available yet.
- **Next action:** Finish Google route diagnosis; if code changes are needed, add synthetic regression coverage, then rerun final checks and request the owner's focused Desktop validation.

## 2026-12-14 — Icon tabs and actionable Google diagnostics

- **Status:** `in_progress` → `in_progress`.
- **Phase / situation:** Owner additionally requested left-aligned tab labels with a leading icon on each tab, using the supplied Super Base browser option as the visual reference. Both tabs now use the host's `speed-test`/`window-analytics` icons, with left alignment; tab text, keyboard navigation, ARIA semantics, and refresh behavior are preserved. The Google adapter already sanitized route failures, but the server had erased the allowlisted diagnostic.
- **Completed since prior entry:** Added source/CSS regression coverage for leading host icons and left-start tab alignment. Preserved allowlisted Google adapter errors through the server response while retaining generic errors for unexpected/raw diagnostics and other providers. Updated the spec, Design System, plan, execution checklist, and registry to include icon tabs and the clarified Google diagnostic behavior.
- **Decisions / blockers:** No authenticated calls, credential inspection, Desktop install/reload, or deploy. More specific UI failure text can distinguish missing OAuth, missing project ID, HTTP failure, and unrecognized quota data, but does not itself fix a connection that lacks supported credentials or project metadata. The user must report the new visible Google message after manual Desktop validation to identify the live cause.
- **Verification:** `npm test -- tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 1 file, 12 tests. `npm test -- tests/provider-usage.test.ts tests/quota-adapters.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 3 files, 37 tests. Final `npm test` — PASS, exit 0; 29 files, 310 passed, 1 skipped (311 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; Vite built `dist/gui-experimental.cjs` (260.36 kB, gzip 71.56 kB). Final `git diff --check` — PASS, exit 0; Git emitted only LF-to-CRLF working-copy notices. The first focused test failure was caused by the test accidentally including an OpenAI fixture; using an empty integration list isolated the server mock and the corrected focused command passed.
- **Next action:** Owner validates panel height, centered refresh, left-aligned icon tabs, and the newly visible Google failure reason in Desktop. Use the displayed safe error text to diagnose the specific connection; no authenticated request or credential inspection was performed.

## 2026-12-14 — Update 011 completed after owner validation

- **Status:** `in_progress` → `completed`.
- **Phase / situation:** The owner stated: “Atualização completamente validada, você já pode marcar ela como concluída.” The complete update is now recorded as user-validated; the owner did not provide case-by-case Desktop observations.
- **Completed since prior entry:** Marked the remaining manual validation cases complete as owner-reported for the modal, partial state, Google quota UI, OpenRouter labeling, Toolkit Settings/pill, side-panel entry points/layout/keyboard use, and `Ctrl+Alt+Q` remapping. Synchronized the execution checklist, plan, registry, and this history. Renamed the actual OpenCode session to `Atualização 011 - Uso de tokens - Concluída`.
- **Verification:** Session rename returned the expected completed title. Final local checks on the current tree: `npm test` — PASS, exit 0; 29 files, 311 passed, 1 skipped (312 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; `dist/gui-experimental.cjs` 260.50 kB, gzip 71.59 kB. `git diff --check` — PASS, exit 0; Git emitted only LF-to-CRLF working-copy notices.
- **Decisions / limitations:** Desktop validation is attributed to the owner and was not independently observed by the agent. No install/reload or authenticated provider request was performed by the agent. No per-account Google result was included in the completion report.
- **Next action:** None.

## 2026-12-15 — Provider tab alignment reopened within Update 011

- **Status:** `completed` → `in_progress`.
- **Phase / situation:** The owner reports that the provider-resource tab titles still appear centered and explicitly said “isso deve ser feito ainda dentro do escopo da 11”. The previous CSS used single-class selectors alongside `role="tab"`/`role="tablist"`, while the component also had source-level left alignment. The precise runtime rule was not independently observed; the correction strengthens the Toolkit-scoped selectors against generic role-based host styling.
- **Completed since prior entry:** Reopened Update 011, renamed the dedicated session to `Atualização 011 - Uso de tokens - Em andamento`, added Task `011-09` to the existing plan/checklist, and updated the tablist/tab selectors plus the CSS layout-test helper. Markup, icon/title order, interaction, and ARIA behavior are unchanged.
- **Verification:** `npm test -- tests/provider-usage-ui-adoption.test.ts` — expected RED, exit 1; 1 file, 12 tests, 1 failed because the more-specific selectors were absent. After the CSS change, `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 2 files, 15 tests. Initial `npm test` — exit 1: one layout test still targeted the old selector and two quota-adapter cases timed out. `npm test -- tests/quota-adapters.test.ts` — PASS, exit 0; 1 file, 19 tests. After updating the stale layout helper, final `npm test` — PASS, exit 0; 29 files, 311 passed, 1 skipped (312 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; bundle 260.55 kB, gzip 71.60 kB. Final `git diff --check` — PASS, exit 0.
- **Decision / limitation:** Preserve the current icons, labels, tab interaction, and ARIA behavior. Do not install/reload Desktop; fresh owner visual confirmation is needed after the CSS adjustment.
- **Next action:** Owner checks both `Cotas` and `Uso` in the ComposerPill popover and right-side panel, and reports whether the icons and titles now start at the left.
