# Spec: Provider Quotas and Usage Analytics — V1

## Objective

Integrate the full behavior of `opencode-provider-usage` into the
`opencode-toolkit` package so users can remove the standalone provider
plugin after parity is verified. Provide provider quota/account status and
local usage analytics in the Toolkit GUI, available from the composer pill
and a native session side panel. Keep credentials and usage data on their
existing OpenCode/local storage paths.

## Tech Stack

- OpenCode GUI plugin API `@opencode/plugin` 2.5.1.
- TypeScript, SolidJS, and Vite.
- Node.js 22.12 or newer; npm.
- Vitest for repository tests.
- OpenCode's existing integrations and local SQLite database.

## Commands

- Build: `npm run build:gui`
- Test: `npm test`
- Typecheck: `npm run typecheck`

## Project Structure

- `src/provider-usage/` — quota adapters, result types/RPC contract,
  account status, refresh/reset logic, and formatting.
- `src/provider-usage/analytics.ts` — pure usage aggregation and range
  filtering.
- `src/provider-usage/analytics-reader.ts` — read-only local OpenCode DB
  access.
- `src/provider-usage/ui/` — quota dashboard, composer summary/popover,
  native session panel, analytics views, and styles.
- `src/i18n.ts` — localized Toolkit strings, following the existing
  Toolkit locale catalog.
- `tests/` — adapter, privacy, analytics, formatting, reset-event, and
  localization tests, adapted to Vitest.

Names and exact file boundaries may be refined during the approved plan,
without changing the behavior or privacy boundaries in this spec.

## Code Style

Follow the Toolkit's TypeScript/SolidJS conventions. Keep quota adapters
and analytics aggregation testable independently of the GUI. Example
result handling:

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
- Verify the native side panel exposes both `Cotas` and `Uso` from session
  Actions, the right-side panel launcher, the `+` menu, and its dedicated
  keyboard shortcut; keep the composer popover available independently.
- Verify the native side panel fills its host-provided height without
  inheriting the ComposerPill's height cap, and the shared refresh button
  remains trailing and vertically centered in the tab row on both surfaces.
- Verify Cotas/Uso tab labels are left-aligned and have a small leading
  host icon without changing tab names or accessibility semantics.
- Verify simultaneous composer-popover and side-panel rendering has unique
  tab/analytics ARIA IDs and keyboard-accessible analytics-table overflow.
- Run `npm test`, `npm run typecheck`, and `npm run build:gui` after
  implementation. Actual provider API behavior requires separate
  authenticated/manual verification and must not be claimed from mocked
  tests.

## Boundaries

- Always: use OpenCode's configured integrations for credentials; keep
  local usage history read-only and local; preserve source behavior for
  errors, unavailable quotas, and supported providers; translate new UI
  strings using the Toolkit's locale system.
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
- The complete quota and usage views are accessible from both the composer
  pill popover and the native session side panel; Actions, side-panel
  launcher/`+`, and the dedicated shortcut open the same side panel. Its
  content adapts to the host block's available height, and refresh stays
  trailing and vertically centered in the shared tab row. Tabs are left
  aligned and show a host icon before each localized label.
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

## Open Questions

- None. Source plugin optional environment variables and OS/provider
  prerequisites must be documented during implementation without exposing
  their values.
