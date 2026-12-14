# Execution Checklist — 011: Provider Usage Modal and Composer Pill Corrections

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this technical checklist after the settings SDK/storage reconnaissance is reconciled with the plan and before implementation is authorized. No product implementation or verification has started.

## Phase 1: Provider usage status and modal

### Task 011-01: Align the modal refresh action

**Description:** Move the existing refresh action to the trailing edge of the tab row without changing its refresh behavior.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/ui/panel.tsx`, `src/provider-usage/ui/dashboard.css`, `tests/provider-usage-layout.test.ts`, `tests/provider-usage-ui-adoption.test.ts`.

**Acceptance criteria:**

- [ ] On both `Cotas` and `Uso` tabs, the refresh control is the trailing control in the tab row.
- [ ] Activating refresh invokes the existing refresh callback and keeps the existing busy/disabled behavior.

**Verification:**

- [ ] Automated: focused layout/UI adoption tests cover the tab-row structure and refresh action.

**User validation cases (manual):**

- [ ] Setup: updated plugin available in Desktop. Steps: open the usage modal and select each tab. Expected: refresh remains at the far right of the tab row on both tabs.
- [ ] Setup: updated plugin available in Desktop. Steps: activate refresh. Expected: refresh runs once and the existing busy state is visible until it finishes.

**Results / evidence:**

- Not run; planning only.

### Task 011-02: Show aggregate partial status only in the footer

**Description:** Remove the duplicate aggregate header message and use the warning icon beside the footer's `Consulta parcial`; preserve distinct stale, loading, general-error and per-account states.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/ui/dashboard.tsx`, `src/provider-usage/ui/dashboard.css`, `tests/provider-usage-layout.test.ts`, `tests/provider-usage-ui-adoption.test.ts`.

**Acceptance criteria:**

- [ ] When at least one account query fails, the header does not render the aggregate `Parcial` label.
- [ ] In that same state, the footer renders one warning icon immediately before the `Consulta parcial` label.
- [ ] Refreshing, stale-data, whole-query error and individual account warnings retain their distinct existing indicators.

**Verification:**

- [ ] Automated: focused layout/UI tests cover the partial header/footer and preserved neighboring states.

**User validation cases (manual):**

- [ ] Setup: updated plugin with one successful provider and one failed provider query. Steps: open the quota modal. Expected: no aggregate `Parcial` in the header; footer shows the warning icon and `Consulta parcial` once; the failed account still has its own warning.

**Results / evidence:**

- Not run; planning only.

## Phase 2: Provider quota interpretation

### Task 011-03: Diagnose both Google quota routes

