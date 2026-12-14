# Update Plan — 011: Provider Usage Modal and Composer Pill Corrections

## Update status

- **ID:** `011`
- **Status:** `pending`
- **Created:** `2026-12-14`
- **Last updated:** `2026-12-14`
- **Situation:** Product decisions and host contracts are confirmed. The technical plan and focused checklist are ready for owner review; implementation has not started.
- **Next action:** Review/approve the plan and checklist. Implementation requires separate explicit authorization.
- **Dedicated session title:** `Atualização 011 - Uso de tokens - Pendente`
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related:** [Toolkit Design System](../../../DESIGN.md), [Update 002](../002-integrated-usage-scheduled-prompts-ux-fixes/plan.md)

## 1. Request, proposal, and scope

### Request and context

The owner requested planning only. In the Desktop provider-usage modal, the refresh control sits next to `Cotas` and `Uso` instead of at the far right. The partial-query status appears in both the quota heading and the footer. The quota view reports a provider-query failure for Google entries. The pill at the chat composer shows two provider summaries and represents the remaining two with `+2`.

### Sources

- `image.png` (modal), supplied 2026-12-14: baseline for the modal, tabs, account cards and footer. `Gemini CLI` and `Google AGY` both show `Gemini API key`, `Autenticação não verificada`, `Dados parciais`, and `Falha ao consultar o provedor`. The capture establishes the symptom, not its cause.
- `image-2.png` (composer pill), supplied 2026-12-14: baseline for the pill's compact summary and overflow count. These are attachments in the planning session; the modal image is not copied into the repository because it contains a personal account identifier.
- `image.png` (OpenRouter request error), supplied 2026-12-14: a second attachment with the same displayed filename; it reports a rejected request for up to 128,000 tokens when only 80,000 were affordable. It establishes request-level rejection, not an error in the key-limit percentage calculation.

### Differences from the source

The owner explicitly requested these changes to the captured state: move the refresh button to the right edge of the modal's tab row; remove the upper aggregate `Parcial`; replace the footer dot with the warning triangle to the left of `Consulta parcial`; investigate and correct the Gemini quota failure; size the composer pill to expose at least three provider summaries when available. The owner also proposed a dedicated `Toolkit` section in Settings, divided into blocks by plugin capability; start with only a block for the pill/usage preference and add blocks for other capabilities only when they acquire settings. The owner added an OpenRouter model request that was rejected with “This request requires more credits, or fewer max_tokens. You requested up to 128000 tokens, but can only afford 80000,” despite the usage modal showing 100%; investigate whether the quota signal accurately describes the request's affordability. Other account states, tab labels, footer controls and timestamp are not redesign targets.

### Objective and scope

Make refresh easy to find, show the aggregate partial status only once, report Google quota data accurately, and make the chat pill more informative without breaking the composer.

- Included: provider-usage modal, its global partial state, Google quota diagnosis and correction for the confirmed routes, the composer pill, a dedicated Toolkit settings section with the currently needed usage/pill preferences, and diagnosis/correction of the OpenRouter availability-versus-request-affordability discrepancy.
- Excluded: redesign of account cards and tabs, changes to the separate bottom quota strip, changes to token-usage calculations, credential changes, and unrelated provider fixes.

## 2. Procedure, conditions, and authorization

- Authorized: planning and read-only repository review.
- Implementation gate: **Not ready**. Confirm the conceptual decisions, complete and review the technical plan and checklist, and obtain explicit authorization before implementation.
- Separately authorized: authenticated provider checks, changes to credentials or installed copies, and publishing. Use synthetic responses for local regression checks; never record account identifiers, secrets, or raw auth material.

## 3. Analysis and decisions

### Current state and affected contracts

