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
import { bestFirstAccountOrder, quotaPillSummary } from "../src/provider-usage/format"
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

test("best-first account order ranks available, unknown, then exhausted accounts", () => {
  const order = bestFirstAccountOrder([
    account({ id: "exhausted", label: "A exhausted", limitReached: true, primary: { remainingPercent: 0 } }),
    account({ id: "unknown-b", label: "B unknown" }),
    account({ id: "avail-low", label: "Z avail", primary: { remainingPercent: 20 }, secondary: { remainingPercent: 90 } }),
    account({ id: "avail-high", label: "Y avail", primary: { remainingPercent: 80 } }),
    account({ id: "unknown-a", label: "A unknown" }),
    account({ id: "avail-high-a", label: "A avail", primary: { remainingPercent: 80 } }),
    account({ id: "other-provider", providerID: "anthropic", label: "Other", primary: { remainingPercent: 100 } }),
  ], "openai")

  assert.deepEqual(order, [
    "avail-high-a",
    "avail-high",
    "avail-low",
    "unknown-a",
    "unknown-b",
    "exhausted",
  ])
})

test("settings exposes a truthful quota-failover section driven by the saved policy", () => {
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")

  assert.match(settings, /Quando a cota acaba/)
  assert.match(settings, /failoverPolicies\?/)
  assert.match(settings, /failoverModels\?/)
  assert.match(settings, /onFailoverPolicyChange\?/)
  assert.match(settings, /failoverBusy\?/)
  assert.match(settings, /defaultProviderFailoverPolicy/)
  assert.match(settings, /checked=\{policy\(\)\.accountSwitchEnabled\}[\s\S]*?onChange=\{\(selected\) => setAccountSwitchEnabled\(provider\.id, selected\)\}/)
  assert.match(settings, /checked=\{policy\(\)\.pauseScheduledPrompts\}[\s\S]*?onChange=\{\(selected\) => setPauseScheduledPrompts\(provider\.id, selected\)\}/)
  assert.match(settings, /accountSwitchEnabled,[\s\S]*?accountOrder: accountSwitchEnabled[\s\S]*?bestFirstAccountOrder\(props\.data\(\)\?\.accounts \?\? \[\], providerID\)[\s\S]*?: policy\.accountOrder/)
  assert.match(settings, /writePolicy\(\{ \.\.\.policy, version: 1, providerID, pauseScheduledPrompts \}\)/)
  assert.match(settings, /próxima conta com cota confirmada passa a ser a conta ativa para pedidos futuros/)
  assert.match(settings, /pode afetar outras sessões que usam a mesma integração/)
  assert.match(settings, /trabalho em andamento não é reenviado/)
  assert.match(settings, /prompts vencidos são verificados antes do envio/)
  assert.match(settings, /pausada com o motivo e pode ser retomada manualmente/)
  assert.match(settings, /Sem prova de atribuição à cota, nada é pausado/)
  assert.doesNotMatch(settings, /Indisponível neste host: a troca automática de conta isolada/)
  assert.doesNotMatch(settings, /Indisponível até que a atribuição/)
  assert.doesNotMatch(settings, /onChange=\{\(\) => \{\}\}/)
  assert.match(settings, /ui\.Select/)
  assert.match(settings, /FALLBACK_MODES/)
  assert.match(settings, /encodeFailoverModelValue/)
  assert.match(settings, /decodeFailoverModelValue/)
  assert.match(settings, /pendingPreset/)
  assert.match(settings, /effectiveMode\(provider\.id, policy\(\)\) === "preset"/)
})

