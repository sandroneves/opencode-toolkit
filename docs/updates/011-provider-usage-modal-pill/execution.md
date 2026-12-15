# Execution Checklist — 011: Provider Usage Modal and Composer Pill Corrections

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Implementation was authorized. Focused tests and evidence are recorded per task. The owner reports completing the original manual Desktop validation; the corrective visual check in Task 011-09 is still open. The agent did not make provider requests or install/reload the Desktop plugin.

## Phase 1: Provider usage status and modal

### Task 011-01: Align the modal refresh action

**Description:** Move the existing refresh action to the trailing edge of the tab row without changing its refresh behavior.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/ui/panel.tsx`, `src/provider-usage/ui/dashboard.css`, `tests/provider-usage-layout.test.ts`, `tests/provider-usage-ui-adoption.test.ts`.

**Acceptance criteria:**

- [x] On both `Cotas` and `Uso` tabs, the refresh control is the trailing control in the tab row (source/CSS structure verified; owner reports Desktop validation complete, without case-specific observations).
- [x] The refresh control is vertically centered against the tab row on both the ComposerPill popover and native side panel (CSS assertion verified; owner reports Desktop validation complete, without case-specific observations).
- [x] Activating refresh invokes the existing refresh callback and keeps the existing busy/disabled behavior (source assertions verified; owner reports Desktop validation complete, without case-specific observations).

**Verification:**

- [x] Automated: focused layout/UI adoption tests cover the tab-row structure and refresh action.

**User validation cases (manual):**

- [x] User-reported complete: open the usage modal and select each tab in both the ComposerPill and side panel. Expected: refresh remains at the far right and is vertically centered in the tab row. Case-specific observations were not provided.
- [x] User-reported complete: activate refresh. Expected: refresh runs once and the existing busy state is visible until it finishes. Case-specific observations were not provided.

**Results / evidence:**

- `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 2 files, 9 tests (focused specialist run).
- The final combined focused suite also passes. The owner reports Desktop validation complete; rendered positioning and refresh interaction were not separately described.

### Task 011-02: Show aggregate partial status only in the footer

**Description:** Remove the duplicate aggregate header message and use the warning icon beside the footer's `Consulta parcial`; preserve distinct stale, loading, general-error and per-account states.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/ui/dashboard.tsx`, `src/provider-usage/ui/dashboard.css`, `tests/provider-usage-layout.test.ts`, `tests/provider-usage-ui-adoption.test.ts`.

**Acceptance criteria:**

- [x] When at least one account query fails, the header does not render the aggregate `Parcial` label (source assertion verified).
- [x] In that same state, the footer renders one warning icon immediately before the `Consulta parcial` label (source assertion verified).
- [x] Refreshing, stale-data, whole-query error and individual account warnings retain their distinct existing indicators (source assertions verified).

**Verification:**

- [x] Automated: focused layout/UI tests cover the partial header/footer and preserved neighboring states.

**User validation cases (manual):**

- [x] User-reported complete: validate the quota modal's partial state with one successful provider and one failed provider query. Expected: no aggregate `Parcial` in the header; footer shows the warning icon and `Consulta parcial` once; the failed account still has its own warning. Case-specific observations were not provided.

**Results / evidence:**

- `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 2 files, 9 tests (focused specialist run).
- The final combined focused suite also passes. The owner reports Desktop validation complete; the host-rendered footer appearance was not separately described.

## Phase 2: Provider quota interpretation

### Task 011-03: Diagnose both Google quota routes

**Description:** Correct credential-to-adapter matching and quota retrieval for `Gemini CLI` and `Google AGY`; never send a Google API key to an OAuth-only quota endpoint or show unsupported/fabricated quota values.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/quota-adapters.ts`, `src/provider-usage/server.ts`, `tests/quota-adapters.test.ts`, provider usage translation catalogs if new status copy is needed.

**Acceptance criteria:**