The Design System identifies `src/gui.tsx` as the contributor of the composer pill, with OpenCode owning the pill and popover frame and Toolkit owning their content. Toolkit applies a 260 px summary-width budget in `src/gui.tsx`; the installed `ComposerPill` declaration (`node_modules/@opencode/plugin/dist/gui/registries.d.ts`) says long labels truncate and exposes no pill-width setting. The provider quota dashboard and its styles are under `src/provider-usage/ui/`.

Current `src/provider-usage/quota-adapters.ts` requires an OAuth access token and a project ID for both Google quota routes before sending a request; the routes use distinct endpoints. The capture's connection label does not prove which credential the adapter resolved. The source confirms local failure conditions, not which condition affected this account. Verify credential-to-route matching and endpoint support before committing to a fix; do not replace a supported host control with a bespoke pill or add an unofficial authentication flow by default.

For OpenRouter, `src/provider-usage/quota-adapters.ts:650–663` queries `/api/v1/key` and derives the displayed `Crédito` remainder percentage from `limit_remaining / limit`, falling back to `usage / limit`. `src/provider-usage/format.ts:73–92` maps any positive remaining percentage to the generic availability label `Disponível`; `src/provider-usage/ui/dashboard.tsx:421–448` renders the remaining percentage. The Toolkit source contains no `max_tokens`/`maxTokens` or request-specific affordability estimator. The supplied error gives a request boundary (128,000 requested vs 80,000 affordable) that the current plugin does not receive or calculate.

The pinned `@opencode/plugin` 2.5.1 SDK exposes `SettingsPage`: omit `page` for a standalone Settings page and use its `title` as the navigation label (`node_modules/@opencode/plugin/dist/gui/registries.d.ts:387–423`). The only custom `group` value in this contract is `"about"`; a host navigation group named `Toolkit` is not supported. Toolkit can render a page title and capability blocks with `SettingsLayout`/`SettingsSection` (`node_modules/@opencode/plugin/dist/gui/host-apis.d.ts:1921–1940`). `Store.global` provides persisted app-wide state loaded before GUI setup (`node_modules/@opencode/plugin/dist/gui/core.d.ts:419–445`); `ctx.storage.store` is synchronized across windows (`node_modules/@opencode/plugin/dist/gui/host-apis.d.ts:1001–1013`). There is no existing Toolkit `SettingsPage` or settings store in `src/gui.tsx:485–490`; saved/reusable prompt registration code also has no settings page. Settings rows support `Switch` and single-choice `Select`, not a multi-select control, so per-provider switches are the native fit.

### Read-only findings to carry into the technical plan

| Area | Source evidence and limit |
|---|---|
| Refresh | `src/provider-usage/ui/panel.tsx:35–80` nests the refresh action inside the `tablist`; `dashboard.css:553–568` puts the auto margin on the inner button. A Tooltip wrapper could prevent that margin from aligning the flex item; this is not yet confirmed in Desktop. |
| Partial status | `src/provider-usage/ui/dashboard.tsx:73–86,110–130,247–252` renders the same aggregate account-issue signal twice. Do not remove separate stale, loading, failed-query, or account-level states. |
| Google | `src/provider-usage/quota-adapters.ts:63–71,433–449,953–1003` shows that both adapters iterate connections under the same Google integration, even though the query path rejects a resolved API key before any request. `src/provider-usage/server.ts:184–193` maps different causes to the same generic failure. Distinguish API-key versus OAuth connections by reliable metadata, not by display label. Cover mismatches, missing project ID, and sanitized failures as well as successful fixture responses. |
| Pill | `src/provider-usage/format.ts:135–145,176–212` reduces eligible summaries and adds `+N`; a provider omitted by the pill is not necessarily absent from the quota data. `tests/provider-usage-format.test.ts:293` covers the old two-summary result at 260 px. Review that expectation after the owner's decision and distinguish summary-format checks from rendered host measurements. |
| OpenRouter | `src/provider-usage/quota-adapters.ts:650–663,985–993,1010–1024` stores a key-limit percentage as a generic quota window; `src/provider-usage/format.ts:73–92` calls a positive percentage `Disponível`. There is no `max_tokens`, model-cost, or per-request affordability calculation in Toolkit source. Current behavior measures the reported key limit, not whether a particular request is affordable. |
| Settings/pill state | `src/gui.tsx:141–155` currently shows generic fallback pills when no provider summary is available; the new explicit-empty preference must be distinct from no quota data, an empty account list, and query failure. `src/provider-usage/format.ts:135–145` selects active accounts per provider ID. |

