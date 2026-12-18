# Spec: Provider Quotas and Usage Analytics — V1

## Objective

Integrate the full behavior of `opencode-provider-usage` into the
`opencode-toolkit` package so users can remove the standalone provider
plugin after parity is verified. Provide provider quota/account status and
local usage analytics in the Toolkit GUI: quota summaries in the composer pill
and bottom strip, account status/actions in the provider panel, and detailed
usage in its own panel. Keep credentials and usage data on their existing
OpenCode/local storage paths.

## Tech Stack

- OpenCode native GUI contract `1.21`, authored against
  `@opencode/plugin` 2.6.2.
- TypeScript for server/domain logic and CommonJS JavaScript with host-native
  UI nodes for the GUI.
- Node.js 22.12 or newer; npm.
- Vitest for repository tests.
- OpenCode's existing integrations and local SQLite database.

## Commands

- GUI contract check: `npm run check:gui`
- Test: `npm test`
- Typecheck: `npm run typecheck`

## Project Structure

- `src/provider-usage/` — quota adapters, result types/RPC contract,
  account status, refresh/reset logic, and formatting.
- `src/provider-usage/analytics.ts` — pure usage aggregation and range
  filtering.
- `src/provider-usage/analytics-reader.ts` — read-only local OpenCode DB
  access.
- `gui/provider-storage-ui.js` and `gui/window-ui.js` — native quota,
  settings, analytics and storage surfaces.
- `gui/locales/*.json` — host-loaded translation catalogs.
- `src/provider-usage/ui/` — retained legacy implementation/reference; it is
  not the active native GUI entry.
- `tests/` — adapter, privacy, analytics, formatting, reset-event, and
  localization tests, adapted to Vitest.

Names and exact file boundaries may be refined during the approved plan,
without changing the behavior or privacy boundaries in this spec.

## Code Style

Keep quota adapters and analytics aggregation testable independently of the
GUI. Native window code uses the documented `Server.RpcAsync` API. Provider
Settings/analytics and storage operations target the app-local server;
session-scoped quota reads and account activation target the owning session's
validated server. Example result handling:

```ts
const accounts = await readProviderQuotaAccounts(integration)
return accounts.map((account) => ({
  ...account,
  active: account.id === activeAccountID,
}))
```

## Testing Strategy

- Port and adapt the source plugin tests for analytics, formatting,
  localization, quota adapters, and reset events.
- Verify all 23 source-supported providers remain represented:
  Anthropic (Claude), Claude API, Command Code, Cursor, Gemini CLI,
  GitHub Copilot, Google AGY, Ollama Cloud, OpenAI, OpenCode Go,
  OpenCode Zen, OpenRouter, xAI, Alibaba Coding Plan, Alibaba Token Plan,
  DeepSeek, Kimi Code, Kimi Code (CN), MiniMax Token Plan,
  MiniMax Token Plan (CN), Xiaomi MiMo, Z.ai Coding Plan, and Zhipu Coding
  Plan.
- Mock network calls and integrations; verify missing quota data is not
  fabricated, expired authentication is reported safely, and credentials
  never appear in returned errors/logs.
- Verify usage-history reads use read-only SQLite access, honor database
  path overrides, and do not send local usage history to external services.
- Verify refresh/reset alerts, account switching, quota summary, filters
  (`today`, `24h`, `7d`, `30d`, `90d`, `all`), provider/session filters,
  token/cost totals, model breakdowns, and existing Toolkit locale
  behavior.
- Verify the native quota summary, bottom strip, account panel, and detailed
  usage panel remain independently available, and provider preferences affect
  only the composer summary.
- Verify account activation is explicit and recoverable, quota state is labeled,
  and the bottom strip adapts to the available window width.
- Verify simultaneous composer and panel rendering has unique analytics IDs
  and keyboard-accessible analytics-table overflow.
- Run `npm test`, `npm run typecheck`, and `npm run check:gui` after
  implementation. Actual provider API behavior requires separate
  authenticated/manual verification and must not be claimed from mocked
  tests.

## Boundaries

- Always: use OpenCode's configured integrations for credentials; keep
  local usage history read-only and local; preserve source behavior for
  errors, unavailable quotas, and supported providers; translate visible GUI
  strings in the native locale catalogs.
- Ask first: change credential/environment configuration, make
  authenticated live provider requests for verification, or alter local
  database contents.
- Never: log or return raw secrets; upload local usage history; infer
  quota percentages or reset times when the provider does not report them.
- Quota failover: per-provider policy is persisted server-side
  (fail-closed defaults). When opt-in account switching is enabled and quota
  exhaustion is confirmed, the next eligible account is activated for future
  requests through the existing integration activation path (integration-wide,
  never replaying in-flight work). Configured preset/ask fallbacks prepare the
  routed session's model for subsequent prompts. Due scheduled prompts are
  prepared or paused before dispatch only with proven provider attribution;
  unknown attribution never pauses. Header credential injection and replay
  remain prohibited.

## Success Criteria

- The integrated quota UI covers all 23 source-supported providers and
  retains account state, quota windows, auth/error status, manual and
  automatic refresh, reset notifications, and account actions.
- Quota summaries are available in the composer pill and bottom strip;
  account status/actions and detailed usage are available in separate native
  panels, with localized navigation commands and session-panel actions.
- The integrated usage view retains all source time ranges, session and
  provider filters, token/cost totals, activity, and model breakdowns.
- Usage history is read-only and stays on the machine; credentials remain
  managed by existing OpenCode integrations.
- All inherited behavioral and privacy tests pass after adaptation.
- The feature uses the existing Toolkit GUI/main runtime and does not
  require the standalone provider plugin to remain installed.

## Out of Scope (Deferred)

- Scheduled task management and scheduling; specified by
  `scheduled-prompts`.
- Migration of scheduled-task records; specified by
  `scheduled-data-migration`.
- Provider-side API changes or repair of provider outages.

## Native GUI migration parity follow-up

During the 2026-12-17 cleanup of the retired legacy GUI source, source review
identified missing native refresh/reset notifications and failover/session-model
recovery. Update 016 Task 016-07 has since restored per-server refresh
polling/event handling, persisted and localized reset notices, manual refresh
in loaded provider Settings, and model-catalog/preset remount lifecycle with
synthetic regression coverage. The remaining Task 016-08 gap is the automatic
failover runtime, manual session-model recovery, and per-account/session
exhaustion-episode guards. These remain requirements, not waived behavior.
Complete the native runtime and regression tests before claiming provider
failover parity; Desktop behavior remains separately unverified.

## Open Questions

- None. Source plugin optional environment variables and OS/provider
  prerequisites must be documented during implementation without exposing
  their values.