- [x] A supported OAuth fixture with a project ID produces the correct quota window for both Google routes using their respective endpoint response shapes (synthetic fixtures).
- [x] A resolved Google API key is not sent to either OAuth-only endpoint and does not produce a successful quota result (mocked fetch count is zero).
- [x] Missing project ID, unsupported credential, HTTP failure and malformed response are represented as unavailable/failed data without invented percentages or exposed credentials (synthetic fixtures).
- [x] Sanitized Google quota diagnostics survive the public server handler for actionable user-visible failures; unexpected provider/raw diagnostics and non-Google errors remain generic.

**Verification:**

- [x] Automated: focused adapter tests mock fetch and credential resolution for both routes, success and failure cases.
- [x] Automated: adapter diagnostics are tested for secret removal; the server preserves only the adapter's allowlisted Google messages and keeps unexpected/non-Google diagnostics generic.
- [x] Automated: the server preserves only allowlisted/sanitized Google quota diagnostics and keeps unexpected errors generic (synthetic handler fixture).
- [x] Manual/Desktop: the owner reports the full update validated. The agent made no authenticated provider requests; specific live Google results were not provided.

**User validation cases (manual):**

- [x] User-reported complete: refresh quotas for Gemini CLI and Google AGY. Expected: provider-reported values for supported OAuth connections; unavailable/failed status without fabricated percentages for unsupported credentials. Per-account observations were not provided.

**Results / evidence:**

- `npm test -- tests/quota-adapters.test.ts` — PASS, exit 0; 1 file, 16 tests at the Google-lane checkpoint. The final combined focused suite and full suite also pass.
- Only mocked credentials/HTTP fixtures were used; endpoint/auth/project metadata support was not verified live.
- At the diagnosis checkpoint, owner-provided Desktop screenshots showed both Gemini CLI and Google AGY as `Gemini API key`, `Autenticação não verificada`, `Dados parciais`, and `Falha ao consultar o provedor`. This confirmed the user-visible failure at that point; the screenshots alone did not establish whether an OAuth connection was available or identify the account-specific cause. The owner later reported the complete update validated, but supplied no per-account Google results. No authenticated request was made.
- Read-only diagnosis found that the server was replacing all non-expired Google adapter failures—including already allowlisted safe explanations such as missing project ID or HTTP status—with `Falha ao consultar o provedor`. A synthetic `createProviderUsageHandlers.read()` regression verifies preserved adapter-approved messages and continued sanitization. The connection label is not a reliable credential-method indicator; source inspection does not establish the account-specific root cause, which remains unknown to the agent.

### Task 011-04: Clarify the OpenRouter key-limit percentage

**Description:** Present OpenRouter's provider-reported key-limit remainder as such; do not imply that a positive percentage guarantees affordability of every model request. Request-level preflight is excluded.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/quota-adapters.ts`, `src/provider-usage/format.ts`, `src/provider-usage/ui/dashboard.tsx`, `tests/quota-adapters.test.ts`, `tests/provider-usage-format.test.ts`.

**Acceptance criteria:**

- [x] An OpenRouter response with a key limit and remaining-limit value is labeled as the key's spending limit (not generic `Crédito` or `Disponível`) and is not presented as a guarantee of request availability.
- [x] The fallback calculation from provider-reported usage and key limit retains its current bounded percentage behavior.
- [x] Other providers' generic availability labels and quota calculations are unchanged.
- [x] The Toolkit does not estimate or claim whether a specific `max_tokens` request is affordable.

**Verification:**

- [x] Automated: mocked adapter tests cover `limit_remaining / limit`, the `usage / limit` fallback, and absent/invalid limit data.
- [x] Automated: formatting/UI tests assert the specific OpenRouter key-limit label, absence of generic `Disponível` for OpenRouter, and unchanged neighboring provider status.

**User validation cases (manual):**

- [x] User-reported complete: open the quota modal with an OpenRouter key-limit response. Expected: the percentage is identified as the key's spending limit, not generic credit or model availability. Case-specific observations were not provided.

**Results / evidence:**

- `npm test -- tests/quota-adapters.test.ts` — PASS, exit 0; 1 file, 19 tests after adding OpenRouter ratio/fallback/missing-data fixtures.
- The final combined focused suite passes. No request-level affordability estimate or provider API request was made.