### Confirmed product decisions

- Settings will have one dedicated `Toolkit` section with capability-grouped blocks; only the current usage/pill block is added now. Future capabilities gain blocks only when they have configurable options.
- The initial usage/pill block lets the user select providers, not set a numeric maximum. All eligible providers are selected by default; no provider summaries appear when selection is empty. Show selected providers when space permits and use `+N` for selected providers that do not fit.
- Both `Gemini CLI` and `Google AGY` quota routes are included in the diagnosis and correction.
- OpenRouter's percentage is clarified as key-limit remainder, not request-level affordability. Label the metric as the key's spending limit rather than generic `Crédito`/`Disponível`; do not imply that every specific model request is viable. A request-level preflight is not in scope without reliable model, request and cost inputs.
- The Settings surface is a standalone page titled `Toolkit`, not an arbitrary navigation group. Its provider switches list providers represented in quota-account results, including account-level query failures; newly available providers are selected by default.

### Open questions

None. Product decisions are confirmed; proceed with the technical plan and checklist as written.

### Dependencies and risks

The host may constrain the pill width; SDK `ComposerPill` truncates long labels and exposes no width setting, so the implementation owns summary compaction and Desktop rendering must prove fit. The GUI plugin API is experimental and is pinned here at `@opencode/plugin` 2.5.1; use only the installed `SettingsPage`, `Store.global`, and host controls. The Google display labels do not establish which credentials were used successfully or whether either upstream quota endpoint supports that credential type. Separate unsupported combinations, authentication problems, and actionable plugin defects before choosing a fix.

## 4. Phases and acceptance criteria

1. **Planning:** Product decisions are resolved; the technical plan and checklist specify affected contracts, dependencies and verification.
2. **Modal:** When the modal is open, the refresh button sits at the right edge of the same row as the tabs. Selecting it continues to refresh quotas. When a query is partially successful, one aggregate `Consulta parcial` appears in the footer, preceded by the warning triangle, and no aggregate `Parcial` appears in the heading. Per-account warnings remain available.
3. **Toolkit settings:** Opening host Settings reveals a standalone page titled `Toolkit` with one block for provider-usage/pill preferences. The switch list contains providers represented in quota-account results, including account-level query failures. While quota results are loading, the block indicates loading; if no provider accounts are returned, it indicates that no providers are available; a global query error is not presented as an empty user selection. On first use and when a new provider becomes available, it is selected by default; when all currently listed providers are deselected, the pill shows no provider summaries. No empty blocks appear for future capabilities.
4. **Google quota:** For each confirmed route, a supported successful response yields real quota values. When quota data is unsupported, absent or cannot be retrieved, the card does not present invented values or a successful quota query. Final criteria depend on the confirmed routes and their supported authentication methods.
5. **OpenRouter availability:** When the key-limit endpoint reports 100% remaining, the UI labels the metric as the key's spending limit rather than generic `Crédito` or `Disponível`, and does not imply every request is viable. The Toolkit does not issue a request-specific affordability prediction in this scope.
6. **Pill:** The pill uses only selected providers; when no provider is selected it shows no provider summaries. At the existing 260 px composer summary-width budget, when at least three selected providers have quota summaries, at least three are visible without opening the modal; remaining selected providers are represented by `+N`.

## 5. Technical plan

