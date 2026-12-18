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
import {
  decodeFailoverModelValue,
  dedupeFailoverModelOptions,
  encodeFailoverModelValue,
  isPendingPresetProvider,
  withPendingPresetProvider,
} from "../src/provider-usage/ui/settings"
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

test("best-first account order prioritizes Plus accounts before Free within available accounts", () => {
  const order = bestFirstAccountOrder([
    account({ id: "free-high", label: "Free high", planType: "free", primary: { remainingPercent: 95 } }),
    account({ id: "plus-low", label: "Plus low", planType: "plus", primary: { remainingPercent: 10 } }),
    account({ id: "plus-high", label: "Plus high", planType: " Plus ", primary: { remainingPercent: 50 } }),
    account({ id: "pro-high", label: "Pro high", planType: "pro", primary: { remainingPercent: 99 } }),
    account({ id: "unknown-plus", label: "Unknown plus", planType: "plus" }),
    account({ id: "exhausted-plus", label: "Exhausted plus", planType: "plus", limitReached: true, primary: { remainingPercent: 0 } }),
  ], "openai")

  // Availability still wins first: an unknown/exhausted Plus never jumps
  // ahead of an available Free account.
  assert.deepEqual(order, [
    "plus-high",
    "plus-low",
    "pro-high",
    "free-high",
    "unknown-plus",
    "exhausted-plus",
  ])
})

test("pending preset provider helper is case-insensitive and idempotent", () => {
  let pending: ReadonlySet<string> = new Set()
  pending = withPendingPresetProvider(pending, "OpenAI", true)
  assert.equal(isPendingPresetProvider(pending, "openai"), true)
  assert.equal(isPendingPresetProvider(pending, "anthropic"), false)

  pending = withPendingPresetProvider(pending, "OPENAI", false)
  assert.equal(isPendingPresetProvider(pending, "openai"), false)
  assert.equal(withPendingPresetProvider(pending, "openai", false), pending)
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

test("failover model options are deduped by exact provider and model ID", () => {
  assert.deepEqual(
    dedupeFailoverModelOptions([
      { providerID: "openai", modelID: "gpt-5", label: "openai · GPT-5" },
      { providerID: "openai", modelID: "gpt-5", label: "duplicate label" },
      { providerID: "openrouter", modelID: "gpt-5", label: "openrouter · GPT-5" },
      { providerID: "openai", modelID: "gpt-5-mini", label: "openai · GPT-5 mini" },
    ]),
    [
      { providerID: "openai", modelID: "gpt-5", label: "openai · GPT-5" },
      { providerID: "openrouter", modelID: "gpt-5", label: "openrouter · GPT-5" },
      { providerID: "openai", modelID: "gpt-5-mini", label: "openai · GPT-5 mini" },
    ],
  )

  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")
  assert.match(settings, /dedupeFailoverModelOptions\(props\.failoverModels\?\.\(\) \?\? \[\]\)/)
})

test("failover model option values are selector-safe and round-trip exact IDs", () => {
  // Regression: the host embeds option values in a data-key attribute and
  // looks them up with querySelector; JSON values containing quotes and
  // brackets threw "SyntaxError: ... is not a valid selector" on open.
  const samples = [
    { providerID: "google", modelID: "deep-research-max-preview-04-2026" },
    { providerID: "openrouter", modelID: "openai/gpt-5:online" },
    { providerID: "xai", modelID: "grok-4 'quoted'" },
  ]
  for (const sample of samples) {
    const encoded = encodeFailoverModelValue(sample)
    assert.match(encoded, /^[A-Za-z0-9\-._~%|]+$/)
    assert.doesNotMatch(encoded, /["'[\]\\]/)
    assert.deepEqual(decodeFailoverModelValue(encoded), sample)
  }
  // Legacy JSON-encoded values still decode for anything already on screen.
  assert.deepEqual(
    decodeFailoverModelValue('["google","deep-research-max-preview-04-2026"]'),
    { providerID: "google", modelID: "deep-research-max-preview-04-2026" },
  )
  assert.equal(decodeFailoverModelValue("not-a-value"), undefined)
  assert.equal(decodeFailoverModelValue(""), undefined)
})