## Phase 3: Toolkit settings and composer pill

### Task 011-05: Add the initial Toolkit settings block

**Description:** Add a standalone Settings page titled `Toolkit` with one usage/pill provider-selection block, using the host-supported page/section contract. Persist selected providers in the plugin's global store. Do not add placeholder blocks for capabilities without settings.

**Dependencies:** Settings contribution and persistence reconnaissance (complete).

**Files or interfaces:** `src/gui.tsx`, new `src/provider-usage/ui/settings.tsx`, `src/i18n.ts`, global plugin store declaration; new `tests/provider-usage-settings.test.ts`.

**Acceptance criteria:**

- [x] Host Settings contains a standalone `Toolkit` page with one provider-usage/pill settings block; it contains no empty placeholder blocks for other plugin capabilities (source registration verified).
- [x] The provider switch list contains providers represented in quota-account results, including account-level query failures; newly available provider IDs are selected by default.
- [x] On first use, every eligible provider is selected.
- [x] The preference is keyed by provider ID, not credential ID; connecting another account for the same provider does not create another provider switch.
- [x] The selected-provider preference uses the host `Store.global` persistence contract; actual Desktop restart/cross-window behavior remains for user validation.
- [x] Deselecting every provider is allowed and results in no provider summaries in the composer pill.
- [x] Loading, no account records, and global query failure are distinguished in the Settings component and do not silently become an explicit empty selection (source-state assertions verified).

**Verification:**

- [x] Automated: settings/persistence helper tests cover first-use defaults, changes, empty selection and restored exclusion state.
- [x] Automated: settings contribution assertions confirm the section/block registration and that no empty future blocks are registered.

**User validation cases (manual):**

- [x] User-reported complete: open Settings → Toolkit, deselect one provider, restart/reopen the app, then deselect all. Expected: the selection persists; with an empty selection the pill shows no provider summaries. Case-specific observations were not provided.

**Results / evidence:**

- `tests/provider-usage-settings.test.ts` passed in the final combined focused command listed below; provider options, defaults, excluded/restored state, and empty-selection behavior are covered.
- GUI build and typecheck pass. The owner reports Desktop validation complete, including Settings; no specific rendering or persistence observations were supplied.

### Task 011-06: Apply provider selection and fit behavior to the pill

**Description:** Filter only the pill's provider summaries using the saved selection; show selected summaries that fit and use `+N` for the remainder. Do not change quota collection or the modal's full provider list.

**Dependencies:** Task 011-05.

**Files or interfaces:** `src/gui.tsx`, `src/provider-usage/format.ts`, `tests/provider-usage-format.test.ts`, `tests/provider-usage-summary.test.ts`, `tests/provider-usage-settings.test.ts`.

**Acceptance criteria:**

- [x] Only selected providers contribute a summary to the pill; unselected providers remain available in the modal.
- [x] At the existing 260 px composer summary-width budget, if at least three selected providers have quota summaries, the formatter displays at least three provider summaries.
- [x] At narrower widths or with longer names, the formatter displays as many selected summaries as fit and `+N` counts only selected summaries omitted from the visible text.
- [x] An explicitly empty selection produces no provider summary pill; the existing no-account/loading/error fallback remains available when the user has not explicitly deselected providers.

**Verification:**

- [x] Automated: formatting/summary tests cover selected and unselected providers, first-use selection, empty selection, three-or-more visible summaries, narrow width, long labels and `+N` accounting.
- [x] Manual/Desktop: owner reports complete validation; source tests do not establish host-rendered width. Case-specific width/zoom observations were not provided.

**User validation cases (manual):**

- [x] User-reported complete: select three or more eligible providers in Settings → Toolkit and inspect the composer at the default 260 px summary budget and a narrow window. Expected: at least three summaries are visible at the default budget; narrow layouts use `+N`; unselected providers do not appear in the pill but remain in the quota modal. Case-specific observations were not provided.

**Results / evidence:**

