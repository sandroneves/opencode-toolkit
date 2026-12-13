# Update Plan — 002: Integrated Usage and Scheduled Prompts UX Fixes

## Update status

- **ID:** `002`
- **Status:** `completed`
- **Created:** `2026-12-11`
- **Last updated:** `2026-12-13`
- **Situation:** The user reports validating the delivered result in the host, agrees with the changes, and asked to close this update. Automated test, typecheck, build, and diff-check evidence is recorded in `execution.md`; host validation is user-reported, not agent-observed.
- **Next action:** None. Update completed at the user's request. The agent did not change the global GitHub plugin reference, install the local build, or reload the host.
- **Dedicated session title:** `Atualização 002 - Uso e Prompts - Concluída`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Update 001](../001-opencode-toolkit-consolidation/plan.md); [Provider usage spec](../../../spec/SPEC-provider-usage.md); [Scheduled prompts spec](../../../spec/SPEC-scheduled-prompts.md)

## 1. Request, proposal, and scope

### Request and context

The user reported that the quota modal opened from the composer pill does not match the dimensions of the prior standalone plugin and has two scrollbars; the “Uso detalhado” view reports that it could not load data; and the scheduled-prompts settings page duplicates its title/subtitle and prompt-creation action. The supplied screenshots show those settings and task-editor surfaces. The user also reports that the conversation/session dropdown has no options and asks for a text filter so large lists remain searchable.

The user additionally asked that this session's work be tracked using the repository's update-planning model.

### User follow-up — 2026-12-13

The user asked to widen the composer pill showing provider/account information so its content is visible, preferably with dynamic sizing. They reported multiple OpenRouter accounts and want to choose which configured account is used and see which one is active in the pill. They also asked for a Prompts Agendados shortcut near Configurações in the sidebar and in the top-right Ações menu. In clarification, the user confirmed “OpenHolder” means OpenRouter and confirmed both shortcut locations. The current plugin GUI API has no top-level app-sidebar contribution; when offered the existing Settings-area page plus the Actions menu as an alternative, the user approved that route.

### User follow-up — 2026-12-13 (pill contents and Home actions)

The user reported that the pill still truncates after the account name and quota text, then clarified: “Não precisa colocar com a informação do nome da conta. tá bom? somente do do provedor e dos percentuais ali com enfim as informações de token, tá bom? Resumindo, remove, você pode remover a informação na conta.” The current requirement is to omit account names/emails from the pill and show provider quota percentages; account selection and identity remain in the quota dashboard.

The user also asked whether Prompts Agendados should appear in the Home quick-action list shown in the attached screenshot (“Devem interessar aí também, não?”). The installed GUI API exposes no Home-action slot; the user approved featuring the existing scheduler command in the command palette as the supported alternative. Its command opens the scheduler side panel when a session is available and otherwise presents the existing “open a chat first” toast.

### User follow-up — 2026-12-13 (active providers and OpenRouter label)

The user clarified that the pill should show only the account selected for use at each provider: “Lembrando que é pra exibir somente dos. Das contas ativas, tá? Ou seja, da conta que foi selecionada para ser usada de cada provedor.” The user also asked to omit the word “Crédito” from OpenRouter's pill entry. The resulting behavior is one entry per provider using its active account, with no account names/emails; OpenRouter displays its remaining percentage without the “Crédito” window label.

### User approval — 2026-12-13 (command palette and host reload)

The user answered “sim” to featuring Prompts Agendados in the command palette and authorizing a host reload to verify detailed usage. The installed plugin check shows `opencode-toolkit` is currently sourced from `github:sandroneves/opencode-toolkit#main` at version `38150d2`, while the working tree is commit `82decf1`. Reloading the host would reload the installed package, not the local source/build. The user later declined the temporary global plugin-reference change needed to load the local build, so the host was not reloaded for this code and runtime verification remains deferred.

### User follow-up — 2026-12-13 (validation and closure)

The user reports having validated the result in the host, agrees with the changes, and asks that the validation be logged and Update 002 be marked completed. The exact screens, steps, host/plugin revision, and local-build loading path were not specified. Record this as user-reported validation; do not imply that the agent loaded the local build, reloaded the host, or independently observed the UI.