test("gui wires failover persistence and manual session-model recovery with explicit credential activation", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  assert.match(gui, /failoverRead\(\{\}\)/)
  assert.match(gui, /failoverWrite\(\{ policy \}\)/)
  assert.match(gui, /loadFailoverPolicies\(\)/)
  assert.match(gui, /model\.list\(\{ types: \["chat"\] \}\)/)
  assert.match(gui, /decideProviderFailover\(/)

  const prepare = gui.slice(gui.indexOf("const prepareFailover"), gui.indexOf("const renderProviderUsage"))
  assert.ok(prepare.length > 0, "expected a prepareFailover handler")
  assert.ok(
    prepare.indexOf("ctx.sessions.current()") < prepare.indexOf("await loadFailoverModels"),
    "session, screen and visit must be captured before any await",
  )
  assert.match(prepare, /const visit = session\?\.visit/)
  assert.match(prepare, /routeStillMatches\(\)/)
  assert.match(prepare, /dialogs\.confirm\(/)
  assert.match(prepare, /dialogs\.select\(/)
  assert.match(prepare, /applyFailoverModel\(composer,/)
  assert.match(prepare, /supportsCredentialActivation\(candidate\)/)
  assert.match(prepare, /await activate\(candidate\)/)
  assert.doesNotMatch(prepare, /composer\.send\(|composer\.insert\(|composer\.setText\(/)
})

test("gui runs automatic failover once per episode behind session and activation guards", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  // The refresh success path triggers automation only after publishing usage.
  const refresh = gui.slice(gui.indexOf("const refresh ="), gui.indexOf("const refreshAll"))
  assert.ok(
    refresh.indexOf("setUsage(result)") < refresh.indexOf("tryAutoFailover(result.accounts)"),
    "automatic failover must run after a successful refresh publishes usage",
  )

  assert.match(gui, /const autoFailoverApplied = new Set<string>\(\)/)
  assert.match(gui, /let autoFailoverInFlight = false/)

  const prune = gui.slice(gui.indexOf("const pruneAutoFailoverEpisodes"), gui.indexOf("const tryAutoFailover"))
  assert.match(prune, /episodeKey\.split\("\\0"\)/)
  assert.match(prune, /accountQuotaState\(source, now\(\)\) !== "exhausted"/)
  assert.match(prune, /autoFailoverApplied\.delete\(episodeKey\)/)

  const auto = gui.slice(gui.indexOf("const tryAutoFailover"), gui.indexOf("const failoverActionFor"))
  assert.ok(auto.length > 0, "expected a tryAutoFailover handler")
  assert.match(auto, /if \(stopped \|\| autoFailoverInFlight \|\| failoverBusy\(\)\) return/)
  assert.match(auto, /if \(stopped \|\| autoFailoverInFlight \|\| refreshing\(\) \|\| failoverBusy\(\)\) return/)
  assert.match(auto, /await loadFailoverPoliciesOnce\(\)/)
  assert.match(auto, /pruneAutoFailoverEpisodes\(accounts\)/)
  assert.match(auto, /decideProviderFailover\(\{[\s\S]*?nowSec: now\(\),[\s\S]*?\}\)/)
  assert.match(auto, /decision\.supported !== false/)
  assert.match(auto, /policy\.accountSwitchEnabled/)
  assert.match(auto, /supportsCredentialActivation\(sourceAccount\)/)
  assert.ok(
    auto.indexOf("autoFailoverApplied.add(episodeKey)") < auto.indexOf("await activate(candidate)"),
    "same-account episodes must be marked before activating",
  )
  assert.match(auto, /await activate\(candidate\)\s*break/)
  assert.match(auto, /composer\.model\(\)\?\.providerID\?\.trim\(\)\.toLowerCase\(\) !== decision\.providerID/)
  assert.match(auto, /const session = ctx\.sessions\.current\(\)/)
  assert.match(auto, /session\.key/)
  assert.match(auto, /destination\.providerID.*destination\.modelID/)
  assert.ok(
    auto.indexOf("autoFailoverApplied.add(episodeKey)") < auto.indexOf("await loadFailoverModels(session.server.client, true)"),
    "preset episodes must be marked before loading models",
  )
  assert.match(auto, /composerStillRouted\(\)/)
  assert.match(auto, /applyFailoverModel\(composer, destination, models, providerLabel\)/)
  assert.equal((auto.match(/dialogs\.select\(/g) ?? []).length, 1, "ask mode should open one select per pass")
  assert.ok(
    auto.indexOf("models.length === 0") < auto.indexOf("dialogs.select("),
    "ask mode must not open the dialog when no models are available",
  )
  assert.doesNotMatch(auto, /composer\.send\(|composer\.insert\(|composer\.setText\(/)
  // The shared model applier serves the manual and both automatic flows.
  assert.ok((gui.match(/applyFailoverModel\(composer,/g) ?? []).length >= 3)
  assert.match(gui, /"Trocar de conta"/)
})