**Description:** Correct credential-to-adapter matching and quota retrieval for `Gemini CLI` and `Google AGY`; never send a Google API key to an OAuth-only quota endpoint or show unsupported/fabricated quota values.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/quota-adapters.ts`, `src/provider-usage/server.ts`, `tests/quota-adapters.test.ts`, provider usage translation catalogs if new status copy is needed.

**Acceptance criteria:**

- [ ] A supported OAuth fixture with a project ID produces the correct quota window for both Google routes using their respective endpoint response shapes.
- [ ] A resolved Google API key is not sent to either OAuth-only endpoint and does not produce a successful quota result.
- [ ] Missing project ID, unsupported credential, HTTP failure and malformed response are represented as unavailable/failed data without invented percentages or exposed credentials.

**Verification:**

- [ ] Automated: focused adapter tests mock fetch and credential resolution for both routes, success and failure cases.
- [ ] Automated: server error sanitization tests assert that returned diagnostics contain no access token or credential material.
- [ ] Manual/authenticated: not planned without separate authorization; mock evidence does not establish live provider support.

**User validation cases (manual):**

- [ ] Setup: updated plugin with existing Google connections. Steps: refresh quotas for Gemini CLI and Google AGY. Expected: supported OAuth connections show provider-reported values; unsupported credentials show unavailable/failed status without fabricated percentages.

**Results / evidence:**

- Not run; planning only.

### Task 011-04: Clarify the OpenRouter key-limit percentage

**Description:** Present OpenRouter's provider-reported key-limit remainder as such; do not imply that a positive percentage guarantees affordability of every model request. Request-level preflight is excluded.

**Dependencies:** None.

**Files or interfaces:** `src/provider-usage/quota-adapters.ts`, `src/provider-usage/format.ts`, `src/provider-usage/ui/dashboard.tsx`, `tests/quota-adapters.test.ts`, `tests/provider-usage-format.test.ts`.

**Acceptance criteria:**

- [ ] An OpenRouter response with a key limit and remaining-limit value is labeled as the key's spending limit (not generic `Crédito` or `Disponível`) and is not presented as a guarantee of request availability.
- [ ] The fallback calculation from provider-reported usage and key limit retains its current bounded percentage behavior.
- [ ] Other providers' generic availability labels and quota calculations are unchanged.
- [ ] The Toolkit does not estimate or claim whether a specific `max_tokens` request is affordable.

**Verification:**

- [ ] Automated: mocked adapter tests cover `limit_remaining / limit`, the `usage / limit` fallback, and absent/invalid limit data.
- [ ] Automated: formatting/UI tests assert the specific OpenRouter key-limit label, absence of generic `Disponível` for OpenRouter, and unchanged neighboring provider status.

**User validation cases (manual):**

- [ ] Setup: updated plugin with an OpenRouter key-limit response available. Steps: open the quota modal. Expected: the percentage is identified as the key's spending limit, not generic credit or model availability.

**Results / evidence:**

- Not run; planning only.

## Phase 3: Toolkit settings and composer pill

### Task 011-05: Add the initial Toolkit settings block

**Description:** Add a standalone Settings page titled `Toolkit` with one usage/pill provider-selection block, using the host-supported page/section contract. Persist selected providers in the plugin's global store. Do not add placeholder blocks for capabilities without settings.

**Dependencies:** Settings contribution and persistence reconnaissance (complete).

**Files or interfaces:** `src/gui.tsx`, new `src/provider-usage/ui/settings.tsx`, `src/i18n.ts`, global plugin store declaration; new `tests/provider-usage-settings.test.ts`.

**Acceptance criteria:**

- [ ] Host Settings contains a standalone `Toolkit` page with one provider-usage/pill settings block; it contains no empty placeholder blocks for other plugin capabilities.
- [ ] The provider switch list contains providers represented in quota-account results, including account-level query failures; newly available provider IDs are selected by default.
- [ ] On first use, every eligible provider is selected.
- [ ] The preference is keyed by provider ID, not credential ID; connecting another account for the same provider does not create another provider switch.
- [ ] The selected-provider preference persists across host windows/restarts according to the supported storage contract.
- [ ] Deselecting every provider is allowed and results in no provider summaries in the composer pill.
- [ ] Loading, no account records, and global query failure are distinguishable in Settings and do not silently become an explicit empty selection.

**Verification:**

- [ ] Automated: settings/persistence tests cover first-use defaults, changes, empty selection and restoration from persisted state.
- [ ] Automated: settings contribution test confirms the section/block registration and that no empty future blocks are registered.

**User validation cases (manual):**

- [ ] Setup: updated plugin available in Desktop. Steps: open Settings → Toolkit, deselect one provider, restart/reopen the app, then deselect all. Expected: the selection persists; with an empty selection the pill shows no provider summaries.

**Results / evidence:**

- Not run; planning only.

### Task 011-06: Apply provider selection and fit behavior to the pill

**Description:** Filter only the pill's provider summaries using the saved selection; show selected summaries that fit and use `+N` for the remainder. Do not change quota collection or the modal's full provider list.

**Dependencies:** Task 011-05.

**Files or interfaces:** `src/gui.tsx`, `src/provider-usage/format.ts`, `tests/provider-usage-format.test.ts`, `tests/provider-usage-summary.test.ts`, `tests/provider-usage-settings.test.ts`.

**Acceptance criteria:**

- [ ] Only selected providers contribute a summary to the pill; unselected providers remain available in the modal.
- [ ] At the existing 260 px composer summary-width budget, if at least three selected providers have quota summaries, the pill displays at least three provider summaries without opening it.
- [ ] At narrower widths or with longer names, the pill displays as many selected summaries as fit and `+N` counts only selected summaries omitted from the visible text.
- [ ] An explicitly empty selection produces no provider summary pill; the existing no-account/loading/error fallback remains available when the user has not explicitly deselected providers.

**Verification:**

- [ ] Automated: formatting/summary tests cover selected and unselected providers, first-use selection, empty selection, three-or-more visible summaries, narrow width, long labels and `+N` accounting.
- [ ] Manual/Desktop: source tests do not establish host-rendered width; confirm fit in the host at representative window widths and zoom.

**User validation cases (manual):**

- [ ] Setup: updated plugin with at least four eligible provider summaries. Steps: select three or more in Settings → Toolkit and inspect the composer at the default 260 px summary budget and a narrow window. Expected: at least three summaries are visible at the default budget; narrow layouts use `+N`; unselected providers do not appear in the pill but remain in the quota modal.

**Results / evidence:**

- Not run; planning only.

## Planned verification commands

- Focused automated tests: `npm test -- tests/provider-usage-layout.test.ts tests/provider-usage-ui-adoption.test.ts tests/provider-usage-settings.test.ts tests/provider-usage-summary.test.ts tests/provider-usage-format.test.ts tests/quota-adapters.test.ts`
- Full automated suite: `npm test`
- Type checking: `npm run typecheck`
- GUI production build: `npm run build:gui`

Run focused tests while implementing; run all final checks after reconciling all tasks. Authenticated Google or OpenRouter requests, Desktop installation, rollout and cutover are separate from mocked local checks and require separate authorization.

## Final checkpoint

- [ ] All accepted criteria have evidence from automated or manual checks.
- [ ] Desktop layout, Google verification and OpenRouter key-limit/request-affordability boundaries are recorded separately from local tests.
- [ ] The registry, plan and history agree on state and remaining work.

**Planning-record verification:** `git diff --check` — PASS, exit 0; inline PowerShell checks for the three update records and registry links, one registry row for ID `011`, pending plan state, and trailing whitespace — PASS, exit 0.

**Product verification:** Not run; planning only. Automated product tests, typecheck, build, Desktop rendering and provider requests remain unrun.
