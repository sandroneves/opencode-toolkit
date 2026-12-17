import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"
import { groupAccounts } from "../src/provider-usage/format"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

const dashboard = readFileSync(new URL("../src/provider-usage/ui/dashboard.tsx", import.meta.url), "utf8")
const analytics = readFileSync(new URL("../src/provider-usage/ui/analytics-view.tsx", import.meta.url), "utf8")
const panel = readFileSync(new URL("../src/provider-usage/ui/panel.tsx", import.meta.url), "utf8")
const css = readFileSync(new URL("../src/provider-usage/ui/dashboard.css", import.meta.url), "utf8")

function account(
  id: string,
  providerID: string | undefined,
  providerName: string,
  active = false,
): ProviderUsageAccount {
  return {
    id,
    providerID,
    providerName,
    label: `${id}@example.com`,
    email: `${id}@example.com`,
    active,
    ok: true,
    planType: "free",
    limitReached: false,
    authStatus: "ok",
  }
}

function cssRule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? ""
}

test("provider grouping uses active flags and includes every account once in sorted provider groups", () => {
  const accounts = [
    account("zeta-idle", "zeta", "Zeta"),
    account("openai-active", "openai", "OpenAI", true),
    account("anthropic-idle", "anthropic", "Anthropic"),
    account("openai-idle", "openai", "OpenAI"),
    account("zeta-active", "zeta", "Zeta", true),
  ]

  const groups = groupAccounts(accounts)

  assert.deepEqual(groups.inUse.map((item) => item.id), ["openai-active", "zeta-active"])
  assert.deepEqual(
    groups.providers.map((group) => ({
      id: group.id,
      name: group.name,
      accountIDs: group.accounts.map((item) => item.id),
    })),
    [
      { id: "anthropic", name: "Anthropic", accountIDs: ["anthropic-idle"] },
      { id: "openai", name: "OpenAI", accountIDs: ["openai-active", "openai-idle"] },
      { id: "zeta", name: "Zeta", accountIDs: ["zeta-idle", "zeta-active"] },
    ],
  )

  const providerAccountIDs = groups.providers.flatMap((group) => group.accounts.map((item) => item.id))
  assert.equal(providerAccountIDs.length, accounts.length)
  assert.deepEqual([...providerAccountIDs].sort(), accounts.map((item) => item.id).sort())
})

test("provider grouping normalizes provider identity and has deterministic display-name fallbacks", () => {
  const groups = groupAccounts([
    account("no-id-z", undefined, "  Provider Z  "),
    account("named-z", "  PROVIDER Z ", "Provider Z"),
    account("no-provider", undefined, ""),
  ])

  assert.deepEqual(
    groups.providers.map((group) => ({ id: group.id, name: group.name, count: group.accounts.length })),
    [
      { id: "openai", name: "OpenAI", count: 1 },
      { id: "provider z", name: "Provider Z", count: 2 },
    ],
  )
})

test("provider view headers are icon-free while tab and per-window icons remain", () => {
  const dashboardHeader = dashboard.slice(
    dashboard.indexOf('<div class="codex-header">'),
    dashboard.indexOf('<div class="codex-body">'),
  )
  const analyticsHeader = analytics.slice(
    analytics.indexOf('<header class="codex-analytics-head">'),
    analytics.indexOf("</header>"),
  )

  assert.doesNotMatch(dashboardHeader, /codex-header-icon|<props\.ui\.Icon name=\{props\.icon\}/)
  assert.doesNotMatch(analyticsHeader, /<props\.ui\.Icon/)
  assert.match(panel, /name="speed-test"/)
  assert.match(panel, /name="window-analytics"/)
  assert.match(dashboard, /name=\{props\.icon\} size="small" \/> \{props\.title\}/)
  assert.match(dashboard, /icon=\{index\(\) === 0 \? "clock" : "calendar"\}/)
  assert.match(dashboard, /name="calendar" size="small" \/>/)
})

test("selected provider tabs retain ARIA and keyboard behavior with a stronger host-token state", () => {
  const activeTab = cssRule('.codex-panel .codex-panel-tab[role="tab"].codex-panel-tab-active')

  assert.notEqual(activeTab, "", "selected styles must match the provider tab selector's specificity")
  assert.match(activeTab, /background:\s*var\(--v2-background-bg-layer-02\)/)
  assert.match(activeTab, /border-bottom-color:\s*var\(--v2-text-text-accent\)/)
  assert.match(activeTab, /color:\s*var\(--v2-text-text-accent\)/)
  assert.match(panel, /aria-selected=\{tab\(\) === "quota"\}/)
  assert.match(panel, /aria-selected=\{tab\(\) === "usage"\}/)
  assert.match(panel, /ArrowRight[\s\S]*?ArrowLeft[\s\S]*?Home[\s\S]*?End/)
})

test("reduced-motion styles disable the account-group chevron transition", () => {
  const reducedMotion = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))

  assert.match(
    reducedMotion,
    /\.codex-usage \.codex-account-group-chevron\s*\{\s*transition:\s*none !important;\s*\}/,
  )
})

test("account groups expose localized counts, accessible toggles, and the planned defaults", () => {
  assert.match(dashboard, /groupAccounts\(accounts\(\)\)/)
  assert.match(dashboard, /createSignal\(true\)/)
  assert.match(dashboard, /expandedProviders\(\)\[id\] \?\? false/)
  assert.match(dashboard, /aria-expanded=\{inUseExpanded\(\)\}/)
  assert.match(dashboard, /aria-expanded=\{providerExpanded\(provider\.id\)\}/)
  assert.match(dashboard, /translate\(props\.locale, "Em uso"\)/)
  assert.match(dashboard, /countLabel\(groups\(\)\.inUse\.length, props\.locale\)/)
  assert.match(dashboard, /countLabel\(provider\.accounts\.length, props\.locale\)/)
})

test("group chevrons use decorative host icons with collapsed rotation", () => {
  assert.equal(
    (dashboard.match(/<span class="codex-account-group-chevron" aria-hidden="true">\s*<props\.ui\.Icon name="chevron-down" size="small"\s*\/>\s*<\/span>/g) ?? []).length,
    2,
    "both group toggles should use decorative host chevron icons",
  )

  const collapsedChevron = cssRule('.codex-account-group-toggle[aria-expanded="false"] .codex-account-group-chevron')
  assert.match(collapsedChevron, /transform:\s*rotate\(-90deg\)/)
})

test("account group count typography respects the 12px minimum", () => {
  assert.match(cssRule(".codex-account-group-count"), /font-size:\s*12px/)
})