- Formatting, summary, and settings tests passed in the final combined focused command listed below; filtering, three-provider summaries at 260 px, narrow-width overflow, and `+N` accounting are covered.
- Actual host pill width/zoom behavior was included in the owner's overall validation report; no specific width/zoom observations were provided.

## Phase 4: Native right-side provider-usage panel

### Task 011-07: Reuse Cotas/Uso in the session side panel

**Description:** Expose the current complete provider-usage interface in a native right-side `Panel`, preserving the ComposerPill popover. Add the panel launcher that appears in the right-side options and top `+` menu, plus an entry in the session Actions menu.

**Dependencies:** Tasks 011-01 through 011-06 (complete); pinned `@opencode/plugin` 2.5.1 `Panel`/`MenuItem` contracts.

**Files or interfaces:** `src/gui.tsx`, `src/provider-usage/ui/panel.tsx`, `src/provider-usage/ui/analytics-view.tsx`, `src/provider-usage/ui/dashboard.css`, existing `src/ui/prompt-panel-launcher.ts`, `src/i18n.ts`, `tests/provider-usage-panel.test.ts`, `tests/provider-usage-ui-adoption.test.ts`, `tests/prompt-panel-launcher.test.ts`; `DESIGN.md` and `spec/SPEC-provider-usage.md`.

**Acceptance criteria:**

- [x] One native side `Panel` renders the existing `Cotas` and `Uso` tabs, including the current refresh behavior, account actions, analytics filters, empty/error states, and local usage view.
- [x] One `session.panel` launcher opens that panel from both the native right-side panel options and the top `+` menu; the `+` remains a launcher menu rather than opening this panel directly.
- [x] A localized session Actions item opens the same native panel; it does not open a second popover/modal.
- [x] The existing ComposerPill popover remains registered alongside the right-side panel. Per-instance tab and analytics heading/section IDs are distinct, and both tabpanel targets remain present with matching ARIA references.
- [x] Dashboard links/settings actions work from either surface; only the ComposerPill surface closes its popover before navigation.
- [x] The side panel content fills the height supplied by its host block without a fixed viewport/modal cap or clipping; the ComposerPill-specific width/height frame is unchanged (CSS assertion; owner reports Desktop validation complete, without case-specific observations).
- [x] The analytics table's horizontal overflow can be focused and traversed with a keyboard at narrow panel widths (source and focus-style assertions; owner reports Desktop validation complete, without case-specific observations).
- [x] The shared refresh control is vertically centered in the tabs row in both the side panel and ComposerPill popover (CSS assertions; owner reports Desktop validation complete, without case-specific observations).
- [x] Both tab labels start at the left and show their small host icon before the localized text; existing tab names and accessibility relationships remain unchanged (source/CSS assertions; owner reports Desktop validation complete, without case-specific observations).

**Verification:**

- [x] Automated: focused tests cover the Panel/launcher/Actions registrations, retained ComposerPill, distinct tab/analytics IDs, optional close behavior, stable panel-tab identity, keyboard-scrollable analytics table, side-panel available-height layout, shared refresh centering, and left-aligned icon tabs.
- [x] Automated: typecheck and GUI build validate the pinned host contribution and SolidJS contracts.
- [x] Manual/Desktop: owner reports the full update validated, including the side panel. No case-specific evidence was supplied; the agent did not install/reload the plugin or make provider requests.

**User validation cases (manual):**

- [x] User-reported complete: open provider usage from session Actions, the right-side panel options, and the top `+` menu; switch between `Cotas` and `Uso`, refresh, use account actions, close/reopen the side panel, and open the ComposerPill popover while the side panel is present. Repeat at narrow/short window size and navigate the analytics table with the keyboard. Expected: all routes open the same usable panel; existing content/actions remain available; popover and panel do not interfere or duplicate accessibility IDs; content fills the host block; refresh is vertically centered; table overflow is keyboard-usable. Case-specific observations were not provided.

**Results / evidence:**