Register a standalone `SettingsPage` titled `Toolkit` and render a `SettingsLayout` with one initial `SettingsSection`; persist provider selection in a global store using one native `Switch` per provider in quota-account results. Store preference semantics so first use and newly available providers default to selected while explicit deselection, including an empty selection, is preserved. Reuse the GUI's quota result/error/loading state for the settings provider list; distinguish explicit empty selection from loading, no account records and global query failure. In the pill, filter selected provider IDs after selecting the active account per provider; do not filter quota collection. Keep the existing host-owned `ComposerPill` frame and automatically fit the summary within its available width. Request-level affordability estimates are explicitly excluded.

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/provider-usage/ui/panel.tsx`, `dashboard.css` | Put the existing refresh action at the trailing edge of the tabs row, outside the tablist semantics while preserving its host button, tooltip, callback and busy state. | Toolkit owns the wrapping row; the host owns `IconButton`/`Tooltip`. Verify the Desktop-rendered result. Task `011-01`. |
| `src/provider-usage/ui/dashboard.tsx`, `dashboard.css` | Remove only the duplicate aggregate `Parcial` header indicator; show the warning icon before the footer's `Consulta parcial`. Preserve stale, loading, overall error and per-account warnings. | Task `011-02`; UI state conditions are tested outside the render layer. |
| `src/provider-usage/quota-adapters.ts`, `server.ts` | Diagnose and correct matching of Google OAuth connections to both Gemini CLI and Google AGY endpoints; reject unsupported credentials before fetch and preserve sanitized failures. | Both provider IDs share the Google integration but require OAuth access and project ID. Do not infer credential type from labels. Task `011-03`. |
| `src/provider-usage/quota-adapters.ts`, `format.ts`, `ui/dashboard.tsx`, locale catalogs | Label OpenRouter quota as the key's spending limit, remove the generic `Disponível` interpretation for this provider, and avoid classifying the percentage as a guarantee that model requests are affordable. Keep provider-reported ratio/fallback math and avoid preflight prediction. | The host/plugin request path does not expose model `max_tokens` or cost. Task `011-04`. |
| `src/gui.tsx`, new `src/provider-usage/ui/settings.tsx`, `src/i18n.ts` | Register the standalone `Toolkit` Settings page and one usage/pill provider-selection block using host `SettingsLayout`/`SettingsSection`/`SettingsRow`/`Switch`; register `Store.global` and apply the preference to the pill. | SDK `@opencode/plugin` 2.5.1; no custom nav group or multi-select. Options derive from provider IDs represented in quota-account results, including account-level failures; newly available IDs default selected. Reuse existing GUI quota loading/error/data state; distinguish empty data from explicit empty preference. Keep Settings registration in GUI/window setup and avoid the existing `localStorage` reset-warning cache. Tasks `011-05` and `011-06`. |
| `src/provider-usage/format.ts`, `src/gui.tsx` | Select active accounts by provider ID, filter selected provider summaries, fit within host width, and count only omitted selected summaries in `+N`. Empty selection shows no provider summaries. | Do not filter provider quota queries or modal data. The OpenCode host owns the capsule width; existing 260 px budget is Toolkit's current summary heuristic. Task `011-06`. |
| `tests/provider-usage-layout.test.ts`, `provider-usage-ui-adoption.test.ts`, `quota-adapters.test.ts`, `provider-usage-format.test.ts`, `provider-usage-summary.test.ts`, new `provider-usage-settings.test.ts` | Cover modal states/layout, Google adapter credential and response cases, OpenRouter key-limit percentage semantics, settings defaults/persistence/empty selection, and pill provider/overflow logic. | Run focused and final commands listed in `execution.md`; local tests use synthetic data, not live provider calls. |

## 6. Completion boundary

Do not mark complete without evidence for the agreed modal, Toolkit Settings, Google, OpenRouter and pill criteria, including rendered Desktop layout evidence and an explicit record of what provider behavior was verified with synthetic data versus an authorized live or user-run check. No installation or rollout is implied by this plan. The plan is ready for owner review; plan approval does not authorize implementation.