The user also clarified that the final response's “Testes e casos de teste” section should contain manual scenarios for the user to run—not a report of automated tests already executed. They asked that the default update plan/checklist guidance be adjusted accordingly, without changing or duplicating the automated tests.

### Objective

Fix the reported provider-usage modal sizing/scrolling and analytics loading failure; show concise quota summaries for active accounts across providers without account identity, omitting OpenRouter's “Crédito” label; allow selection among configured OpenRouter accounts in the quota dashboard; simplify the scheduled-prompts settings layout; ensure the editor can discover sessions without a mounted current session and can filter large session lists; retain the existing Settings-area Prompts Agendados entry, add a top-right Actions-menu entry, and feature its command in the command palette as the supported alternative to the Home quick-action list.

### Scope

- Included:
  - Diagnose and fix the integrated quota modal dimensions to match the prior plugin's established presentation, using the old implementation as a reference if available.
  - Eliminate nested/double vertical scrolling in the quota modal while preserving access to all content.
  - Identify and fix the concrete cause of the detailed-usage data load failure; preserve read-only local analytics and show actionable, non-sensitive errors.
  - Remove redundant headings and create buttons from the scheduled-prompts settings page while preserving a suitable header/action in the standalone panel.
  - Discover sessions from the available OpenCode servers even when the Settings page has no mounted current session; preserve each selected session's server identity.
  - Add a keyboard-accessible text filter for loaded sessions, matching session title, ID, and server, plus explicit loading/error/empty/no-match states.
  - Keep composite server/session option values free of control-character delimiters so selected sessions submit reliably.
  - Make the composer account/status pill show the selected active account for each provider, without account name/email; show provider percentages and omit “Crédito” for OpenRouter.
  - Fit provider summaries to the host-owned pill width where possible, indicate additional active providers with a count, and expose all active-provider details in the accessible name/popover.
  - Allow choosing among already configured OpenRouter accounts from the quota dashboard.
  - Retain the existing Prompts Agendados Settings page, its top-right Ações-menu entry, and feature its existing command in the command palette.
  - Use only a supported plugin API; because the exact Home quick-action list cannot be extended, feature the scheduler command in the palette.
  - Add focused regression coverage and update this execution record.
- Excluded:
  - Creating, editing, or deleting provider credential values; modifying OpenCode authentication configuration; making authenticated provider requests; or sending scheduled prompts.
  - Reading prompt/transcript contents or mutating the OpenCode database.
  - Installing or changing the user's live plugin, changing global OpenCode configuration, deactivating standalone plugins, or performing cutover.
  - Unrelated visual redesign or behavior changes.

## 2. Procedure, conditions, and authorization

- **Required approvals:** None for local source/tests and this planning record; the user requested the fixes and asked to use the planning model.
- **Operations explicitly covered by the request:** Inspect and modify this repository's source/tests and update records to resolve the listed issues.
- **Operations requiring separate approval:** Live plugin installation/configuration, deployment/publication, provider network calls, session prompts, and any database writes or migration. The user-approved selector may activate an already configured account only after an explicit UI choice; creating, editing, or deleting credential values or changing auth configuration is out of scope.
- **Preconditions, environments, and rollback constraints:** Preserve unrelated working-tree changes. Keep analytics reads local and read-only. If local runtime diagnosis needs OpenCode DB inspection, limit it to non-sensitive metadata/schema and read-only behavior; do not print message/session payloads.

The planned source changes do not include installation or cutover. Automated tests must use fixtures/mocks, not live provider or session behavior. Manual GUI verification should use a disposable local environment and must not send scheduled prompts.

## 3. Analysis and decisions

### Current state and affected contracts