- CSS review: `git diff --check -- src/provider-usage/ui/dashboard.css` — PASS, exit 0. Side-panel sizing is scoped to its wrapper; the analytics scroller's visible focus treatment is shared by the popover and side panel. The ComposerPill sizing selector and unscoped `.codex-panel` rules remain unchanged.
- Owner-provided Desktop screenshots show the quota content ending well above the side panel's lower edge and the refresh button higher than the tab row's vertical center. The owner requested host-block-driven panel height and a vertically centered refresh button. New source/CSS regression tests were added first: `npm test -- tests/provider-usage-ui-adoption.test.ts` — expected RED, exit 1; 1 file, 11 tests, 2 failed and 9 passed.
- CSS fix: `npm test -- tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 1 file, 11 tests after the panel-height and refresh-centering CSS changes. The Desktop layout still needs the owner's visual recheck.
- Tab presentation: `npm test -- tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 1 file, 12 tests after adding the leading host icons and left alignment assertions. The owner reports Desktop validation complete; specific visual observations were not supplied.
- Google diagnostic regression: first `npm test -- tests/provider-usage.test.ts` — expected RED, exit 1; 1 file, 6 tests because the server replaced a safe provider diagnostic with generic text. The first implementation run also exposed a test expectation mismatch (missing-project message is intentionally allowlisted); the expectation was corrected to retain safe diagnostics and genericize only unexpected errors.
- Google failure-message propagation: `npm test -- tests/provider-usage.test.ts tests/quota-adapters.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 3 files, 37 tests. Safe missing-project/HTTP diagnostics remain visible, unexpected credential/raw diagnostics stay generic, and tab presentation regressions pass. Synthetic evidence only; the live Google quota cause remains unknown.
- TDD baseline: `npm test -- tests/provider-usage-panel.test.ts tests/provider-usage-ui-adoption.test.ts` — expected RED, exit 1; 2 files, 12 tests, 6 failed and 6 passed. The failures covered the missing side panel/entry points/localization, fixed IDs, and non-focusable analytics overflow.
- Initial integration-focused run: `npm test -- tests/provider-usage-panel.test.ts tests/provider-usage-ui-adoption.test.ts tests/prompt-panel-launcher.test.ts tests/scheduled-prompts-ui.test.ts` — PASS, exit 0; 4 files, 36 tests, before the later ARIA-target and stable-tab refinements.
- ARIA target regression: `npm test -- tests/provider-usage-ui-adoption.test.ts` — expected RED, exit 1; 1 file, 9 tests, 1 failed and 8 passed because only one tabpanel target existed. `npm test -- tests/provider-usage-ui-adoption.test.ts tests/provider-usage-panel.test.ts` first had an obsolete single-panel source assertion (exit 1; 2 files, 13 tests, 1 failed and 12 passed); after updating it, the command passed (exit 0; 2 files, 13 tests passed).
- Stable SDK tab identity regression: `npm test -- tests/provider-usage-panel.test.ts` — expected RED, exit 1; 1 file, 5 tests, 1 failed and 4 passed. An interim run had the same outcome because the new source matcher stopped at the title getter; after correcting the matcher, the command passed (exit 0; 1 file, 5 tests passed).
- The first final `npm test` was run concurrently with typecheck/build and exited 1; 28 files passed while `tests/reusable-prompts-storage.test.ts` exceeded its 5-second timeout (305 passed, 1 failed, 1 skipped; 307 total) and cleanup reported `ENOTEMPTY`. `npm test -- tests/reusable-prompts-storage.test.ts` passed in isolation (exit 0; 1 file, 11 passed, 1 skipped), then `npm test` passed when run alone (exit 0; 29 files, 306 passed, 1 skipped; 307 total).
- `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; Vite built `dist/gui-experimental.cjs` (259.89 kB, gzip 71.49 kB).
- Settled follow-up checks after height, refresh alignment, icon tabs, and Google diagnostic propagation: `npm test` — PASS, exit 0; 29 files, 310 passed, 1 skipped (311 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; Vite built `dist/gui-experimental.cjs` (260.36 kB, gzip 71.56 kB). Final `git diff --check` — PASS, exit 0; Git emitted only LF-to-CRLF working-copy notices.
- The owner reports complete Desktop validation; no case-by-case observations were supplied. No installation/reload or authenticated provider request was performed by the agent.

### Task 011-08: Add a dedicated keyboard shortcut for the panel

**Description:** Register a session command that opens the same native provider-usage side panel from a dedicated, host-editable keybinding.

**Dependencies:** Task 011-07.

**Files or interfaces:** `src/gui.tsx`, `src/i18n.ts`, `tests/provider-usage-panel.test.ts`.

**Acceptance criteria:**

- [x] `Ctrl+Alt+Q` opens the provider-usage side panel for the current session and is registered as a user-editable command for Settings → Shortcuts.
- [x] The same keybinding is displayed on the session Actions and `session.panel` launcher entries.
- [x] Invoking the shortcut without an active session provides localized feedback and does not throw.
- [x] The command is hidden from the command palette and has no composer slash command; these separate invocation surfaces were not requested.

**Verification:**

- [x] Automated: source/contract tests assert the default bind, command ID references, hidden command behavior, no-session feedback, and shared panel key.
- [x] Manual/Desktop: owner reports the complete update validated; no separate keybinding/remapping observations were provided.

**User validation cases (manual):**

- [x] User-reported complete: invoke `Ctrl+Alt+Q` from an active session, inspect Settings → Shortcuts, and remap the command. Expected: the side panel opens, the binding is configurable, and the remapped key opens the same panel. Case-specific observations were not provided.

**Results / evidence:**

- Focused source/contract tests and final typecheck/build passed as recorded under Task 011-07. The default `Ctrl+Alt+Q` follows the current Toolkit `Ctrl+Alt+…` convention and does not duplicate a source-registered Toolkit binding. The owner reports complete Desktop validation, including the shortcut; specific invocation/remapping observations were not supplied.

## Planned verification commands

- Focused automated tests: `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts tests/provider-usage-settings.test.ts tests/provider-usage-summary.test.ts tests/provider-usage-format.test.ts tests/quota-adapters.test.ts`
- Side-panel focused tests: `npm test -- tests/provider-usage-panel.test.ts tests/provider-usage-ui-adoption.test.ts tests/prompt-panel-launcher.test.ts tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-ui.test.ts`
- Full automated suite: `npm test`
- Type checking: `npm run typecheck`
- GUI production build: `npm run build:gui`

Run focused tests while implementing; run all final checks after reconciling all tasks. Authenticated provider requests and Desktop installation/reload are not performed by the agent; the owner will run the manual Desktop cases after receiving the implementation.

## Final checkpoint

- [ ] All accepted criteria for the reopened scope have evidence; the Task 011-09 Desktop visual check remains open.
- [x] Desktop validation owner, synthetic Google verification, and OpenRouter key-limit/request-affordability boundary are recorded separately from local tests.
- [x] The registry, plan and history agree on state and remaining work.

**Authorization:** User explicitly requested implementation: “pode realizar a implementação”. For the corrective follow-up, the owner said “isso mesmo, faça” and “isso deve ser feito ainda dentro do escopo da 11”.

**Automated verification before scope extension:** `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts tests/provider-usage-settings.test.ts tests/provider-usage-summary.test.ts tests/provider-usage-format.test.ts tests/quota-adapters.test.ts` — PASS, exit 0; 6 files, 60 tests. `npm test` — PASS, exit 0; 28 files, 298 passed, 1 skipped (299 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; Vite built `dist/gui-experimental.cjs` (256.14 kB, gzip 70.63 kB). Re-run final checks after tasks 011-07/08 are implemented.

**Final automated verification after scope extension:** `npm test -- tests/provider-usage-panel.test.ts` — PASS, exit 0; 1 file, 5 tests after the stable-tab fix. `npm test -- tests/provider-usage-ui-adoption.test.ts tests/provider-usage-panel.test.ts` — PASS, exit 0; 2 files, 13 tests after the ARIA target fix. `npm test -- tests/reusable-prompts-storage.test.ts` — PASS, exit 0; 1 file, 11 passed, 1 skipped. Full suite before the latest follow-up: `npm test` — PASS, exit 0; 29 files, 306 passed, 1 skipped (307 total). Latest settled full suite: `npm test` — PASS, exit 0; 29 files, 310 passed, 1 skipped (311 total). Latest `npm run typecheck` — PASS, exit 0. Latest `npm run build:gui` — PASS, exit 0; Vite built `dist/gui-experimental.cjs` (260.36 kB, gzip 71.56 kB). Latest `git diff --check` — PASS, exit 0 (Git reports only working-copy LF-to-CRLF notices). The initial concurrent full-suite attempt timed out in the unrelated storage test; its isolated run and the later full-suite runs passed when run without concurrent build/typecheck.

**User-reported manual validation of original scope:** On 2026-12-14, the owner stated: “Atualização completamente validada, você já pode marcar ela como concluída.” This was recorded as validation of the original update; no individual scenario results were supplied and the agent did not independently observe Desktop rendering or interaction.

**Current follow-up:** The owner reports that tab titles still appeared centered and confirmed the correction belongs within Update 011. The new CSS has not been visually checked in Desktop; owner validation in Task 011-09 remains open.

**Not performed by the agent:** Desktop rendering/interaction after the latest CSS change, installed plugin update/reload, and authenticated provider requests. Google automated tests use mocked credentials and responses only.

### Task 011-09: Enforce left-aligned provider tab labels against host styles

**Description:** Correct the reported visual centering of the `Cotas`/`Uso` tab group and its icon-label content while keeping the change inside the existing Task 011-07 scope.

**Dependencies:** Task 011-07 (existing provider tab implementation).

**Files or interfaces:** `src/provider-usage/ui/dashboard.css`, `tests/provider-usage-ui-adoption.test.ts`, `tests/provider-usage-layout.test.ts`.

**Acceptance criteria:**

- [x] Toolkit-scoped tablist rules place the tab group at the left with selectors more specific than generic role-based tablist rules.
- [x] Toolkit-scoped tab-button rules align each icon and localized title from the left, with the icon first, using selectors more specific than generic role-based tab rules.
- [x] Existing labels, keyboard navigation, selected state, refresh placement, and ARIA relationships remain unchanged.

**Verification:**

- [x] Automated: add a focused regression assertion first; it failed against the existing single-class selectors, then passed after strengthening the CSS selectors.
- [x] Automated: `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts` — PASS, exit 0; 2 files, 15 tests.
- [x] Automated: `npm test -- tests/quota-adapters.test.ts` — PASS, exit 0; 1 file, 19 tests (isolated follow-up for two timeouts in the first full-suite run).
- [x] Automated: final `npm test` — PASS, exit 0; 29 files, 311 passed, 1 skipped (312 total). `npm run typecheck` — PASS, exit 0. `npm run build:gui` — PASS, exit 0; `dist/gui-experimental.cjs` 260.55 kB, gzip 71.60 kB. `git diff --check` — PASS, exit 0.

**Manual/Desktop validation:**

- [ ] Owner loads the updated build and checks both `Cotas` and `Uso` on the ComposerPill popover and right-side panel. Expected: each tab's icon and title start at the left, icon before title; the tab group itself does not sit centered. Agent must not install/reload the plugin.

**Results / evidence:**

- Regression test first failed against the prior `.codex-panel-tablist`/`.codex-panel-tab` selectors because it required tablist and tab selectors scoped through `.codex-panel` and qualified by their ARIA roles.
- The initial full-suite attempt also reported that `tests/provider-usage-layout.test.ts` could not find the renamed compound-selector rule and two `quota-adapters.test.ts` cases timed out under suite load. Updated the layout helper to target the scoped role selector; `quota-adapters.test.ts` passed alone, and the next full-suite run passed. No assertion was skipped or weakened.
- Updated `dashboard.css` with the more-specific `.codex-panel .codex-panel-tablist[role="tablist"]` and `.codex-panel .codex-panel-tab[role="tab"]` selectors. Markup, icon/title order, labels, keyboard handling, and ARIA behavior are unchanged.
