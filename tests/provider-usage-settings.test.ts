import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"
import {
  hasExplicitlyDeselectedAllProviders,
  isProviderSelected,
  providerUsageOptions,
  selectVisiblePillAccounts,
  setProviderSelected,
} from "../src/provider-usage/preferences"
import { quotaPillSummary } from "../src/provider-usage/format"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

function account(overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return {
    id: "account",
    providerID: "openai",
    providerName: "OpenAI",
    label: "OpenAI",
    email: "",
    active: false,
    ok: true,
    planType: "",
    limitReached: false,
    authStatus: "unknown",
    ...overrides,
  }
}

test("settings provider options are unique by provider ID and include failed account results", () => {
  const options = providerUsageOptions([
    account({ id: "google-good", providerID: "google", providerName: "Google", active: true }),
    account({ id: "google-failed", providerID: "google", providerName: "Google", active: false, ok: false }),
    account({ id: "router-failed", providerID: "openrouter", providerName: "OpenRouter", ok: false }),
    account({ id: "missing-id", providerID: undefined, providerName: "Unidentified provider" }),
  ])

  assert.deepEqual(options, [
    { id: "google", name: "Google" },
    { id: "openrouter", name: "OpenRouter" },
  ])
})

test("first use and newly available providers are selected unless explicitly excluded", () => {
  const preferences = { excludedProviderIDs: [] as string[] }

  assert.equal(isProviderSelected("openai", preferences), true)
  assert.equal(isProviderSelected("new-provider", preferences), true)

  const deselected = setProviderSelected(preferences, "OpenAI", false)
  assert.deepEqual(deselected.excludedProviderIDs, ["openai"])
  assert.equal(isProviderSelected("openai", deselected), false)
  const restored = JSON.parse(JSON.stringify(deselected)) as ReturnType<typeof setProviderSelected>
  assert.equal(isProviderSelected("openai", restored), false)

  const selected = setProviderSelected(deselected, "OPENAI", true)
  assert.deepEqual(selected.excludedProviderIDs, [])
  assert.equal(isProviderSelected("openai", selected), true)
})

test("empty provider selection is distinct from missing provider data", () => {
  const accounts = [
    account({ providerID: "openai" }),
    account({ id: "google", providerID: "google", providerName: "Google" }),
  ]
  const empty = { excludedProviderIDs: ["openai", "google"] }

  assert.equal(hasExplicitlyDeselectedAllProviders(accounts, empty), true)
  assert.equal(hasExplicitlyDeselectedAllProviders([], empty), false)
  assert.equal(hasExplicitlyDeselectedAllProviders(accounts, { excludedProviderIDs: [] }), false)
})

test("only selected providers' active accounts are summarized after account selection", () => {
  const accounts = [
    account({ id: "openai-active", providerID: "openai", providerName: "OpenAI", active: true }),
    account({ id: "openai-other", providerID: "openai", providerName: "OpenAI", active: false }),
    account({ id: "router-active", providerID: "openrouter", providerName: "OpenRouter", active: true }),
    account({ id: "anthropic-active", providerID: "anthropic", providerName: "Anthropic", active: true }),
  ]

  assert.deepEqual(
    selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["openrouter"] }).map((item) => item.id),
    ["openai-active", "anthropic-active"],
  )
  assert.deepEqual(selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["openai", "openrouter", "anthropic"] }), [])
})

test("260 px composer budget shows three provider summaries and counts the selected overflow", () => {
  const accounts = [
    account({ id: "one", providerID: "openai", providerName: "OpenAI", active: true, primary: { remainingPercent: 84 } }),
    account({ id: "two", providerID: "openrouter", providerName: "OpenRouter", active: true, windows: [{ remainingPercent: 100 }] }),
    account({ id: "three", providerID: "anthropic", providerName: "Anthropic", active: true, primary: { remainingPercent: 42 } }),
    account({ id: "four", providerID: "google", providerName: "Google", active: true, primary: { remainingPercent: 71 } }),
  ]
  const visible = selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["google"] })
  const summary = quotaPillSummary(visible, 260, "en")

  assert.equal(summary, "OpenAI 84% · OpenR… 100% · Anthr… 42%")
  assert.equal(quotaPillSummary(selectVisiblePillAccounts(accounts, { excludedProviderIDs: [] }), 260, "en")
    .match(/(?:OpenAI|OpenR…|Anthr…|Google)/gu)?.length, 3)
  assert.match(quotaPillSummary(visible, 156, "en"), /\+\d+/)
})

test("settings registers one Toolkit page and distinguishes loading, empty data, and query errors", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")

  assert.match(gui, /Store\.global/)
  assert.match(gui, /ctx\.add\(SettingsPage/)
  assert.match(settings, /SettingsLayout/)
  assert.match(settings, /SettingsSection/)
  assert.match(settings, /SettingsRow/)
  assert.match(settings, /ui\.Switch/)
  assert.match(settings, /Carregando provedores/)
  assert.match(settings, /Nenhum provedor com cotas/)
  assert.match(settings, /Não foi possível carregar provedores/)
})