- `src/gui.tsx` contributes the provider-usage composer pill and renders `PanelTabs` inside the pill menu.
- `src/gui.tsx` now selects the active account for each provider instead of preferring a single OpenRouter account. The `active` flag is set per integration by `api.connection.active`; it is normal for multiple providers to each have one selected credential. `src/provider-usage/ui/dashboard.tsx` exposes account identity and activation controls; the existing activation RPC accepts a credential ID and calls `ctx.credential.activate`.
- The user clarified that the pill must omit account names/emails, show only each provider's selected active account, and omit the “Crédito” label for OpenRouter. Account switching and identifying account rows remain in the quota dashboard.
- The pill's compact label includes as many active provider/percentage summaries as fit, with `+N` for additional providers; its accessible name contains the complete active-provider summary and its existing popover opens the full dashboard. Percentages are remaining quota, not used quota, and are not combined across providers/accounts.
- The installed `@opencode/plugin` 2.5.1 `ComposerPillView.label` contract says long text truncates; the host owns capsule width and exposes no supported width property. The screenshot confirms the DOM-style override did not prevent cutoff, so use concise content instead of styling host internals.
- The exact Home quick-action list in the screenshot has no contribution point in the installed GUI API: `SlotMap` has only `window.bottom`, `session.header`, `session.location.menu`, and `session.panel.end`; `MenuItem` covers session-panel and server menus. The closest supported global action is the featured command palette. See [official GUI plugin docs: Commands and Slots](https://opencode.ai/docs/build/plugins/gui/) and local `node_modules/@opencode/plugin/dist/gui/registries.d.ts`.
- `src/gui.tsx` registers the top-right session header Actions menu. Scheduled Prompts has a Settings page and command; the user approved featuring that existing command in the command palette as the supported alternative to adding the unsupported Home quick-action entry.
- `src/provider-usage/ui/dashboard.css` set scrollable `.codex-panel-content` and `.codex-body`; the quota tab now suppresses the outer scroll container with a more-specific selector so `.codex-body` owns scrolling. The prior plugin dimensions are confirmed from its local source.
- `src/provider-usage/ui/analytics-view.tsx` surfaces the thrown RPC error from `load`; `src/gui.tsx` calls `ctx.client.rpc(ProviderUsage).analytics(...)`.
- The analytics RPC contract used a JSON Schema `pattern` on optional `sessionID`. The running OpenCode 2.5.0 RPC validator rejects schemas containing `pattern` unless pattern validation is explicitly enabled, before the handler runs; its error is reduced by the UI to the generic fallback. The handler already checks ID length/control characters, so the schema regex was redundant and has been removed.
- `src/provider-usage/server.ts` validates analytics inputs and delegates to `readAnalyticsFromDatabase`.
- `src/scheduled-prompts/ui/register.tsx` wraps the shared panel in `SettingsLayout`, whose `title` and `description` duplicate the panel's own header in `src/scheduled-prompts/ui/panel.tsx`.
- `ScheduledPromptsPanel` renders a toolbar create button and a second create button in the empty state. The shared panel is used both in settings and a side panel, so changes should preserve that other surface.
- Settings currently passes only `ctx.sessions.current()?.server.id` to the panel. The official installed GUI API exposes `ctx.servers.list()`; `ctx.sessions.current()` is documented as undefined on Home, draft, and before the interface mounts. With no active session and no saved tasks, `refreshSessions` therefore has no server ID and never invokes the sessions RPC. This is a source-confirmed failure path and a likely explanation for the screenshot; the exact screen state at capture is not independently known.
- The task editor uses a native `<select>` with no text filter. Filtering returned rows locally can retain their `(serverID, sessionID)` identity and avoid extra server calls.
- The screenshot follow-up showed all visible required fields populated alongside the generic save validation error. The option value encoded `(serverID, sessionID)` with a NUL delimiter; switched to a JSON tuple key and added a pure round-trip regression test. The screenshot also showed the create action remaining visible (disabled) while the editor was open; it is now hidden until the editor closes.
- The custom `chatgpt` and `quota` SVGs were registered in `Plugin.define`, but UI calls passed their raw string names instead of the context-provided registered icon tokens. The GUI API exposes declared icons through `ctx.icons`; wiring those tokens lets the OpenAI row show its brand mark and the modal title show the quota-purpose icon.
- `package.json` defines `npm test`, `npm run typecheck`, and `npm run build:gui`. Existing tests cover analytics reader/server behavior but do not render Solid UI in a browser.
- No repository `DESIGN.md` was found. The supplied screenshot and existing OpenCode theme tokens are the visual reference.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Keep settings-only layout differences explicit while retaining the reusable panel surface. | Remove the panel header/create affordance everywhere; duplicate the entire panel. | Settings should use host chrome once, while the standalone side panel still needs its own context. Prefer a small explicit presentation option. |
| Supply session enumeration from the host's listed servers, not only the mounted session. | Depend on `ctx.sessions.current()` or query only a server inferred from existing tasks. | Settings is available without a mounted session, and a new user may have no tasks; the installed GUI API exposes listed servers. Retain existing task server IDs for tasks bound to endpoints no longer listed. |
| Filter the loaded options locally with a labeled text input and encode selected server/session IDs as a JSON tuple. | Add server-side search/pagination or replace the select with a custom combobox; join IDs with a delimiter. | The session API returns a server-scoped list and has no pagination in the available contract; a text input plus native select preserves keyboard selection. JSON encoding avoids control-character delimiters being sanitized by HTML form controls and supports IDs containing punctuation. |
| Fix the analytics root cause rather than suppressing the visible error. | Replace all failures with a generic empty state; silently fall back to zero data. | Fallback would hide local database/schema/runtime faults and misrepresent usage. Preserve read-only behavior and meaningful safe errors. |
| Use prior standalone plugin source as the modal size baseline if available; otherwise document the best verifiable local reference before choosing dimensions. | Guess pixel values from the screenshot. | Avoid arbitrary dimensions and preserve known prior behavior where source evidence exists. |
| Show one concise summary per provider's selected active account; never include account identity, and omit OpenRouter's “Crédito” label. | Prefer OpenRouter globally; show every configured account; override host DOM width; combine percentages across accounts. | The user explicitly requested active accounts per provider and no account names. The host owns capsule width; include as many provider percentages as fit, use `+N` for overflow, and retain all details in the accessible name/dashboard. |
| Select only among configured OpenRouter accounts in the quota dashboard. | Add credential entry/storage or switch auth configuration directly. | Preserve OpenCode's credential ownership and avoid creating a second secret-management path. |
| Retain the existing scheduler Settings page as the approved Settings-area shortcut and register a new Actions-menu item. | Create a parallel navigation system or duplicate scheduler UI. | The current plugin API has no global sidebar slot. Reuse the same scheduler surface and preserve existing menu behavior. |
| Feature the existing scheduler command in the command palette as the Home quick-action alternative. | Add an unsupported Home action or create another navigation surface. | The GUI plugin API supports a featured command but has no Home quick-action slot; the user approved this alternative. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Host GUI may provide its own scroll container. | CSS can leave nested scrollbars or clip content. | Validate computed scroll ownership in the packaged GUI/runtime when available, plus source-level CSS checks. |
| Analytics failure may depend on installed OpenCode runtime/database path or schema. | A unit-only fix may miss the environment-specific cause. | Trace RPC to reader, add regression coverage for the discovered failure, and distinguish source tests from manual runtime evidence. Do not inspect message payloads. |
| Shared scheduled panel is used in multiple surfaces. | Removing repeated UI globally could regress the side panel. | Add a settings-specific presentation option and verify both usage contexts. |

### Open questions

- None. The Home quick-action limitation and approved featured command-palette alternative are documented above. The user-reported host validation is sufficient to close this update; the agent's lack of independent runtime observation remains explicit.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Diagnosis and regression checks | Task 1 | Modal baseline and analytics root cause are supported by source/runtime evidence; focused tests reproduce relevant failures without using live credentials/data. |
| 2. Provider usage fixes | Task 2 | Modal matches the established prior presentation as far as evidence allows, has one intended vertical scroll surface, detailed usage loads under the supported runtime/path contract, the pill shows each provider's selected active account with percentages but no account identity or OpenRouter “Crédito” label, and configured OpenRouter accounts can be selected in the dashboard. |
| 3. Scheduled-prompts UX, session discovery, and navigation | Task 3 | Settings view has one title/subtitle and one create action; session choices load without a current session and are searchable; panel view retains suitable context and an accessible create flow; the Settings-area entry remains available, the Actions-menu item opens the same scheduler surface, and its command is featured in the palette. |
| 4. Final verification | Task 4 | Focused tests, full `npm test`, `npm run typecheck`, `npm run build:gui`, and final diff review pass; user-reported manual validation and its evidence limits are recorded. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/provider-usage/ui/dashboard.css` | Restore prior composer-panel sizing (`width: min(874px, calc(100vw - 56px))`, `max-height: min(820px, calc(100vh - 128px))`) and assign one vertical scroll owner per active tab. | The previous source is available at the user-provided `opencode-provider-usage` workspace; retain the existing 656px inner panel and viewport safety margins unless a runtime constraint requires otherwise. |
| `src/provider-usage/analytics-reader.ts` and/or RPC caller/contract | Fix only the diagnosed path/runtime/schema/contract incompatibility. | Keep database access read-only; do not hide genuine errors or expose sensitive data. |
| `src/provider-usage/ui/analytics-view.tsx` | Adjust error handling only if needed to surface a useful safe failure and retry path. | Avoid replacing actual errors with fabricated empty usage. |
| `src/gui.tsx` | Pass registered `ctx.icons.chatgpt`/`ctx.icons.quota` tokens to the account row, composer pill, analytics view, and quota modal title. | Type the composed GUI setup against the declared icon map; retain the OpenAI mark and distinct quota-purpose chart icon. |
| `src/gui.tsx`, `src/provider-usage/format.ts`, `src/provider-usage/ui/dashboard.tsx` | Render concise summaries of selected active accounts across providers, with an accessible full summary; omit account identity and OpenRouter's “Crédito” label. | Group by provider ID, do not combine percentages between providers/accounts, and respect host-owned pill sizing. Keep account activation and identity in the dashboard; use only the existing `ctx.credential.activate` contract after explicit user choice. |
| `src/scheduled-prompts/ui/register.tsx`, `src/scheduled-prompts/ui/panel.tsx`, `src/scheduled-prompts/ui/editor.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/i18n.ts` | Add settings-specific presentation behavior; discover sessions across listed servers without requiring a current session; add localized, accessible client-side session filtering and clear empty/error states. | Preserve server-scoped task identity, existing locale catalogs, and side-panel behavior. |
| `src/gui.tsx` and scheduled-prompts navigation registration | Add the localized top-right Actions-menu item and feature the existing scheduler command in the palette; retain its Settings-area page. | There is no global app-sidebar or Home quick-action plugin slot; reuse the existing command and surface rather than adding a host workaround. |
| `src/scheduled-prompts/main.ts`, `src/scheduled-prompts/contract.ts` | Change only if the diagnosed enumeration flow requires RPC/endpoint adjustments. | Keep IPC validated and every task bound to its chosen server. |
| `tests/` | Add or extend focused analytics, session-discovery, filter, and scheduled UI regression tests; add CSS/layout assertions where the current framework supports them. | Follow Vitest conventions; no provider API calls or real prompts. |
| `docs/updates/002-integrated-usage-scheduled-prompts-ux-fixes/` | Track stable tasks, exact verification evidence, and chronological decisions. | Keep registry, plan, execution, and history synchronized. |

## 6. Completion boundary

- Required criteria: All user-reported defects and follow-up requests above are addressed, with unrelated surfaces, configured credentials, and user data preserved.
- Required verification: Focused regression tests; `npm test`; `npm run typecheck`; `npm run build:gui`; inspect final diff; record user-run manual validation separately from agent-run automated checks.
- Documentation to update: This update's plan, execution, history, and registry; response guidance and update templates for separating automated test evidence from user-run manual validation scenarios.
- Rollback or cutover boundary: Local source changes only. Do not install, publish, deploy, migrate, or alter the live plugin configuration.
- Conditions for `completed`: Every acceptance criterion has evidence and limitations are explicit. User-reported validation may close manual UI criteria when recorded as such; do not represent it as agent-observed runtime evidence. If exact old dimensions cannot be evidenced, record the agreed/proven substitute instead of claiming parity.
